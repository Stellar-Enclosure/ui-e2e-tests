# Stellar Enclosure UI 自动化测试规范（Playwright + Allure）

## 1. 目标与边界

本规范用于指导 Stellar Enclosure 平台（`portal` 及六大子控制台 `shoubing` / `jianshen` / `tianshu` / `yuheng` / `yaoguang` / `tianji`）的 **黑盒 UI 端到端（E2E）自动化测试** 建设。

- **当前阶段（单仓探索期）**：统一沉淀在 `ui-e2e-tests` 仓库，快速验证登录、核心链路、微前端（Wujie）承载及报告体系。
- **演进目标（按 biz/app 拆分期）**：目录与依赖边界从第一天即按“公共底座 + 独立应用目录”隔离，后续拆仓时可将 `src/core` 发布为内部包 `@stellar-enclosure/e2e-core`，各 `apps/<app>` 独立迁出为 `<app>-e2e-tests`。

### 黑盒测试边界（严格遵守）

1. **只通过浏览器可见行为与公开契约交互**：以真实用户视角操作页面、表单、导航、弹窗、回调和可见状态。
2. **禁止依赖内部实现细节**：不读取前端私有内存状态（如内部 Redux/Context/window 私有变量）、不直接连业务数据库造数或断言、不绕过 OAuth2/PKCE 鉴权强行注入伪造 Token。
3. **测试数据准备必须通过公开 API 或 UI 完成**：若后续需要数据准备/清理，统一通过受控的公开业务接口（使用测试账号 Token）或独立测试租户执行，且用例结束后自清理。

---

## 2. 技术栈与工具选型

| 维度 | 选型 | 说明 |
| --- | --- | --- |
| 测试框架 | `@playwright/test` + TypeScript | 原生自动等待、隔离 Context、Trace/Video/Screenshot 证据完备 |
| 测试报告 | `allure-playwright` + Playwright HTML Report | 日常调试看 Playwright Trace/HTML；团队/CI 趋势与用例分类看 Allure |
| 配置管理 | `dotenv` (`.env.local` > `.env` > 环境变量) | 环境 URL、租户、账号彻底与代码解耦 |
| 运行时 | Node.js 24+ / npm 11+ | 与 `portal` 及各子前端仓库保持一致 |

---

## 3. 目录结构与未来拆仓规范

```text
ui-e2e-tests/
├── docs/
│   └── UI-AUTOMATION-SPEC.md          # 本规范
├── src/
│   └── core/                          # 【未来抽离为 @stellar-enclosure/e2e-core】
│       ├── config/env.ts              # 环境与凭据加载
│       ├── fixtures/base.ts           # 公共 Fixture（日志/5xx/诊断附件）
│       ├── reporting/allure.ts        # Allure 统一标签与步骤封装
│       └── auth/                      # 公共登录流/storageState 管理（按需扩展）
├── apps/                              # 【未来按 biz/app 拆分为独立仓库】
│   ├── portal/
│   │   ├── pages/                     # Portal 页面对象（POM）
│   │   ├── flows/                     # 跨页业务流封装（可选）
│   │   └── specs/                     # 测试用例（*.spec.ts）
│   ├── shoubing/
│   │   ├── pages/                     # 含 IdP 登录页 POM（跨应用复用）
│   │   └── specs/
│   ├── jianshen/
│   ├── tianshu/
│   ├── yuheng/
│   ├── yaoguang/
│   └── tianji/
├── playwright.config.ts
├── tsconfig.json
├── .env.example
└── package.json
```

### 拆仓兼容性红线

1. **禁止横向耦合**：`apps/tianshu` 不得直接 import `apps/yuheng` 的内部页面对象；跨应用共用的能力（如 IdP 登录页、Portal 壳操作）应上移到 `src/core` 或显式约定为公共认证模块。
2. **禁止硬编码环境域名与租户 ID**：所有 URL、租户、账号统一从 `e2eEnv` Fixture 读取。
3. **独立 Playwright Project**：每个 `apps/<app>` 在 `playwright.config.ts` 中对应独立 `project`，支持 `npx playwright test --project=portal` 单独执行。

