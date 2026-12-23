# Stellar Enclosure UI E2E Tests

基于 **Playwright + TypeScript + Allure** 的黑盒 UI 自动化测试仓库，适配 Stellar Enclosure 紫微体系（`ziwei-test`）的 **租户域名 + 路径前缀** 架构与 **天权统一认证（Portal 内置登录页）**。

目录结构按 `src/core`（公共底座）+ `apps/<app>`（应用隔离）设计，便于后续按 biz/app 拆分独立仓库。详细规范请阅读：[docs/UI-AUTOMATION-SPEC.md](docs/UI-AUTOMATION-SPEC.md)。

## 快速开始

### 1. 安装依赖与浏览器

```bash
npm ci
npx playwright install chromium
```

### 2. 配置本地环境变量

```bash
cp .env.example .env.local
```

编辑 `.env.local`，按需调整 `E2E_TENANT_CODE` / `E2E_TENANT_ORIGIN`（默认 `control` 租户 `https://control.stellar.k8s.internal.egon.top`），并填入专用测试账号（`E2E_USERNAME` / `E2E_PASSWORD`）。若目标环境使用内部 CA，建议配置 `NODE_EXTRA_CA_CERTS`。

### 3. 运行测试

```bash
# 类型检查
npm run typecheck

# 列出所有用例
npx playwright test --list

# 运行所有认证用例（AUTH-01 ~ AUTH-07）
npm run test:auth

# 运行冒烟用例
npm run test:smoke

# 有头模式 / UI 交互模式调试
npm run test:headed
npm run test:ui
```

### 4. 查看报告

```bash
# Playwright 原生 HTML 报告（含 Trace）
npm run report:playwright

# Allure 报告（需本机具备 Java 环境以运行 allure-commandline）
npm run report:allure:generate
npm run report:allure:open
```
