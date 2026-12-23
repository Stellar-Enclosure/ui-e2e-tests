import type { Page } from '@playwright/test'
import { PortalHeaderPage } from '../pages/PortalHeaderPage'
import { PortalLoginPage } from '../pages/PortalLoginPage'

/**
 * Reusable black-box authentication flow for Portal and embedded workbench apps.
 */
export class PortalAuthFlow {
  readonly loginPage: PortalLoginPage
  readonly headerPage: PortalHeaderPage

  constructor(page: Page) {
    this.loginPage = new PortalLoginPage(page)
    this.headerPage = new PortalHeaderPage(page)
  }

  async signIn(
    portalUrl: string,
    credentials: { readonly username: string; readonly password: string },
    options?: { readonly remember?: boolean },
  ): Promise<void> {
    await this.loginPage.open(portalUrl)
    await this.loginPage.submitCredentials(credentials.username, credentials.password, options)
    await this.headerPage.expectSignedIn()
  }

  async signOut(): Promise<void> {
    await this.headerPage.logout()
    await this.loginPage.expectReady()
  }
}