---

## 4. 定位器与微前端（Wujie）编写规范

### 4.1 定位器优先级（黑盒友好、抗重构）

按以下顺序优先选择：

1. **语义角色**：`page.getByRole('button', { name: '用户菜单' })`、`getByRole('menuitem', { name: '登录' })`、`getByRole('alert')`
2. **表单标签 / 占位符**：`page.getByLabel(...)`、`page.getByPlaceholder(...)`
3. **语义属性**：`input[name="username"]`、`input[name="password"]`、`button[type="submit"]`
4. **稳定测试钩子**：`page.getByTestId('portal-app-sider')`（仅当无合适 ARIA 语义时，要求前端显式维护 `data-testid`）
5. **严禁使用**：脆弱的 Ant Design 动态 class（如 `.ant-btn-css-var-xxx`）、深层 XPath、nth-child 索引链。

### 4.2 Wujie 微前端定位原则

- Portal 壳元素（顶栏、Tab 栏、应用目录抽屉、左侧菜单）直接在宿主 `page` 上定位。
- Wujie 子应用可能挂载在 Shadow DOM 或 iframe 中：
  - Playwright 默认穿透开放 Shadow Root；
  - 若子应用位于 iframe，必须通过 `page.frameLocator(...)` 显式封装在子应用 Page Object 内，禁止在 spec 中散落 frame 查找逻辑。

---

## 5. 认证、凭据与 TLS 安全规范

1. **零明文提交**：真实测试账号、密码、Token 严禁写入代码或 `.env.example`，只能放在本地 `.env.local`（已 gitignore）或 CI Protected Secrets 中。
2. **独立测试账号**：
   - 使用专用于 E2E 的非管理员/最小权限测试账号，避免污染个人或生产/演示账号；
   - 异常密码用例（负向测试）应使用独立的不存在用户名（`E2E_INVALID_USERNAME`），避免触发真实测试账号的登录失败锁定（Account Lockout）或风控限流。
3. **会话隔离策略**：
   - **认证类用例（`@auth`）**：必须使用全新空白的 `BrowserContext`（不复用 `storageState`），完整验证真实登录、回调、刷新持久化与退出流程。
   - **业务功能用例（非 `@auth`）**：后续可通过独立 `auth.setup.ts` 项目执行一次 UI 登录并产出 `.auth/<role>.json` 的 `storageState` 供业务用例复用，大幅缩短执行时间。
4. **内网 CA 与 TLS**：
   - `pve-test` 等测试环境使用内部自签 CA（`*.k8s.internal.egon.top`），**优先**通过 `NODE_EXTRA_CA_CERTS=/path/to/ca.crt` 或系统信任链校验 TLS；
   - 仅在本地临时排障时允许设置 `E2E_IGNORE_HTTPS_ERRORS=true`，CI 默认保持 `false`。

---

## 6. 用例分层、命名与标签规范

### 6.1 文件命名

- Page Object：`apps/<app>/pages/<PageName>Page.ts`（PascalCase + `Page` 后缀）
- 业务流：`apps/<app>/flows/<FlowName>Flow.ts`
- 测试用例：`apps/<app>/specs/<domain>.<feature>.spec.ts`（如 `auth.login.spec.ts`、`auth.logout.spec.ts`）

### 6.2 标准标签（用于 `--grep` 按需执行）

| 标签 | 含义 | 典型触发时机 |
| --- | --- | --- |
| `@smoke` | 冒烟主链路（3~5 分钟内跑完） | 每次发布/部署后必跑 |
| `@auth` | 登录、回调、退出、SSO、多租户认证 | 认证或网关变更必跑 |
| `@p0` / `@p1` / `@p2` | 业务优先级 | P0 阻断发布，P1 每日回归 |
| `@negative` | 负向/异常/安全边界用例 | 回归套件 |
| `@app:<name>` | 所属应用（如 `@app:portal`） | 按应用筛选 |

