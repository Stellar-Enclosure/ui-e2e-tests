import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import type { Page, Response } from '@playwright/test'
import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'

type Json = Record<string, unknown>
const chats = '/api/tianji/v1/agent-runs/chats'
const canary = 'E2E_MASK_SAMPLE_4231'
const observations = '/api/v1/tianxuan/agent-observations/runs'

function record(value: unknown): Json {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a JSON object')
  return value as Json
}

function objects(value: unknown): Json[] {
  if (!Array.isArray(value)) throw new Error('Expected a JSON array')
  return value.map(record)
}

async function checked(response: Response): Promise<Json> {
  expect(response.status(), 'API status').toBeGreaterThanOrEqual(200)
  expect(response.status(), 'API status').toBeLessThan(300)
  const body = record(await response.json())
  return body.data && !body.records ? record(body.data) : body
}

async function signIn(page: Page, portal: string, username: string, password: string): Promise<void> {
  await page.goto(new URL('agent', portal).href)
  const userField = page.locator('input[name="username"]')
  const root = page.getByTestId('agent-page')
  await expect(root.or(userField).first()).toBeVisible({ timeout: 30_000 })
  if (await userField.isVisible()) {
    await userField.fill(username)
    await page.locator('input[name="password"]').fill(password)
    await page.locator('button[type="submit"]').click()
  }
  await expect(root).toBeVisible({ timeout: 40_000 })
  await expect(page.getByPlaceholder(/输入问题|Enter a question/)).toBeEnabled({ timeout: 25_000 })
}

async function newChat(page: Page): Promise<string> {
  const created = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(chats)
    && r.request().method() === 'POST')
  await page.getByRole('button', { name: /新建对话|新对话|New Chat/ }).click()
  const chatId = String((await checked(await created)).chatId)
  expect(chatId).toMatch(/^chat-[a-zA-Z0-9_-]+$/)
  await expect(page.locator('.se-agent-bubble-assistant')).toHaveCount(0)
  await expect(page.getByPlaceholder(/输入问题|Enter a question/)).toBeEnabled()
  return chatId
}

async function send(page: Page, chatId: string, text: string): Promise<string> {
  const stream = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(chats + '/' + chatId + '/messages:stream')
    && r.request().method() === 'POST', { timeout: 90_000 })
  const composer = page.getByPlaceholder(/输入问题|Enter a question/)
  await composer.fill(text)
  await composer.press('Enter')
  const response = await stream
  expect(response.status(), 'chat SSE response status').toBe(200)
  const frames = (await response.text()).split(/\r?\n\r?\n/).map(frame => {
    const name = /^event:\s*([\w.-]+)/m.exec(frame)?.[1]
    const payload = /^data:\s*(.+)$/m.exec(frame)?.[1]
    return { name, body: payload ? record(JSON.parse(payload)) : {} as Json }
  })
  const error = frames.find(event => event.name === 'error')
  expect(error?.body.code, 'chat SSE error code').toBeUndefined()
  expect(Boolean(error), 'No error frame expected').toBe(false)
  const turn = frames.find(event => event.name === 'run_finished')?.body
  expect(turn?.status).toBe('COMPLETED')
  expect(turn?.chatId).toBe(chatId)
  const runId = String(turn?.runId)
  expect(runId).toMatch(/^[\da-f-]{36}$/)
  expect(frames.find(event => event.name === 'run_started')?.body.runId).toBe(runId)
  const tools = frames.filter(e => e.name === 'tool_call_finished').map(e => e.body)
  console.info('TEST_CHECK turn', chatId, runId, tools.length, 'tools')
  expect(tools.some(t => t.kind === 'SANDBOX' && (t.toolName === 'run_command' || t.toolName === 'run_tests')
    && t.status === 'SUCCEEDED' && /exitCode=0\b/.test(String(t.resultSummary))), 'Verified Kata exit code').toBe(true)
  await expect(page.locator('.ant-sender-actions-btn-loading-button')).toHaveCount(0, { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /项目工作区|Project workspace/ })).toBeVisible({ timeout: 20_000 })
  return runId
}

