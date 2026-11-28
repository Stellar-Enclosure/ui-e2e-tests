import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Black-box Page Object for the Shoubing tenant OAuth2/OIDC IdP login page
 * (`/tenants/{tenantId}/login`).
 */
export class IdpLoginPage {
  readonly usernameInput: Locator
  readonly passwordInput: Locator
  readonly submitButton: Locator
  readonly errorAlert: Locator

  constructor(private readonly page: Page) {
    this.usernameInput = page.locator('input[name="username"]')
    this.passwordInput = page.locator('input[name="password"]')
    this.submitButton = page.locator('button[type="submit"]')
    this.errorAlert = page.getByRole('alert')
  }

  async expectLoaded(tenantId: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`/tenants/${tenantId}/login`))
    await expect(this.usernameInput).toBeVisible()
    await expect(this.passwordInput).toBeVisible()
    await expect(this.submitButton).toBeVisible()
  }

  async submitCredentials(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username)
    await this.passwordInput.fill(password)
    await this.submitButton.click()
  }

  async expectInvalidCredentialsError(): Promise<void> {
    await expect(this.errorAlert).toBeVisible()
  }
}
