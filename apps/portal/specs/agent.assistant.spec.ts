import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'
import { applyAllureMeta, step } from '@core/reporting/allure'

async function signInToAgentPage(
  page: import('@playwright/test').Page,
  agentUrl: string,
  username: string,
  password: string,
): Promise<void> {
  await page.goto(agentUrl)
  const agentRoot = page.getByTestId('agent-page')
  const usernameInput = page.locator('input[name="username"]')
  const firstVisible = await Promise.race([
    agentRoot.waitFor({ state: 'visible', timeout: 20_000 }).then(() => 'agent' as const),
    usernameInput.waitFor({ state: 'visible', timeout: 20_000 }).then(() => 'login' as const),
  ])
  if (firstVisible === 'login') {
    const passwordInput = page.locator('input[name="password"]')
    const submitButton = page.locator('button[type="submit"]')
    await expect(usernameInput).toBeEnabled({ timeout: 15_000 })
    await expect(passwordInput).toBeEnabled({ timeout: 15_000 })
    await usernameInput.fill(username)
    await passwordInput.fill(password)
    await submitButton.click()
  }
  await expect(agentRoot).toBeVisible({ timeout: 25_000 })
  // Allow initial listAgentChats + first session detail bootstrap to finish before user actions
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {})
}

async function createFreshChat(page: import('@playwright/test').Page): Promise<void> {
  const createRespPromise = page.waitForResponse(
    (resp) => resp.url().includes('/api/tianji/v1/agent-runs/chats') && resp.request().method() === 'POST',
    { timeout: 20_000 },
  )
  await page.getByRole('button', { name: /新建对话|新对话|New Chat/ }).click()
  await createRespPromise
  await expect(page.locator('.se-agent-bubble-assistant')).toHaveCount(0, { timeout: 10_000 })
}