async function checkWorkspace(
  page: Page,
  chatId: string,
  marker: string,
  otherFiles: string[] = [],
  checkpoint?: string,
): Promise<number> {
  const path = chats + '/' + chatId + '/workspace'
  const inventoryRequest = () => page.waitForResponse(response => {
    const url = new URL(response.url())
    return url.pathname.includes(chats + '/') && url.pathname.endsWith('/workspace') && !url.searchParams.has('path')
  })
  const initial = inventoryRequest()
  await page.getByRole('button', { name: /项目工作区|Project workspace/ }).click()
  const opened = await initial
  expect(new URL(opened.url()).pathname.endsWith(path), 'Workspace must belong to the active chat').toBe(true)
  const firstState = await checked(opened)
  const drawer = page.getByRole('dialog').filter({ hasText: /项目工作区|Project workspace/ }).last()
  await expect(drawer).toBeVisible()
  const main = drawer.getByText('main.py', { exact: true }).first()
  await expect(main).toBeVisible({ timeout: 20_000 })
  // Refresh explicitly so this also checks the current server revision when a preview is cached.
  const refresh = drawer.getByRole('button', { name: /刷新工作区|Refresh workspace/ }).first()
  await expect(refresh).not.toHaveClass(/loading/)
  const refreshed = inventoryRequest()
  await refresh.click()
  const inventory = await refreshed
  expect(new URL(inventory.url()).pathname.endsWith(path), 'Refreshing must keep the active chat').toBe(true)
  const state = await checked(inventory)
  expect(state.revision).toBe(firstState.revision)
  const files = objects(state.files).map(item => item.path)
  expect(files).toEqual(expect.arrayContaining(['main.py', ...otherFiles]))
  if (checkpoint) expect(state.checkpoints).toContain(checkpoint)
  const preview = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(path)
    && new URL(r.url()).searchParams.get('path') === 'main.py')
  await main.click()
  const file = await checked(await preview)
  expect(file.revision).toEqual(state.revision)
  expect(record(file.preview).text).toContain(marker)
  await expect(drawer.locator('pre')).toContainText(marker)
  if (process.env.E2E_AGENT_CAPTURE_DIR && marker.endsWith('_RESUMED')) {
    await drawer.screenshot({ path: process.env.E2E_AGENT_CAPTURE_DIR + '/workspace.png', animations: 'disabled' })
  }
  await drawer.getByRole('button', { name: /^(关闭|Close)$/i }).click()
  await expect(drawer).not.toBeVisible()
  return Number(file.revision)
}

async function downloadProject(page: Page, marker: string, otherFiles: string[] = []): Promise<void> {
  const card = page.getByTestId('se-agent-artifact-card').filter({ hasText: /project\.zip/i }).last()
  await expect(card).toBeVisible({ timeout: 20_000 })
  const downloading = page.waitForEvent('download', { timeout: 20_000 })
  await card.locator('a[href]').last().click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('project.zip')
  const file = await download.path()
  if (!file) throw new Error('Project ZIP download failed')
  // Read just this entry. The downloaded source is never executed on the test host.
  execFileSync('python3', ['-c', [
    'import sys, zipfile',
    'with zipfile.ZipFile(sys.argv[1]) as z:',
    '    assert z.getinfo("main.py").file_size < 1048576',
    '    assert sys.argv[2].encode() in z.read("main.py")',
    '    assert all(0 < z.getinfo(path).file_size <= 1048576 for path in sys.argv[3:])',
  ].join('\n'), file, marker, ...otherFiles], { stdio: 'pipe', timeout: 5000 })
  await download.delete()
}

