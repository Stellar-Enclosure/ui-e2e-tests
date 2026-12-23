import { expect, type Locator, type Page } from '@playwright/test'

/**
 * Black-box Page Object for Portal's built-in Tianquan login page (`PortalLoginPage`).
 * Covers tenant auto-resolution, credential submission, client-side validation,
 * remember-username preference, language switching, and sign-in help dialog.
 */
export class PortalLoginPage {
  readonly card: Locator
  readonly heading: Locator
  readonly usernameInput: Locator
  readonly passwordInput: Locator
  readonly passwordToggleButton: Locator
  readonly rememberCheckbox: Locator
  readonly submitButton: Locator
  readonly formErrorAlert: Locator
  readonly usernameErrorAlert: Locator
  readonly passwordErrorAlert: Locator
  readonly languageSelect: Locator
  readonly helpButton: Locator
  readonly forgotPasswordButton: Locator
  readonly helpDialog: Locator

  constructor(private readonly page: Page) {
    this.card = page.getByRole('region', { name: /星垣工作台登录|Sign in to Stellar Enclosure/ })
    this.heading = page.getByRole('heading', { name: /欢迎回来|Welcome back/ })
    this.usernameInput = page.locator('input[name="username"]')
    this.passwordInput = page.locator('input[name="password"]')
    this.passwordToggleButton = page.getByRole('button', {
      name: /显示密码|隐藏密码|Show password|Hide password/,
    })
    this.rememberCheckbox = page.getByRole('checkbox', { name: /记住账号|Remember username/ })
    this.submitButton = page.locator('button[type="submit"]')
    this.formErrorAlert = page.locator('.login-alert[role="alert"]')
    this.usernameErrorAlert = page.locator('#username-error[role="alert"]')
    this.passwordErrorAlert = page.locator('#password-error[role="alert"]')
    this.languageSelect = page.getByRole('combobox', { name: /切换语言|Language/ })
    this.helpButton = page.getByRole('button', { name: /登录帮助|Sign-in help/ })
    this.forgotPasswordButton = page.getByRole('button', { name: /忘记密码？|Forgot password\?/ })
    this.helpDialog = page.getByRole('dialog')
  }

  async open(url = './'): Promise<void> {
    await this.page.goto(url)
    await this.expectReady()
  }

  /**
   * Waits for the login card to render and for `/auth/resolve-tenant` to finish
   * so that form inputs and the submit button become enabled.
   */
  async expectReady(): Promise<void> {
    await expect(this.card).toBeVisible()
    await expect(this.usernameInput).toBeEnabled()
    await expect(this.passwordInput).toBeEnabled()
    await expect(this.submitButton).toBeEnabled()
  }

  async submitCredentials(
    username: string,
    password: string,
    options?: { readonly remember?: boolean },
  ): Promise<void> {
    await this.usernameInput.fill(username)
    await this.passwordInput.fill(password)
    if (options?.remember !== undefined) {
      await this.rememberCheckbox.setChecked(options.remember)
    }
    await this.submitButton.click()
  }

  async submitEmpty(): Promise<void> {
    await this.usernameInput.clear()
    await this.passwordInput.clear()
    await this.submitButton.click()
  }

  async expectInvalidCredentialsError(): Promise<void> {
    await expect(this.formErrorAlert).toBeVisible()
  }

  async switchLanguage(locale: 'zh-CN' | 'en-US'): Promise<void> {
    await this.languageSelect.selectOption(locale)
  }

  async openHelpDialog(kind: 'help' | 'forgot' = 'help'): Promise<void> {
    if (kind === 'forgot') {
      await this.forgotPasswordButton.click()
    } else {
      await this.helpButton.click()
    }
    await expect(this.helpDialog).toBeVisible()
  }

  async closeHelpDialog(): Promise<void> {
    await this.helpDialog.getByRole('button', { name: /关闭|Close/ }).click()
    await expect(this.helpDialog).toBeHidden()
  }
}
