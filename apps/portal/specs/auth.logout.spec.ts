import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'
import { applyAllureMeta, step } from '@core/reporting/allure'
import { PortalAuthFlow } from '../flows/PortalAuthFlow'

test.describe('Portal Tianquan Logout Flow @auth', () => {
  test('AUTH-07: signs out from user menu and does not restore session on reload @smoke @p0', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Portal Sign Out',
      severity: 'blocker',
      tags: ['auth', 'smoke', 'p0', 'app:portal'],
    })

    const credentials = requireCredentials(e2eEnv)
    const authFlow = new PortalAuthFlow(page)

    await step('Sign in to Portal', async () => {
      await authFlow.signIn(e2eEnv.urls.portal, credentials)
    })

    await step('Click Sign Out from user menu and return to login page', async () => {
      await authFlow.signOut()
      await expect(authFlow.headerPage.userMenuButton).toBeHidden()
    })

    await step('Reload Portal and verify session remains terminated', async () => {
      await page.reload()
      await authFlow.loginPage.expectReady()
      await expect(authFlow.headerPage.userMenuButton).toBeHidden()
    })
  })
})