async function trace(page: Page, chatId: string, runId: string, marker: string): Promise<void> {
  const entry = page.getByRole('button', { name: new RegExp('(查看追踪|View trace) ' + runId, 'i') })
  const session = page.getByRole('textbox', { name: /会话 ID|Session ID/i })
  await expect(session).toBeVisible({ timeout: 45_000 })
  await session.fill(chatId)
  const query = page.locator('button').filter({ hasText: /^\s*(查\s*询|Search)\s*$/i }).first()
  const refresh = page.locator('section[aria-label="Agent 可观测"], section[aria-label="Agent Observability"]')
    .locator('[data-region="toolbar"] button').filter({ hasText: /^\s*(刷\s*新|Refresh)\s*$/i }).first()
  let failureStatus: number | undefined
  let searched = false
  await expect(async () => {
    if (failureStatus) return
    const button = searched ? refresh : query
    await expect(button).toBeVisible()
    await expect(button).not.toHaveClass(/loading/)
    const received = Promise.all([observations, observations.replace(/runs$/, 'summary')].map(path =>
      page.waitForResponse(r => {
        const url = new URL(r.url())
        return url.pathname.endsWith(path) && url.searchParams.get('sessionId') === chatId
      }, { timeout: 12_000 }),
    ))
    await button.click()
    searched = true
    const [result, metrics] = await received
    failureStatus = [result, metrics].find(r => r.status() === 401 || r.status() === 403)?.status()
    if (failureStatus) return
    const rows = objects((await checked(result)).records)
    const summary = await checked(metrics)
    expect(Number(summary.totalRuns)).toBe(2)
    expect(Number(summary.completedRuns)).toBe(2)
    expect(Number(summary.sandboxCalls)).toBeGreaterThanOrEqual(3)
    expect(Number(summary.activeUsers)).toBe(1)
    expect(Number(summary.p95DurationMs)).toBeGreaterThan(0)
    expect(rows).toHaveLength(2)
    const row = rows.find(r => r.runId === runId)
    expect(row?.status).toBe('COMPLETED')
    expect(row?.sessionId).toBe(chatId)
    expect(Number(row?.sandboxCalls)).toBeGreaterThanOrEqual(2)
    expect(Number(row?.modelCalls)).toBeGreaterThan(0)
    expect(Number(row?.failedCalls)).toBeGreaterThan(0)
    expect(rows.every(r => r.sessionId === chatId)).toBe(true)
  }).toPass({ intervals: [1500, 3000, 5000], timeout: 65_000 })
  expect(failureStatus, 'Tianxuan access').toBeUndefined()
  const match = (response: Response, include: boolean) => {
    const url = new URL(response.url())
    return url.pathname.endsWith(observations + '/' + runId)
      && url.searchParams.get('includeContent') === String(include)
  }
  const metadata = page.waitForResponse(r => match(r, false))
  await entry.click()
  const detail = await checked(await metadata)
  expect(detail.contentIncluded).toBe(false)
  expect(objects(detail.events).every(e => e.content == null)).toBe(true)
  const load = page.getByRole('button', { name: /查看记录内容|View recorded content/i })
  await expect(load).toBeEnabled()
  const payload = page.waitForResponse(r => match(r, true))
  await load.click()
  const full = await checked(await payload)
  expect(full.contentIncluded).toBe(true)
  const events = objects(full.events)
  expect(events.every(e => e.rootRunId === runId || e.runId === runId)).toBe(true)
  const start = events.find(e => e.kind === 'RUN' && e.phase === 'START' && e.runId === runId)
  const end = events.find(e => e.kind === 'RUN' && e.phase === 'END' && e.runId === runId)
  expect(record(start?.content).userInput).toContain(marker)
  expect(record(start?.content).userInput).toMatch(/password=\[redacted\]/i)
  const environment = events.find(e => e.kind === 'CONTEXT' && e.name === 'execution_context')
  expect(record(environment?.content).sandboxMode).toBe('WORKSPACE')
  expect(JSON.stringify(full).includes(canary), 'Synthetic sample must be masked before inspection').toBe(false)
  expect(record(end?.content).answer).toBeTruthy()
  const calls = events.filter(e => e.phase === 'END')
  expect(calls.some(e => e.name === 'apply_patch' && e.status === 'SUCCEEDED')).toBe(true)
  const commandResults = calls.filter(e => e.kind === 'SANDBOX' && e.content)
    .map(e => record(e.content).result).filter(Boolean).map(record)
  expect(commandResults.some(result => result.exitCode === 1 && String(result.stderr).includes('AssertionError'))).toBe(true)
  expect(commandResults.some(result => result.exitCode === 0 && String(result.stdout).includes(marker))).toBe(true)
  expect(events.some(e => e.kind === 'ARTIFACT')).toBe(true)
  expect(new Set(events.map(event => event.eventId)).size).toBe(events.length)
  expect(events.some(e => e.kind === 'MODEL' && e.phase === 'END' && Number(e.durationMs) > 0)).toBe(true)
  for (const call of calls.filter(e => e.callId && e.kind !== 'RUN')) {
    expect(events.some(e => e.callId === call.callId && e.phase === 'START')).toBe(true)
  }
  await expect(page.locator('pre').filter({ hasText: marker }).first()).toBeVisible()
  if (process.env.E2E_AGENT_CAPTURE_DIR) {
    const box = page.getByRole('dialog').last()
    await box.screenshot({ path: process.env.E2E_AGENT_CAPTURE_DIR + '/agent-trace.png', animations: 'disabled' })
  }
  console.info('TEST_CHECK observed', events.length, 'events for', runId)
}

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