---

## 7. 稳定性与反 Flaky 铁律

1. **禁止 `page.waitForTimeout(...)`**：一律使用 Playwright Web-First 断言（`await expect(locator).toBeVisible()`、`await expect(page).toHaveURL(...)`）或显式等待网络响应（`page.waitForResponse(...)`）。
2. **POM 只封装动作与局部断言，Spec 表达业务意图**：复杂流程用 `step('步骤描述', async () => { ... })` 包裹，便于在 Allure 中形成清晰的步骤树。
3. **用例完全独立、可乱序、可并发**：禁止 Case B 依赖 Case A 留下的登录态或业务数据。
4. **失败必留证**：`playwright.config.ts` 已开启失败自动保留 `screenshot`、`video`、`trace` 以及 `browser-diagnostics.txt`（包含 URL、Console Error、Page Error、HTTP 5xx）。

---

## 8. Allure 报告规范

每条用例必须调用 `applyAllureMeta(...)` 标注：

- `epic`：平台或业务域（如 `Stellar Enclosure`）
- `feature`：模块能力（如 `Authentication`、`Workbench Navigation`）
- `story`：具体用户故事（如 `Portal OIDC PKCE Login`）
- `severity`：`blocker` / `critical` / `normal` / `minor` / `trivial`
- `tags`：与 Playwright 标签对齐

本地生成并查看报告：

```bash
npm run report:allure:generate
npm run report:allure:open
```

---

## 9. 登录流程黑盒测试矩阵（首期基线）

针对 Stellar Enclosure 的 **Portal -> Shoubing IdP（OAuth2 Authorization Code + S256 PKCE）-> OIDC Callback -> Portal Session** 链路，首期需覆盖以下黑盒场景：

| 编号 | 场景 | 优先级 | 核心黑盒断言 |
| --- | --- | --- | --- |
| AUTH-01 | Portal 正常登录与刷新持久化 | `@smoke @p0` | 未登录显示“登录” -> 跳转 Shoubing `/tenants/{tenantId}/login` -> 提交有效凭据 -> 回调完成且 URL 清除 `/auth/oidc/callback/` -> 顶栏显示 `{subject} · 租户 {tenantId}` -> `page.reload()` 后保持登录态 |
| AUTH-02 | 错误凭据登录失败 | `@p1 @negative` | 提交无效账号/密码 -> 停留在 IdP 登录页 -> 显示可见 `role="alert"` 错误提示 -> 回到 Portal 仍为未登录态 |
| AUTH-03 | 本地退出（退出当前门户） | `@p0` | 已登录 -> 点击用户菜单“退出当前门户” -> 顶栏恢复“登录” -> 刷新后仍为未登录态 |
| AUTH-04 | 统一退出（SSO 退出） | `@p1` | 已登录 -> 点击“统一退出（SSO）” -> 回到未登录态 -> 再次点击登录必须重新出现 IdP 登录表单（不能静默免密复登） |
| AUTH-05 | 绕过授权直访 IdP 登录页 | `@p1 @negative` | 新空白上下文直接访问 `/tenants/{tenantId}/login`（无 authorize 事务） -> 返回 404，不展示登录表单 |
| AUTH-06 | 无效/伪造 OIDC 回调 URL | `@p1 @negative` | 直接访问 `/auth/oidc/callback/tenant-a?code=invalid&state=invalid` -> Portal 展示错误提示（`CALLBACK_FAILED` 对应文案）且不建立登录态 |
| AUTH-07 | 深链登录后返回原路径（returnTo） | `@p1` | 未登录访问受控路径（如 `/agent` 或 `/xingyuan/...`） -> 点击登录完成认证 -> 自动回到原目标路径而非丢失上下文 |
