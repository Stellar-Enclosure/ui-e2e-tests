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
          PORTAL_URL: env.urls.portal,
          SHOUBING_URL: env.urls.shoubing,
          TENANT_ID: env.tenantId,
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
    {
      name: 'shoubing',
      testDir: './apps/shoubing/specs',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: env.urls.shoubing,
      },
    },
    // Future apps can be enabled as specs are added:
    // { name: 'jianshen', testDir: './apps/jianshen/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.jianshen } },
    // { name: 'tianshu', testDir: './apps/tianshu/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.tianshu } },
    // { name: 'yuheng', testDir: './apps/yuheng/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.yuheng } },
    // { name: 'yaoguang', testDir: './apps/yaoguang/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.yaoguang } },
    // { name: 'tianji', testDir: './apps/tianji/specs', use: { ...devices['Desktop Chrome'], baseURL: env.urls.tianji } },
  ],
})
