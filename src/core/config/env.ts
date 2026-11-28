import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'

let envLoaded = false

function loadDotEnvFiles(): void {
  if (envLoaded) return
  envLoaded = true

  const root = process.cwd()
  // Load .env.local first (higher precedence), then .env as fallback
  for (const filename of ['.env.local', '.env']) {
    const fullPath = path.join(root, filename)
    if (fs.existsSync(fullPath)) {
      dotenv.config({ path: fullPath, override: false })
    }
  }
}

export interface E2eEnvConfig {
  readonly envName: string
  readonly tenantId: string
  readonly urls: {
    readonly portal: string
    readonly shoubing: string
    readonly jianshen: string
    readonly tianshu: string
    readonly yuheng: string
    readonly yaoguang: string
    readonly tianji: string
  }
  readonly credentials: {
    readonly username: string
    readonly password: string
    readonly invalidUsername: string
    readonly invalidPassword: string
  }
  readonly ignoreHttpsErrors: boolean
  readonly headless: boolean
  readonly slowMo: number
  readonly timeoutMs: number
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback
  return value.toLowerCase() === 'true' || value === '1'
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function loadE2eEnv(): E2eEnvConfig {
  loadDotEnvFiles()

  return {
    envName: process.env.E2E_ENV ?? 'pve-test',
    tenantId: process.env.E2E_TENANT_ID ?? '119667689788309504',
    urls: {
      portal: process.env.E2E_PORTAL_URL ?? 'https://portal.test.stellar.k8s.internal.egon.top',
      shoubing: process.env.E2E_SHOUBING_URL ?? 'https://shoubing.test.stellar.k8s.internal.egon.top',
      jianshen: process.env.E2E_JIANSHEN_URL ?? 'https://jianshen.test.stellar.k8s.internal.egon.top',
      tianshu: process.env.E2E_TIANSHU_URL ?? 'https://tianshu.test.stellar.k8s.internal.egon.top',
      yuheng: process.env.E2E_YUHENG_URL ?? 'https://yuheng.test.stellar.k8s.internal.egon.top',
      yaoguang: process.env.E2E_YAOGUANG_URL ?? 'https://yaoguang.test.stellar.k8s.internal.egon.top',
      tianji: process.env.E2E_TIANJI_URL ?? 'https://tianji.test.stellar.k8s.internal.egon.top',
    },
    credentials: {
      username: process.env.E2E_USERNAME ?? '',
      password: process.env.E2E_PASSWORD ?? '',
      invalidUsername: process.env.E2E_INVALID_USERNAME ?? 'e2e-nonexistent-user',
      invalidPassword: process.env.E2E_INVALID_PASSWORD ?? 'InvalidPassword!123',
    },
    ignoreHttpsErrors: parseBool(process.env.E2E_IGNORE_HTTPS_ERRORS, false),
    headless: parseBool(process.env.E2E_HEADLESS, true),
    slowMo: parseNumber(process.env.E2E_SLOW_MO, 0),
    timeoutMs: parseNumber(process.env.E2E_TIMEOUT_MS, 45_000),
  }
}

export function requireCredentials(env: E2eEnvConfig): { username: string; password: string } {
  if (!env.credentials.username || !env.credentials.password) {
    throw new Error(
      'Missing E2E_USERNAME or E2E_PASSWORD. Copy .env.example to .env.local and provide a dedicated test account.',
    )
  }
  return {
    username: env.credentials.username,
    password: env.credentials.password,
  }
}
