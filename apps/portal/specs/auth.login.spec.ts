import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'
import { applyAllureMeta, step } from '@core/reporting/allure'
import { PortalHeaderPage } from '../pages/PortalHeaderPage'
import { PortalLoginPage } from '../pages/PortalLoginPage'

test.describe('Portal Tianquan Unified Login Flow @auth', () => {
  test('AUTH-01: signs in with valid credentials and persists session across reload @smoke @p0', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Portal Tianquan Unified Login',
      severity: 'blocker',
      tags: ['auth', 'smoke', 'p0', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const loginPage = new PortalLoginPage(page)
    const headerPage = new PortalHeaderPage(page)

    await step('Open Portal and wait for tenant auto-resolution on login page', async () => {
      await loginPage.open(e2eEnv.urls.portal)
    })

    await step('Submit valid credentials and enter Portal workbench shell', async () => {
      await loginPage.submitCredentials(username, password)
      await headerPage.expectSignedIn()
    })

    await step('Reload Portal and verify session is restored automatically', async () => {
      await page.reload()
      await headerPage.expectSignedIn()
    })
  })

  test('AUTH-02: validates required username and password before submitting @p1 @negative', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Login Form Validation',
      severity: 'normal',
      tags: ['auth', 'negative', 'p1', 'app:portal'],
    })

    const loginPage = new PortalLoginPage(page)

    await step('Open Portal login page', async () => {
      await loginPage.open(e2eEnv.urls.portal)
    })

    await step('Submit empty form and verify inline validation alerts', async () => {
      await loginPage.submitEmpty()
      await expect(loginPage.usernameErrorAlert).toBeVisible()
      await expect(loginPage.passwordErrorAlert).toBeVisible()
    })
  })

  test('AUTH-03: shows error alert on invalid credentials without creating a session @p1 @negative', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Invalid Credentials Handling',
      severity: 'critical',
      tags: ['auth', 'negative', 'p1', 'app:portal'],
    })

    const loginPage = new PortalLoginPage(page)
    const headerPage = new PortalHeaderPage(page)

    await step('Open Portal login page', async () => {
      await loginPage.open(e2eEnv.urls.portal)
    })

    await step('Submit nonexistent credentials and verify error alert', async () => {
      await loginPage.submitCredentials(
        e2eEnv.credentials.invalidUsername,
        e2eEnv.credentials.invalidPassword,
      )
      await loginPage.expectInvalidCredentialsError()
      await expect(headerPage.userMenuButton).toBeHidden()
    })
  })

  test('AUTH-04: remembers username when checked without storing password @p1', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Remember Username Preference',
      severity: 'normal',
      tags: ['auth', 'p1', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const loginPage = new PortalLoginPage(page)
    const headerPage = new PortalHeaderPage(page)

    await step('Sign in with "Remember username" checked', async () => {
      await loginPage.open(e2eEnv.urls.portal)
      await loginPage.submitCredentials(username, password, { remember: true })
      await headerPage.expectSignedIn()
    })

    await step('Sign out and verify username is prefilled while password stays empty', async () => {
      await headerPage.logout()
      await loginPage.expectReady()
      await expect(loginPage.usernameInput).toHaveValue(username)
      await expect(loginPage.passwordInput).toHaveValue('')
    })
  })

  test('AUTH-05: supports zh-CN / en-US language toggle and help dialog @p1', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Login Page I18n & Help Dialog',
      severity: 'minor',
      tags: ['auth', 'p1', 'app:portal'],
    })

    const loginPage = new PortalLoginPage(page)

    await step('Open Portal login page and toggle language to English and back', async () => {
      await loginPage.open(e2eEnv.urls.portal)
      await loginPage.switchLanguage('en-US')
      await expect(loginPage.heading).toHaveText('Welcome back')
      await loginPage.switchLanguage('zh-CN')
      await expect(loginPage.heading).toHaveText('欢迎回来')
    })

    await step('Open and close sign-in help and forgot-password dialogs', async () => {
      await loginPage.openHelpDialog('help')
      await loginPage.closeHelpDialog()
      await loginPage.openHelpDialog('forgot')
      await loginPage.closeHelpDialog()
    })
  })

  test('AUTH-06: preserves deep link route after signing in @p1', async ({ page, e2eEnv }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Deep Link Route Preservation',
      severity: 'normal',
      tags: ['auth', 'p1', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const loginPage = new PortalLoginPage(page)
    const headerPage = new PortalHeaderPage(page)
    const deepLinkUrl = new URL('agent', e2eEnv.urls.portal).href

    await step('Visit /portal/agent while unauthenticated and confirm login gate renders in-place', async () => {
      await loginPage.open(deepLinkUrl)
      await expect(page).toHaveURL(/\/portal\/agent\/?$/)
    })

    await step('Sign in and verify browser remains on /portal/agent', async () => {
      await loginPage.submitCredentials(username, password)
      await headerPage.expectSignedIn()
      await expect(page).toHaveURL(/\/portal\/agent\/?$/)
    })
  })
})
