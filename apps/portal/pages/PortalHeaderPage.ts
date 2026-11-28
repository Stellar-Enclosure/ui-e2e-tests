import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Black-box Page Object for the Portal top bar user & auth menu.
 * Uses user-facing ARIA labels and visible text rather than internal CSS/component details.
 */
export class PortalHeaderPage {
  readonly userMenuButton: Locator
  readonly errorAlert: Locator

  constructor(private readonly page: Page) {
    this.userMenuButton = page.getByRole('button', { name: '用户菜单' })
    this.errorAlert = page.getByRole('alert')
  }

  async openHome(baseUrl?: string): Promise<void> {
    await this.page.goto(baseUrl ?? '/')
    await expect(this.userMenuButton).toBeVisible()
  }

  async openUserMenu(): Promise<void> {
    await this.userMenuButton.click()
  }

  async clickLogin(): Promise<void> {
    await this.openUserMenu()
    await this.page.getByRole('menuitem', { name: '登录' }).click()
  }

  async clickLocalLogout(): Promise<void> {
    await this.openUserMenu()
    await this.page.getByRole('menuitem', { name: '退出当前门户' }).click()
  }

  async clickSsoLogout(): Promise<void> {
    await this.openUserMenu()
    await this.page.getByRole('menuitem', { name: '统一退出（SSO）' }).click()
  }

  async expectSignedOut(): Promise<void> {
    await expect(this.userMenuButton).toContainText('登录')
  }

  async expectSignedIn(tenantId: string, expectedSubject?: string): Promise<void> {
    await expect(this.userMenuButton).toContainText(`租户 ${tenantId}`)
    if (expectedSubject) {
      await expect(this.userMenuButton).toContainText(expectedSubject)
    }
  }
}