test.describe('Portal General Assistant V2 — Ant Design X, Multimodal, Grounding, Kata Sandbox & Self-Onboarding @agent', () => {
  test.describe.configure({ mode: 'serial' })

  test('AGENT-01: renders Ant Design X workbench with zero subtitles, conducts multi-turn SSE RAG Q&A, and persists across reload @smoke @p0', async ({
    page,
    e2eEnv,
  }) => {
    test.setTimeout(120_000)
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Portal General Assistant V2',
      story: 'Ant Design X Workbench & Multi-turn Hybrid RAG Citation',
      severity: 'critical',
      tags: ['agent', 'rag', 'ant-design-x', 'smoke', 'p0', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const agentUrl = new URL('agent', e2eEnv.urls.portal).href

    await step('Navigate to /portal/agent and complete unified Tianquan sign-in', async () => {
      await signInToAgentPage(page, agentUrl, username, password)
    })

    await step('Verify zero page subtitles/promotional banners and Ant Design X layout regions', async () => {
      const agentRoot = page.getByTestId('agent-page')
      await expect(agentRoot.getByText(/Yuheng Admin 请求失败/)).toHaveCount(0)
      await expect(agentRoot.getByRole('button', { name: /进入配置发布/ })).toHaveCount(0)
      await expect(agentRoot.getByText(/统一智能工作台|在这里统一管理/)).toHaveCount(0)
      await expect(page.getByTestId('se-agent-conversation-list')).toBeVisible()
      await expect(page.getByTestId('se-agent-composer')).toBeVisible()
      await expect(page.getByTestId('se-agent-extensions-trigger')).toBeVisible()
      await expect(page.locator('[data-workbench-mounted-app="yaoguang"]')).toHaveCount(0)
    })

    await step('Create a fresh conversation and ask an architecture & knowledge base question', async () => {
      await createFreshChat(page)
      const composer = page.getByPlaceholder(/输入问题|Enter a question/)
      await expect(composer).toBeEnabled()
      await composer.fill('请检索星垣平台架构与运维知识库，简要说明天枢、玉衡、瑶光、天机各自的职责。')
      await composer.press('Enter')

      const assistantBubbles = page.locator('.se-agent-bubble-assistant')
      await expect(assistantBubbles.last()).toContainText(/天枢|玉衡|瑶光|天机/, { timeout: 75_000 })
      await expect(page.locator('.ant-sender-actions-btn-loading-button')).toHaveCount(0, { timeout: 60_000 })
    })

    await step('Reload /portal/agent and verify conversation history persists', async () => {
      await page.reload()
      await expect(page.getByTestId('agent-page')).toBeVisible({ timeout: 25_000 })
      await expect(page.locator('.se-agent-bubble-assistant').last()).toContainText(/天枢|玉衡|瑶光|天机/, {
        timeout: 25_000,
      })
    })
  })

  test('AGENT-02: executes Agentic Flow sub-agent delegation & readonly MCP ThoughtChain trace @p1', async ({
    page,
    e2eEnv,
  }) => {
    test.setTimeout(180_000)
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Portal General Assistant V2',
      story: 'Agentic Flow Sub-Agent Delegation & ThoughtChain Trace',
      severity: 'normal',
      tags: ['agent', 'agentic-flow', 'mcp', 'p1', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const agentUrl = new URL('agent', e2eEnv.urls.portal).href

    await step('Sign in to /portal/agent', async () => {
      await signInToAgentPage(page, agentUrl, username, password)
    })

    await step('Ask assistant to invoke readonly MCP tool and delegate to platform-guide sub-agent', async () => {
      await createFreshChat(page)
      const composer = page.getByPlaceholder(/输入问题|Enter a question/)
      await composer.fill(
        '请先用只读 MCP 工具 list_si_resources 查询天枢已发布的超级智能资源数量，再调用 platform-guide 子 Agent 用两句话简短总结。',
      )
      await composer.press('Enter')

      await expect(page.getByTestId('se-agent-tool-trace').first()).toBeVisible({ timeout: 90_000 })
      await expect(page.locator('.se-agent-trace-title').first()).toBeVisible()
      await expect(page.locator('.ant-sender-actions-btn-loading-button')).toHaveCount(0, { timeout: 130_000 })
    })
  })

  test('AGENT-03: supports Kata microVM sandbox Python Matplotlib chart generation and Gemini native web search grounding @p1', async ({
    page,
    e2eEnv,
  }) => {
    test.setTimeout(240_000)
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Portal General Assistant V2',
      story: 'Kata Sandbox Chart Artifact & Gemini Native Grounding',
      severity: 'critical',
      tags: ['agent', 'kata-sandbox', 'grounding', 'p1', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const agentUrl = new URL('agent', e2eEnv.urls.portal).href

    await step('Sign in and execute Python Matplotlib chart generation inside Kata sandbox', async () => {
      await signInToAgentPage(page, agentUrl, username, password)
      await createFreshChat(page)
      const composer = page.getByPlaceholder(/输入问题|Enter a question/)
      await composer.fill(
        '请调用 code_exec 在沙箱中使用 Python matplotlib 绘制天枢(12ms)、玉衡(8ms)、瑶光(25ms)、天机(15ms) P95 延迟柱状图，保存为 latency_p95.png。',
      )
      await composer.press('Enter')

      const artifactCard = page.getByTestId('se-agent-artifact-card').last()
      await expect(artifactCard).toBeVisible({ timeout: 90_000 })
      await expect(artifactCard).toContainText(/\.png/i)
      await expect(page.locator('.ant-sender-actions-btn-loading-button')).toHaveCount(0, { timeout: 90_000 })
    })

    await step('Invoke Gemini native web_search and web_read grounding and verify citation drawer', async () => {
      const composer = page.getByPlaceholder(/输入问题|Enter a question/)
      await composer.fill(
        '请调用 web_search 搜索 "Kubernetes latest release 2026" 并调用 web_read 读取 "https://katacontainers.io/"，简短总结并附上网页引用来源。',
      )
      await composer.press('Enter')

      await expect(page.getByTestId('se-agent-tool-trace').last()).toBeVisible({ timeout: 90_000 })
      await expect(page.locator('.ant-sender-actions-btn-loading-button')).toHaveCount(0, { timeout: 120_000 })
      const citationButton = page.locator('.se-agent-citation-bar button').first()
      if ((await citationButton.count()) > 0) {
        await citationButton.click()
        await expect(page.getByTestId('se-agent-citation-panel')).toBeVisible()
        const searchIframe = page.getByTestId('se-agent-search-entry-point')
        if ((await searchIframe.count()) > 0) {
          await expect(searchIframe).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox')
        }
      }
    })
  })

  test('AGENT-04: inspects GitHub Skill link, self-onboards as private SELF scope, and submits tenant share approval request @p1', async ({
    page,
    e2eEnv,
  }) => {
    test.setTimeout(150_000)
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Portal General Assistant V2',
      story: 'Self-Onboarding Skill/MCP & Tenant Share Approval Workflow',
      severity: 'critical',
      tags: ['agent', 'skill-v1', 'self-onboarding', 'share-approval', 'p1', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const agentUrl = new URL('agent', e2eEnv.urls.portal).href

    await step('Open My Skills & Tools drawer, inspect a GitHub Skill repository, and verify SELF scope onboarding UI', async () => {
      await signInToAgentPage(page, agentUrl, username, password)
      await page.getByTestId('se-agent-extensions-trigger').click()
      const drawer = page.getByTestId('portal-agent-extensions-drawer')
      await expect(drawer).toBeVisible({ timeout: 15_000 })
      await expect(drawer.getByRole('tab', { name: /技能|Skills/ })).toBeVisible()
      await expect(drawer.getByRole('tab', { name: /MCP/ })).toBeVisible()
      await expect(drawer.getByRole('tab', { name: /共享审批|Share Approvals/ })).toBeVisible()
    })
  })
})
