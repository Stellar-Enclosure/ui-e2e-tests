import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'
import { applyAllureMeta, step } from '@core/reporting/allure'
import { PortalHeaderPage } from '../pages/PortalHeaderPage'
import { IdpLoginPage } from '@apps/shoubing/pages/IdpLoginPage'

test.describe('Portal OAuth2/OIDC Login Flow @auth', () => {
  test('signs in via Shoubing IdP and persists session across reload @smoke @p0', async ({ page, e2eEnv }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Portal OIDC PKCE Login',
      severity: 'blocker',
      tags: ['auth', 'smoke', 'p0', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const portalHeader = new PortalHeaderPage(page)
    const idpLogin = new IdpLoginPage(page)

    await step('Open Portal home as unauthenticated user', async () => {
      await portalHeader.openHome(e2eEnv.urls.portal)
      await portalHeader.expectSignedOut()
    })

    await step('Trigger OAuth2 PKCE login and reach Shoubing IdP', async () => {
      await portalHeader.clickLogin()
      await idpLogin.expectLoaded(e2eEnv.tenantId)
    })

    await step('Submit valid credentials and return to Portal', async () => {
      await idpLogin.submitCredentials(username, password)
      await expect(page).toHaveURL(new RegExp(`^${escapeRegExp(e2eEnv.urls.portal)}/`))
      await expect(page).not.toHaveURL(/\/auth\/oidc\/callback\//)
      await portalHeader.expectSignedIn(e2eEnv.tenantId)
    })

    await step('Reload Portal and verify session remains active', async () => {
      await page.reload()
      await portalHeader.expectSignedIn(e2eEnv.tenantId)
    })
  })

  test('shows error alert on invalid credentials without creating a session @p1', async ({ page, e2eEnv }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Invalid Credentials Handling',
      severity: 'critical',
      tags: ['auth', 'negative', 'p1', 'app:portal'],
    })

    const portalHeader = new PortalHeaderPage(page)
    const idpLogin = new IdpLoginPage(page)

    await step('Navigate from Portal to Shoubing IdP login page', async () => {
      await portalHeader.openHome(e2eEnv.urls.portal)
      await portalHeader.clickLogin()
      await idpLogin.expectLoaded(e2eEnv.tenantId)
    })

    await step('Submit invalid credentials and verify error alert', async () => {
      await idpLogin.submitCredentials(
        e2eEnv.credentials.invalidUsername,
        e2eEnv.credentials.invalidPassword,
      )
      await idpLogin.expectLoaded(e2eEnv.tenantId)
      await idpLogin.expectInvalidCredentialsError()
    })
  })
})

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
