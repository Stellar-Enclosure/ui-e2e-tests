import { test as base, expect } from '@playwright/test'
import { loadE2eEnv, type E2eEnvConfig } from '../config/env'

export interface CoreFixtures {
  readonly e2eEnv: E2eEnvConfig
}

/**
 * Shared base fixture for all apps.
 * - Exposes typed environment config (`e2eEnv`)
 * - Captures uncaught page errors and HTTP >= 500 responses and attaches diagnostics on failure
 */
export const test = base.extend<CoreFixtures>({
  e2eEnv: async ({}, use) => {
    await use(loadE2eEnv())
  },

  page: async ({ page }, use, testInfo) => {
    const pageErrors: string[] = []
    const consoleErrors: string[] = []
    const serverErrors: string[] = []

    page.on('pageerror', (error) => {
      pageErrors.push(`${error.name}: ${error.message}`)
    })

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })

    page.on('response', (response) => {
      if (response.status() >= 500) {
        serverErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`)
      }
    })

    await use(page)

    if (testInfo.status !== testInfo.expectedStatus) {
      const diagnostics = [
        `URL: ${page.url()}`,
        pageErrors.length ? `Page Errors:\n- ${pageErrors.join('\n- ')}` : 'Page Errors: none',
        consoleErrors.length ? `Console Errors:\n- ${consoleErrors.join('\n- ')}` : 'Console Errors: none',
        serverErrors.length ? `HTTP 5xx:\n- ${serverErrors.join('\n- ')}` : 'HTTP 5xx: none',
      ].join('\n\n')

      await testInfo.attach('browser-diagnostics.txt', {
        body: diagnostics,
        contentType: 'text/plain',
      })
    }
  },
})

export { expect }
