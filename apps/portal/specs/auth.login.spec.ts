import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'
import { applyAllureMeta, step } from '@core/reporting/allure'
import { PortalHeaderPage } from '../pages/PortalHeaderPage'
import { PortalLoginPage } from '../pages/PortalLoginPage'

const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/
const FORBIDDEN_TOKEN_FIELD_PATTERN = /"(?:access_token|refresh_token|id_token|accessToken|refreshToken|idToken)"\s*:/

test.describe('Portal Tianquan Unified Login Flow @auth', () => {
  test.describe.configure({ mode: 'serial' })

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

  test('AUTH-06: preserves deep link route across BFF top-level OAuth 2.1 redirect @p1', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'Deep Link Route Preservation via BFF Login Redirect',
      severity: 'normal',
      tags: ['auth', 'bff', 'p1', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const loginPage = new PortalLoginPage(page)
    const headerPage = new PortalHeaderPage(page)
    const deepLinkUrl = new URL('agent', e2eEnv.urls.portal).href

    await step('Visit /portal/agent while unauthenticated and verify BFF OAuth redirect prompt', async () => {
      await loginPage.open(deepLinkUrl)
      await expect(page).toHaveURL(/oauth2_authorize=/)
    })

    await step('Sign in and verify BFF callback restores browser to /portal/agent', async () => {
      await loginPage.submitCredentials(username, password)
      await headerPage.expectSignedIn()
      await expect(page).toHaveURL(/\/portal\/agent\/?$/)
    })
  })

  test('AUTH-08: leaks zero AT/RT in HTTP traffic, URLs, or browser storage, emits zero CSP violations, and survives external deep-link under SameSite=Strict @p0', async ({
    page,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'RFC 10017 Zero-Token Audit, CSP Enforcement & SameSite=Strict External Deep-Link',
      severity: 'blocker',
      tags: ['auth', 'security', 'bff', 'csp', 'p0', 'app:portal'],
    })

    const { username, password } = requireCredentials(e2eEnv)
    const loginPage = new PortalLoginPage(page)
    const headerPage = new PortalHeaderPage(page)
    const tokenLeaks: string[] = []
    const cspViolations: string[] = []

    await page.addInitScript(() => {
      const win = window as Window & { __cspViolations?: string[] }
      win.__cspViolations = []
      window.addEventListener('securitypolicyviolation', (event) => {
        win.__cspViolations?.push(`${event.violatedDirective} -> ${event.blockedURI}`)
      })
    })

    page.on('request', (request) => {
      const url = request.url()
      if (JWT_PATTERN.test(url) || /[?&#](?:access_token|refresh_token|id_token)=/i.test(url)) {
        tokenLeaks.push(`Request URL leaked token: ${url}`)
      }
      const authHeader = request.headers()['authorization']
      if (authHeader) {
        tokenLeaks.push(`Browser sent Authorization header on ${url}`)
      }
    })

    page.on('response', async (response) => {
      const url = response.url()
      const headers = response.headers()
      const location = headers['location'] ?? ''
      if (JWT_PATTERN.test(location) || /[?&#](?:access_token|refresh_token|id_token)=/i.test(location)) {
        tokenLeaks.push(`Redirect Location leaked token on ${url}: ${location}`)
      }
      const contentType = headers['content-type'] ?? ''
      if (contentType.includes('application/json')) {
        const bodyText = await response.text().catch(() => '')
        if (JWT_PATTERN.test(bodyText) || FORBIDDEN_TOKEN_FIELD_PATTERN.test(bodyText)) {
          tokenLeaks.push(`JSON response body leaked token on ${url}`)
        }
      }
    })

    await step('Sign in through BFF OAuth 2.1 PKCE redirect flow', async () => {
      await loginPage.open(e2eEnv.urls.portal)
      await loginPage.submitCredentials(username, password)
      await headerPage.expectSignedIn()
    })

    await step('Verify localStorage, sessionStorage, document.cookie, and HTTP traffic contain zero AT/RT/id_token', async () => {
      const browserStorageDump = await page.evaluate(() => {
        const ls: Record<string, string> = {}
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i)
          if (k) ls[k] = window.localStorage.getItem(k) ?? ''
        }
        const ss: Record<string, string> = {}
        for (let i = 0; i < window.sessionStorage.length; i += 1) {
          const k = window.sessionStorage.key(i)
          if (k) ss[k] = window.sessionStorage.getItem(k) ?? ''
        }
        const win = window as Window & { __cspViolations?: string[] }
        return {
          localStorageJson: JSON.stringify(ls),
          sessionStorageJson: JSON.stringify(ss),
          readableCookie: document.cookie,
          cspViolations: win.__cspViolations ?? [],
        }
      })

      expect(tokenLeaks).toEqual([])
      expect(browserStorageDump.localStorageJson).not.toMatch(JWT_PATTERN)
      expect(browserStorageDump.localStorageJson).not.toMatch(FORBIDDEN_TOKEN_FIELD_PATTERN)
      expect(browserStorageDump.sessionStorageJson).not.toMatch(JWT_PATTERN)
      expect(browserStorageDump.sessionStorageJson).not.toMatch(FORBIDDEN_TOKEN_FIELD_PATTERN)
      expect(browserStorageDump.readableCookie).not.toContain('__Host-Http-session')
      expect(browserStorageDump.readableCookie).not.toMatch(JWT_PATTERN)
      cspViolations.push(...browserStorageDump.cspViolations)
      expect(cspViolations).toEqual([])
    })

    await step('Simulate external-origin link click into /portal/agent under SameSite=Strict and verify authenticated state without redirect loop', async () => {
      const deepLinkUrl = new URL('agent', e2eEnv.urls.portal).href
      await page.goto(deepLinkUrl, { referer: 'https://external-referrer.example/' })
      await headerPage.expectSignedIn()
      await expect(page).toHaveURL(/\/portal\/agent\/?$/)
    })
  })
})
