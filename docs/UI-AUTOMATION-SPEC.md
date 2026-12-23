# Stellar Enclosure UI 自动化测试规范（Playwright + Allure）

## 1. 目标与边界

本规范用于指导 Stellar Enclosure 紫微体系（`ziwei`）全部前端应用的 **黑盒 UI 端到端（E2E）自动化测试** 建设，覆盖：

- **统一门户**：`portal`（`/portal/`，Wujie 工作台宿主与内置天权统一登录页）
- **平台控制台**：`tianquan`（天权：身份/组织/RBAC3/OAuth2，原授柄/剑身已合并下线）、`tianshu`（天枢）、`yuheng`（玉衡）、`yaoguang`（瑶光）、`tianji`（天机）、`tianxuan`（天璇）
- **业务应用**：`chuanshe`（传舍）、`zongren`（宗人）、`bodu`（帛度）、`liesi`（列肆）

- **当前阶段（单仓探索期）**：统一沉淀在 `ui-e2e-tests` 仓库，快速验证登录、工作台导航、Wujie 微前端承载及报告体系。
- **演进目标（按 biz/app 拆分期）**：目录与依赖边界从第一天即按“公共底座 + 独立应用目录”隔离，后续拆仓时可将 `src/core` 发布为内部包 `@stellar-enclosure/e2e-core`，各 `apps/<app>` 独立迁出为 `<app>-e2e-tests`。

### 黑盒测试边界（严格遵守）

1. **只通过浏览器可见行为与公开契约交互**：以真实用户视角操作页面、表单、导航、弹窗、多语言切换与可见状态。
2. **禁止依赖内部实现细节**：不读取前端私有内存状态（如 `window.__STELLAR_TIANQUAN_AUTH__` 或 React 内部状态）、不直接连业务数据库造数或断言、不绕过天权认证强行注入伪造 Token。
3. **测试数据准备必须通过公开 API 或 UI 完成**：若后续需要数据准备/清理，统一通过受控的公开业务接口或独立测试租户（如 `test1` / `test2`）执行，且用例结束后自清理。

---

## 2. 技术栈与工具选型

| 维度 | 选型 | 说明 |
| --- | --- | --- |
| 测试框架 | `@playwright/test` + TypeScript | 原生自动等待、隔离 Context、Trace/Video/Screenshot 证据完备 |
| 测试报告 | `allure-playwright` + Playwright HTML Report | 日常调试看 Playwright Trace/HTML；团队/CI 趋势与用例分类看 Allure |
| 配置管理 | `dotenv` (`.env.local` > `.env` > 环境变量) | 租户域名、租户编码、账号彻底与代码解耦 |
| 运行时 | Node.js 24+ / npm 11+ | 与 `portal` 及各子前端仓库基线保持一致 |

---

## 3. 环境路由与目录结构（拆仓兼容设计）

### 3.1 `ziwei-test` 租户域名 + 路径前缀路由

测试环境采用 **租户域名 + 应用路径前缀** 访问模式：

`https://<tenant>.stellar.k8s.internal.egon.top/<app>/`

- 默认控制面租户：`https://control.stellar.k8s.internal.egon.top/portal/`
- 业务测试租户：`test1`、`test2`（仅需修改 `E2E_TENANT_CODE` 与 `E2E_TENANT_ORIGIN`，所有 11 个应用路径自动派生，同时支持 `E2E_<APP>_URL` 单项覆盖）。

### 3.2 目录结构

