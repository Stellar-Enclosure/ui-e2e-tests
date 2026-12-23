import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Black-box Page Object for the authenticated Portal workbench top bar (`PortalLayout`).
 * Uses user-facing ARIA labels and visible text rather than internal CSS/component details.
 */
export class PortalHeaderPage {
  readonly appLauncherButton: Locator
  readonly userMenuButton: Locator
  readonly logoutMenuItem: Locator
  readonly errorAlert: Locator

  constructor(private readonly page: Page) {
    this.appLauncherButton = page.getByRole('button', { name: /应用目录|Applications/ })
    this.userMenuButton = page.getByRole('button', { name: /用户菜单|User menu/ })
    this.logoutMenuItem = page.getByRole('menuitem', { name: /退出登录|Sign Out/ })
    this.errorAlert = page.getByRole('alert')
  }

  async expectSignedIn(expectedDisplayOrUsername?: string): Promise<void> {
    await expect(this.appLauncherButton).toBeVisible()
    await expect(this.userMenuButton).toBeVisible()
    if (expectedDisplayOrUsername) {
      await expect(this.userMenuButton).toContainText(expectedDisplayOrUsername)
    }
  }

  async openUserMenu(): Promise<void> {
    await this.userMenuButton.click()
    await expect(this.logoutMenuItem).toBeVisible()
  }

  async logout(): Promise<void> {
    await this.openUserMenu()
    await this.logoutMenuItem.click()
  }

  async openAppLauncher(): Promise<void> {
    await this.appLauncherButton.click()
    await expect(this.page.getByRole('dialog')).toBeVisible()
  }
}