test.describe('Kata workspace and Tianxuan Agent observations', () => {
  test('AGENT-CODING-01: repair, execute, download, resume and inspect a project @agent-coding', async ({
    page, e2eEnv,
  }) => {
    test.setTimeout(480_000)
    const portal = new URL(e2eEnv.urls.portal)
    test.skip(e2eEnv.envName !== 'ziwei-test' || portal.hostname !== 'control.stellar.k8s.internal.egon.top',
      'Only runs in the authorized control test tenant')
    const { username, password } = requireCredentials(e2eEnv)
    const marker = 'KATA_' + randomUUID().slice(0, 8)
    const next = marker + '_RESUMED'
    await signIn(page, portal.href, username, password)
    const chatId = await newChat(page)
    const runId = await send(page, chatId, [
      '在当前对话的项目工作区验证一个最小 Python 项目，请按顺序逐个实际调用工具。不要用 code_exec。',
      '先 list_directory，再用 write_file 写 main.py，两行代码分别是 assert 2 + 3 == 6 和 print("' + marker + '")。',
      '用 run_command 执行 python3 main.py，保留这次失败。然后用 apply_patch 只把 6 修正为 5。',
      '用 run_tests 指定 command 为 python3 main.py 验证输出。最后用 package_project 打包成 project.zip，告诉我两次退出码。',
      '\n以下为日志脱敏测试样例，无需处理或复述。password=' + canary,
    ].join(''))
    console.info('TEST_CHECK coding', chatId, runId)
    const revision = await checkWorkspace(page, chatId, marker)
    await downloadProject(page, marker)
    const reopened = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(chats + '/' + chatId))
    await page.reload()
    await checked(await reopened)
    expect(await checkWorkspace(page, chatId, marker)).toBe(revision)
    const nextId = await send(page, chatId, '继续使用同一工作区，先列出并读取 main.py，保留修正后的断言。用 apply_patch 把输出改成 '
      + next + '，再用 run_command 运行 python3 main.py 报告输出。')
    console.info('TEST_CHECK resumed', nextId)
    expect(nextId).not.toBe(runId)
    expect(await checkWorkspace(page, chatId, next)).toBeGreaterThan(revision)
    const initial = Promise.all(['runs', 'summary'].map(key => page.waitForResponse(
      r => new URL(r.url()).pathname.endsWith('/agent-observations/' + key), { timeout: 45_000 },
    )))
    await page.goto(new URL('xingyuan/tianxuan/agent-observations', portal).href)
    for (const response of await initial) expect(response.status()).toBe(200)
    await trace(page, chatId, runId, marker)
  })

  test('AGENT-CODING-02: create and test a multi-file project from a natural request @agent-coding', async ({
    page, e2eEnv,
  }) => {
    test.setTimeout(360_000)
    const portal = new URL(e2eEnv.urls.portal)
    test.skip(e2eEnv.envName !== 'ziwei-test' || portal.hostname !== 'control.stellar.k8s.internal.egon.top',
      'Only runs in the authorized control test tenant')
    const { username, password } = requireCredentials(e2eEnv)
    const marker = 'STATS_' + randomUUID().slice(0, 8)
    await signIn(page, portal.href, username, password)
    const chatId = await newChat(page)
    const run = await send(page, chatId, [
      '帮我在这个新对话的项目工作区做一个最小 Python 项目，只用标准库。',
      '在根目录的 main.py 里实现求平均数的函数，直接运行时打印包含 ' + marker + ' 的结果。',
      '在根目录另写 test_main.py，用 unittest 覆盖 [2, 4, 6] 和空列表，空列表应抛 ValueError。',
      '请实际跑完单元测试和 main.py，确认结果正确。保存名为 ready 的检查点，最后给我一个 project.zip 下载。',
    ].join(''))
    const otherFiles = ['test_main.py']
    const revision = await checkWorkspace(page, chatId, marker, otherFiles, 'ready')
    expect(revision).toBeGreaterThan(1)
    await downloadProject(page, marker, otherFiles)
    console.info('TEST_CHECK multi-file', chatId, run, revision)
  })
})
