import { test, expect } from '@core/fixtures/base'
import { requireCredentials } from '@core/config/env'
import { applyAllureMeta, step } from '@core/reporting/allure'
import { PortalAuthFlow } from '../flows/PortalAuthFlow'

test.describe('Portal Tianquan Logout & BFF Session Cookie Lifecycle @auth', () => {
  test.describe.configure({ mode: 'serial' })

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

  test('AUTH-09: enforces __Host-Http-session attributes, X-CSRF: 1 protection, and clean Max-Age=0 deletion on logout @p0', async ({
    page,
    context,
    e2eEnv,
  }) => {
    await applyAllureMeta({
      epic: 'Stellar Enclosure',
      feature: 'Authentication',
      story: 'RFC 10017 __Host-Http-session Cookie & X-CSRF Defense',
      severity: 'blocker',
      tags: ['auth', 'security', 'bff', 'p0', 'app:portal'],
    })

    const credentials = requireCredentials(e2eEnv)
    const authFlow = new PortalAuthFlow(page)
    const expectedHostname = new URL(e2eEnv.urls.portal).hostname
    const logoutSetCookies: string[] = []

    page.on('response', async (response) => {
      if (response.url().includes('/bff/auth/logout')) {
        const headers = await response.headersArray()
        for (const h of headers) {
          if (h.name.toLowerCase() === 'set-cookie') {
            logoutSetCookies.push(h.value)
          }
        }
      }
    })

    await step('Sign in via BFF confidential OAuth 2.1 PKCE redirect flow', async () => {
      await authFlow.signIn(e2eEnv.urls.portal, credentials)
    })

    await step('Verify __Host-Http-session cookie attributes and absence of temporary oauth_tx cookies', async () => {
      const cookies = await context.cookies(e2eEnv.urls.portal)
      const sessionCookie = cookies.find((c) => c.name === '__Host-Http-session')
      expect(sessionCookie, '__Host-Http-session cookie must exist').toBeDefined()
      expect(sessionCookie?.httpOnly).toBe(true)
      expect(sessionCookie?.secure).toBe(true)
      expect(sessionCookie?.path).toBe('/')
      expect(sessionCookie?.sameSite).toBe('Strict')
      // Host-only cookie in Chromium has no leading dot and matches exact hostname
      expect(sessionCookie?.domain).toBe(expectedHostname)

      const leftoverTxCookies = cookies.filter((c) => c.name.startsWith('__Host-Http-oauth_tx-'))
      expect(leftoverTxCookies).toHaveLength(0)
    })

    await step('Verify BFF rejects requests missing X-CSRF: 1 header with HTTP 403', async () => {
      const missingCsrfStatuses = await page.evaluate(async () => {
        const meResp = await fetch('/bff/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        })
        const apiResp = await fetch('/portal/api/v1/portal/workspace', {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        })
        const logoutResp = await fetch('/bff/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        })
        return {
          me: meResp.status,
          api: apiResp.status,
          logout: logoutResp.status,
        }
      })

      expect(missingCsrfStatuses.me).toBe(403)
      expect(missingCsrfStatuses.api).toBe(403)
      expect(missingCsrfStatuses.logout).toBe(403)
    })

    await step('Sign out and verify __Host-Http-session is deleted with Secure; HttpOnly; Path=/; Max-Age=0 and no Domain', async () => {
      await authFlow.signOut()

      const clearHeader = logoutSetCookies.find((v) => v.startsWith('__Host-Http-session='))
      expect(clearHeader, 'Logout must emit Set-Cookie clearing __Host-Http-session').toBeDefined()
      expect(clearHeader).toMatch(/Max-Age=0/i)
      expect(clearHeader).toMatch(/Path=\//i)
      expect(clearHeader).toMatch(/Secure/i)
      expect(clearHeader).toMatch(/HttpOnly/i)
      expect(clearHeader).not.toMatch(/Domain=/i)

      const remainingCookies = await context.cookies(e2eEnv.urls.portal)
      expect(remainingCookies.find((c) => c.name === '__Host-Http-session')).toBeUndefined()
    })
  })
})