```text
ui-e2e-tests/
├── docs/
│   └── UI-AUTOMATION-SPEC.md          # 本规范
├── src/
│   └── core/                          # 【未来抽离为 @stellar-enclosure/e2e-core】
│       ├── config/env.ts              # 租户域名、应用路径派生与凭据加载
│       ├── fixtures/base.ts           # 公共 Fixture（日志/5xx/诊断附件）
│       └── reporting/allure.ts        # Allure 统一标签与步骤封装
├── apps/                              # 【未来按 biz/app 拆分为独立仓库】
│   ├── portal/
│   │   ├── pages/                     # PortalLoginPage、PortalHeaderPage 等 POM
│   │   ├── flows/                     # PortalAuthFlow 等可复用业务流
│   │   └── specs/                     # auth.login.spec.ts、auth.logout.spec.ts 等
│   ├── tianquan/
│   ├── tianshu/
│   ├── yuheng/
│   ├── yaoguang/
│   ├── tianji/
│   ├── tianxuan/
│   ├── chuanshe/
│   ├── zongren/
│   ├── bodu/
│   └── liesi/
├── playwright.config.ts
├── tsconfig.json
├── .env.example
└── package.json
```

### 拆仓兼容性红线

1. **禁止横向耦合**：业务应用之间不得直接相互 import 内部页面对象；跨应用共用的认证或工作台操作统一收敛到 `src/core` 或 `apps/portal/flows`。
2. **禁止硬编码环境域名与租户**：所有 URL、租户、账号统一从 `e2eEnv` Fixture 读取。
3. **独立 Playwright Project**：每个 `apps/<app>` 在 `playwright.config.ts` 中对应独立 `project`，支持 `npx playwright test --project=portal` 单独执行。

---

## 4. 定位器与微前端（Wujie）编写规范

### 4.1 定位器优先级（黑盒友好、抗重构）

按以下顺序优先选择，并同时兼容中英文文案（`zh-CN` / `en-US`）：

1. **语义角色**：`page.getByRole('button', { name: /用户菜单|User menu/ })`、`getByRole('menuitem', { name: /退出登录|Sign Out/ })`、`getByRole('region', { name: /星垣工作台登录|Sign in to Stellar Enclosure/ })`
2. **表单标签 / 占位符**：`page.getByLabel(...)`、`page.getByPlaceholder(...)`、`page.getByRole('checkbox', { name: /记住账号|Remember username/ })`
3. **语义属性**：`input[name="username"]`、`input[name="password"]`、`button[type="submit"]`、`[role="alert"]`
4. **稳定测试钩子**：`page.getByTestId('portal-app-sider')`、`page.getByTestId('portal-home-rail')`
5. **严禁使用**：脆弱的 Ant Design 动态 class（如 `.ant-btn-css-var-xxx`）、深层 XPath、nth-child 索引链。

### 4.2 Wujie 微前端定位原则

- Portal 壳元素（顶栏、Tab 栏、应用目录抽屉、左侧菜单、消息铃铛）直接在宿主 `page` 上定位。
- 子应用挂载容器带有 `data-workbench-mounted-app="<appKey>"`：
  - Playwright 默认穿透开放 Shadow Root；
  - 若子应用位于 iframe，必须通过 `page.frameLocator(...)` 显式封装在子应用 Page Object 内，禁止在 spec 中散落 frame 查找逻辑。

---

## 5. 认证、凭据与 TLS 安全规范

1. **零明文提交**：真实测试账号、密码、Token 严禁写入代码或 `.env.example`，只能放在本地 `.env.local`（已 gitignore）或 CI Protected Secrets 中。
2. **独立测试账号**：
   - 使用专用于 E2E 的测试账号，避免污染个人账号；
   - 错误凭据用例（负向测试）必须使用不存在的用户名（`E2E_INVALID_USERNAME`），避免触发真实测试账号的登录失败锁定或风控限流。
3. **会话隔离策略**：
   - **认证类用例（`@auth`）**：必须使用全新空白的 `BrowserContext`（不复用 `storageState`），完整验证真实登录、刷新续期、记住账号与退出流程。
   - **业务功能用例（非 `@auth`）**：后续可通过独立 `auth.setup.ts` 项目执行一次 UI 登录并产出 `.auth/<tenant>-<role>.json` 的 `storageState` 供业务用例复用，大幅缩短执行时间。
