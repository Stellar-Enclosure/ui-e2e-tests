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

export interface E2eAppUrls {
  readonly portal: string
  readonly tianquan: string
  readonly tianshu: string
  readonly yuheng: string
  readonly yaoguang: string
  readonly tianji: string
  readonly tianxuan: string
  readonly kaiyang: string
  readonly chuanshe: string
  readonly zongren: string
  readonly bodu: string
  readonly liesi: string
}

export interface E2eEnvConfig {
  readonly envName: string
  readonly tenantCode: string
  readonly tenantOrigin: string
  readonly urls: E2eAppUrls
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

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '')
}

function ensureTrailingSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`
}

function resolveAppUrl(envVar: string | undefined, origin: string, prefix: string): string {
  if (envVar && envVar.trim() !== '') {
    return ensureTrailingSlash(envVar.trim())
  }
  return `${stripTrailingSlash(origin)}/${prefix}/`
}

export function loadE2eEnv(): E2eEnvConfig {
  loadDotEnvFiles()

  const tenantCode = (process.env.E2E_TENANT_CODE ?? 'control').trim()
  const tenantOrigin = stripTrailingSlash(
    (process.env.E2E_TENANT_ORIGIN ?? `https://${tenantCode}.stellar.k8s.internal.egon.top`).trim(),
  )

  return {
    envName: process.env.E2E_ENV ?? 'ziwei-test',
    tenantCode,
    tenantOrigin,
    urls: {
      portal: resolveAppUrl(process.env.E2E_PORTAL_URL, tenantOrigin, 'portal'),
      tianquan: resolveAppUrl(process.env.E2E_TIANQUAN_URL, tenantOrigin, 'tianquan'),
      tianshu: resolveAppUrl(process.env.E2E_TIANSHU_URL, tenantOrigin, 'tianshu'),
      yuheng: resolveAppUrl(process.env.E2E_YUHENG_URL, tenantOrigin, 'yuheng'),
      yaoguang: resolveAppUrl(process.env.E2E_YAOGUANG_URL, tenantOrigin, 'yaoguang'),
      tianji: resolveAppUrl(process.env.E2E_TIANJI_URL, tenantOrigin, 'tianji'),
      tianxuan: resolveAppUrl(process.env.E2E_TIANXUAN_URL, tenantOrigin, 'tianxuan'),
      kaiyang: resolveAppUrl(process.env.E2E_KAIYANG_URL, tenantOrigin, 'kaiyang'),
      chuanshe: resolveAppUrl(process.env.E2E_CHUANSHE_URL, tenantOrigin, 'chuanshe'),
      zongren: resolveAppUrl(process.env.E2E_ZONGREN_URL, tenantOrigin, 'zongren'),
      bodu: resolveAppUrl(process.env.E2E_BODU_URL, tenantOrigin, 'bodu'),
      liesi: resolveAppUrl(process.env.E2E_LIESI_URL, tenantOrigin, 'liesi'),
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
