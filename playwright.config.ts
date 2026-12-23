import { defineConfig, devices } from '@playwright/test'
import { loadE2eEnv } from './src/core/config/env'

const env = loadE2eEnv()

export default defineConfig({
  testDir: './apps',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: env.timeoutMs,
  expect: {
    timeout: 10_000,
  },

  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/playwright', open: 'never' }],
    [
      'allure-playwright',
      {
        resultsDir: 'reports/allure-results',
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          E2E_ENV: env.envName,
          TENANT_CODE: env.tenantCode,
          TENANT_ORIGIN: env.tenantOrigin,
          PORTAL_URL: env.urls.portal,
          NODE_VERSION: process.version,
        },
      },
    ],
  ],

  use: {
    baseURL: env.urls.portal,
    headless: env.headless,
    ignoreHTTPSErrors: env.ignoreHttpsErrors,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      slowMo: env.slowMo,
    },
  },

  projects: [
    {
      name: 'portal',
      testDir: './apps/portal/specs',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: env.urls.portal,
      },
    },
    // Enable additional app projects as specs are added under apps/<app>/specs:
    // { name: 'tianquan', testDir: './apps/tianquan/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.tianquan } },
    // { name: 'tianshu', testDir: './apps/tianshu/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.tianshu } },
    // { name: 'yuheng', testDir: './apps/yuheng/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.yuheng } },
    // { name: 'yaoguang', testDir: './apps/yaoguang/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.yaoguang } },
    // { name: 'tianji', testDir: './apps/tianji/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.tianji } },
    // { name: 'tianxuan', testDir: './apps/tianxuan/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.tianxuan } },
    // { name: 'kaiyang', testDir: './apps/kaiyang/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.kaiyang } },
    // { name: 'chuanshe', testDir: './apps/chuanshe/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.chuanshe } },
    // { name: 'zongren', testDir: './apps/zongren/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.zongren } },
    // { name: 'bodu', testDir: './apps/bodu/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.bodu } },
    // { name: 'liesi', testDir: './apps/liesi/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.liesi } },
  ],
})