4. **内网 CA 与 TLS**：
   - `ziwei-test` 使用内部 CA（`*.stellar.k8s.internal.egon.top`），**优先**通过 `NODE_EXTRA_CA_CERTS=/path/to/ca.crt` 或系统信任链校验 TLS；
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
| `@auth` | 登录、表单校验、记住账号、退出、多租户认证 | 认证或门户变更必跑 |
| `@p0` / `@p1` / `@p2` | 业务优先级 | P0 阻断发布，P1 每日回归 |
| `@negative` | 负向/异常/安全边界用例 | 回归套件 |
| `@app:<name>` | 所属应用（如 `@app:portal`、`@app:tianquan`） | 按应用筛选 |

---

## 7. 稳定性与反 Flaky 铁律

1. **禁止 `page.waitForTimeout(...)`**：一律使用 Playwright Web-First 断言（`await expect(locator).toBeVisible()`、`await expect(submitButton).toBeEnabled()`）或显式等待网络响应（`page.waitForResponse(...)`）。
2. **等待租户解析完成**：`PortalLoginPage` 会先调用 `/tianquan/api/v1/tianquan/auth/resolve-tenant` 解析当前域名对应的租户，解析完成前输入框与提交按钮处于 `disabled` 状态；必须通过 `loginPage.expectReady()` 等待按钮 `toBeEnabled()` 后再操作。
3. **用例完全独立、可乱序、可并发**：禁止 Case B 依赖 Case A 留下的登录态或业务数据。
4. **失败必留证**：`playwright.config.ts` 已开启失败自动保留 `screenshot`、`video`、`trace` 以及 `browser-diagnostics.txt`（包含 URL、Console Error、Page Error、HTTP 5xx）。

---

## 8. Allure 报告规范

每条用例必须调用 `applyAllureMeta(...)` 标注 `epic`、`feature`、`story`、`severity` 与 `tags`，关键业务步骤用 `step(...)` 包裹。

本地生成并查看报告：

```bash
npm run report:allure:generate
npm run report:allure:open
```

---

## 9. 登录与退出黑盒测试矩阵（当前基线）

针对 Stellar Enclosure 当前的 **Portal 内置天权统一登录（`/tianquan/api/v1/tianquan/auth/*`：域名自动解析租户 → 账号密码登录 → HttpOnly Refresh Cookie 刷新续期 → 统一退出）** 链路，当前已覆盖以下 7 个黑盒场景：

| 编号 | 场景 | 优先级 | 核心黑盒断言 |
| --- | --- | --- | --- |
| AUTH-01 | Portal 正常登录与刷新持久化 | `@smoke @p0` | 打开 `/portal/` 自动解析租户并启用表单 -> 提交有效凭据 -> 进入工作台顶栏（可见应用目录与用户菜单） -> `page.reload()` 后自动通过刷新续期保持登录态 |
| AUTH-02 | 空表单前端校验 | `@p1 @negative` | 清空账号和密码点击提交 -> 展示 `#username-error` 与 `#password-error` 行内告警且不发起无效跳转 |
| AUTH-03 | 错误凭据登录失败 | `@p1 @negative` | 提交不存在账号/密码 -> 展示 `.login-alert[role="alert"]` 错误提示 -> 停留在登录页，不出现工作台用户菜单 |
| AUTH-04 | “记住账号”偏好与密码安全 | `@p1` | 勾选“记住账号”登录后退出 -> 返回登录页时账号输入框已自动回填，密码输入框必须为空 |
| AUTH-05 | 登录页中英文切换与帮助弹窗 | `@p1` | 切换 `en-US` / `zh-CN` 校验标题变化 -> 打开并关闭“登录帮助”与“忘记密码？”弹窗 |
| AUTH-06 | 深链未登录拦截与登录后原路留存 | `@p1` | 未登录直接访问 `/portal/agent` -> 原地渲染登录页（URL 保持 `/portal/agent`） -> 登录后直接进入 `/portal/agent` 而不丢失上下文 |
| AUTH-07 | 统一退出登录与刷新不恢复 | `@smoke @p0` | 登录后点击用户菜单“退出登录” -> 返回登录页且用户菜单消失 -> `page.reload()` 后仍停留在登录页（会话彻底失效） |
