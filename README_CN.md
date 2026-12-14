<div align="center">
  <a id="top"></a>
  <p><a href="README.md">English</a> · <strong>简体中文</strong></p>
  <a href="https://ai.quantdinger.com">
    <img src="docs/desktop.svg" alt="QuantDinger 桌面端" width="100%">
  </a>
  <p><strong>QuantDinger 桌面端</strong> · Open Byte Inc.</p>
  <p>在浏览器里研究行情、编写 Python 策略、复盘回测结果。</p>
  <p><strong><a href="https://ai.quantdinger.com">体验桌面端</a> &nbsp;·&nbsp; <a href="#deploy">部署</a> &nbsp;·&nbsp; <a href="#develop">本地开发</a> &nbsp;·&nbsp; <a href="#build-client">构建</a> &nbsp;·&nbsp; <a href="#help">常见问题</a></strong></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Vue/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Vue?style=flat-square&amp;color=2563eb" alt="最新版本"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square" alt="Apache 2.0"></a>
    <img src="https://img.shields.io/badge/Vue-2.7-148468?style=flat-square" alt="Vue 2.7">
    <img src="https://img.shields.io/badge/Vite-6-6854ce?style=flat-square" alt="Vite 6">
    <img src="https://img.shields.io/badge/UI-Ant_Design_Vue-1970c9?style=flat-square" alt="Ant Design Vue">
  </p>
  <p><a href="https://github.com/OpenByteInc/QuantDinger">主仓库</a> &nbsp;·&nbsp; <a href="https://github.com/OpenByteInc/QuantDinger-Mobile">移动端</a> &nbsp;·&nbsp; <a href="https://github.com/OpenByteInc/QuantDinger/tree/main/docs">文档中心</a></p>
</div>

## 仓库范围

这里是 [QuantDinger](https://github.com/OpenByteInc/QuantDinger) 的 Vue 桌面客户端。使用本地模拟数据即可预览界面，投研、策略运行、交易和计费需要连接配套后端。

| 目标 | 从这里开始 |
| --- | --- |
| 运行完整平台 | [部署完整系统](#deploy)，通过 8888 端口打开桌面端。 |
| 修改前端界面 | [启动本地开发服务](#develop)，通过 8000 端口预览并连接后端 API。 |
| 验证改动 | [构建并预览](#build-client)，再执行[质量检查](#verify)。 |

## 当前产品能力

| 工作区 | 主要用途 |
| --- | --- |
| 资产总览 | 跟踪账户余额和资金流水，手动录入或通过截图导入持仓。 |
| AI 投研 | 对比市场行情，跟踪自选标的，生成并分享研究报告。 |
| 策略与指标 | 编写 Python 代码，校验改动，恢复历史版本。 |
| 回测 | 复盘交易记录，对比因子分组，验证策略参数。 |
| 运行 | 查看模拟、仅信号和实盘策略的成交记录与账户状态。 |
| 平台管理 | 管理用户、积分明细、访问令牌和系统设置。 |

<details>
<summary><strong>展开各工作区的完整功能</strong></summary>

### 研究与市场上下文

- AI 资产研究、市场上下文、自选列表、定时分析、专业报告与报告分享页
- 使用 ECharts 和 KLineCharts 展示行情、情绪、技术面与基本面数据
- 可复用的股票和加密货币标的池
- 多语言、亮色/暗色主题和桌面端响应式布局

### 策略与指标开发

- 基于 Strategy API V2 契约的 CTA 与组合策略工作台
- 指标编辑器、指标市场、因子库、模板、参数表单和代码校验
- 带源码级会话记忆的 AI 策略协作
- 对局部需求生成精确代码修改，校验通过后自动应用，并高亮发生变化的代码行
- 明确区分问答、有效代码候选和生成/校验错误
- 源码版本、恢复、发布前检查和一键转入回测

### 回测与研究

- CTA 与组合回测，包含历史记录、净值、回撤、交易记录和图表复盘
- 时点化因子研究，包含 IC、分层组合、因子相关性、换手和费用分析
- 策略进化：异步任务、自定义参数区间、按 K 线数量滚动验证、盲测、稳健性评分、蒙特卡洛分析和按策略隔离的研究历史
- 离开页面后，策略进化任务继续在后端运行

### 交易运行

- 统一管理模拟、仅信号和实盘策略
- 仅通知模式虚拟账户：模拟委托、成交、持仓、手续费、盈亏和净值，不向券商或交易所提交订单
- 实盘持仓、订单、成交记录、策略日志、AI 决策记录、网格挂单和复盘报告
- 面向受支持加密货币与美股账户的闪电交易，并在图表联动价格、持仓成本线和开仓标记
- 券商账户、凭证、环境和账户健康状态管理
- 带状态反馈的暂停、停止和平仓控制

### 平台管理

- 登录、个人资料安全、计费、积分、通知和用户管理
- Agent Token 与 AI 技能管理
- 数据提供商、研究源、品牌和运行配置等系统设置

</details>

## 架构概览

```text
浏览器
  └── Vue 2.7 单页应用
        ├── /api/* ── Vite 代理（开发环境）── QuantDinger 后端
        ├── /api/* ── Nginx 代理（容器环境）── QuantDinger 后端
        ├── CodeMirror 策略与指标编辑器
        ├── ECharts 与 KLineCharts 图表
        └── Pyodide Worker，执行受支持的浏览器端 Python 任务
```

应用使用 Hash 模式的 Vue Router。生产容器通过 Nginx 提供静态文件，并把 `/api/` 转发到 `BACKEND_URL`，使浏览器接口请求保持同源。

<a id="deploy"></a>

## 生产部署

大多数用户应从主仓库部署完整系统。使用已发布镜像时，服务器不需要安装 Node.js，也不需要检出本前端仓库。

### 安装完整系统

Linux 或 macOS：

```bash
curl -fsSL https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/install.sh | bash
```

Windows PowerShell：

```powershell
irm https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/install.ps1 | iex
```

桌面端默认地址：

```text
http://localhost:8888
```

可以在主仓库的环境配置中通过 `FRONTEND_PORT` 修改端口。

### 使用已发布的 Compose 文件

```bash
curl -O https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/docker-compose.ghcr.yml
curl -o backend.env https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/backend_api_python/env.example
# 对外开放前，请检查并修改 backend.env。
docker compose -f docker-compose.ghcr.yml pull
docker compose -f docker-compose.ghcr.yml up -d
```

前端镜像：

```text
ghcr.io/openbyteinc/quantdinger-frontend
```

正式发布会生成完整语义化版本标签、主次版本别名以及 `latest`。使用 `IMAGE_TAG` 固定整套系统版本；只需要单独指定前端版本时，使用 `FRONTEND_TAG`。

### 单独运行前端容器

只应在已经有兼容后端时使用：

```bash
docker run -d --name quantdinger-frontend \
  -p 8888:80 \
  -e BACKEND_URL=http://host.docker.internal:5000 \
  ghcr.io/openbyteinc/quantdinger-frontend:latest
```

容器启动时读取 `BACKEND_URL`，并用它配置 Nginx 的 `/api/` 代理。完整 Compose 中通常保持为 `http://backend:5000`。

### 镜像什么时候发布

向本仓库 `main` 分支推送提交只会更新源码，**不会自动发布新的 GHCR 镜像**。以下情况才会运行多架构镜像发布流程：

- 推送符合 `v*` 的正式版本标签；或
- 在 GitHub Actions 中手动运行 **Publish frontend image to GHCR**。

正式版本标签会发布语义化版本别名和 `latest`；手动运行只发布短 SHA 标签。如果云端在源码推送后仍显示旧页面，应先确认云平台是直接从 Git 构建，还是一直拉取旧的 Docker 标签。

<p align="right"><a href="#top">↑ 返回顶部</a></p>

<a id="develop"></a>

## 本地开发

### 环境要求

| 工具 | 要求 |
|------|------|
| Node.js | Node 18 或更高版本，推荐 Node 22 LTS |
| pnpm | 通过 Corepack 使用 pnpm 10.x；准确版本已固定在 `package.json` |
| 后端 | 默认通过 `http://127.0.0.1:5000` 访问 QuantDinger API，也可以修改代理目标 |

请使用 `pnpm` 和仓库中的 `pnpm-lock.yaml`。`package-lock.json` 已被有意忽略。

### 安装并启动

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Vue.git
cd QuantDinger-Vue
corepack enable
pnpm install --frozen-lockfile
pnpm run dev
```

浏览器打开 <http://localhost:8000>。启动前请先运行后端，可以使用主仓库 Docker Compose，也可以直接运行本地 Python 服务。

`pnpm run serve` 与上述 Vite 开发服务器命令等价。

### 开发环境 API 代理

浏览器发出的 `/api/*` 请求由 `vite.config.js` 转发。默认目标：

```text
http://127.0.0.1:5000
```

使用其他后端时可以覆盖：

Linux 或 macOS：

```bash
VITE_DEV_PROXY_TARGET=http://127.0.0.1:5000 pnpm run dev
```

Windows PowerShell：

```powershell
$env:VITE_DEV_PROXY_TARGET = 'http://127.0.0.1:5000'
pnpm run dev
```

开发者工具中出现 `http://localhost:8000/api/...` 属于正常现象。浏览器先请求 Vite，再由 Vite 转发到真正的后端。

### 环境变量

| 变量 | 用途 | 常见开发值 |
|------|------|------------|
| `VITE_DEV_PROXY_TARGET` | Vite 的 `/api` 与 WebSocket 代理目标 | `http://127.0.0.1:5000` |
| `VITE_ENABLE_MOCK` | 是否启用 `src/mock/services` | `false` |
| `VITE_API_BASE_URL` | 浏览器 API 基础路径 | `/api` |
| `VITE_PYTHON_API_BASE_URL` | 部分兼容模块可使用的 Python API 地址 | `http://127.0.0.1:5000` |
| `VITE_PYODIDE_CDN_BASE` | 自定义 Pyodide CDN 地址 | 留空使用默认值 |
| `VITE_PYODIDE_LOCAL_BASE` | 自托管 Pyodide 资源地址 | 留空 |
| `VITE_PYODIDE_PREFER_CDN` | 同时存在两种资源时优先使用 CDN | 留空或 `true` |
| `VITE_APP_VERSION` | 写入构建产物的明确版本号 | 通常自动推导 |

不要把交易所凭证、服务商密钥或私有 API Key 写入 Vite 环境变量。所有以 `VITE_` 开头的值都会编译进浏览器资源。

<a id="build-client"></a>

## 构建与预览

```bash
pnpm run build
pnpm run preview
```

`pnpm run build` 把生产资源写入 `dist/`。`pnpm run preview` 在 <http://localhost:8001> 提供预览，并对 `/api` 使用相同的开发代理目标。

生产和预览构建都会将 Pyodide 0.25.0、NumPy、pandas 及其依赖打入 `dist/assets/pyodide/v0.25.0/full/`。部署时请发布完整的 `dist/`，并确保服务器将 `.mjs` 和 `.wasm` 分别作为 `application/javascript` 和 `application/wasm` 返回。浏览器优先从本站加载，初始化失败时再尝试 CDN。

首次构建从 jsDelivr 下载文件并核对 SHA-256，后续构建会复用校验通过的缓存。离线构建时，先安装项目依赖，将资源包解压到 `.cache/`，确认存在 `.cache/assets/pyodide/v0.25.0/full/pyodide.mjs`，再运行 `pnpm build`。Docker 可用 `Dockerfile.prebuilt` 打包这份产物。如果文件缺失或损坏且无法重新下载，构建会停止。

从源码构建完整本地镜像：

```bash
docker build -t quantdinger-frontend:local .
docker run --rm -p 8888:80 \
  -e BACKEND_URL=http://host.docker.internal:5000 \
  quantdinger-frontend:local
```

如果已经生成 `dist/`，并希望跳过 Node Builder 镜像：

```bash
pnpm run build
docker build -f Dockerfile.prebuilt -t quantdinger-frontend:local .
```

<a id="verify"></a>

## 质量检查

提交改动前，请运行与改动范围相符的检查：

```bash
pnpm run lint:nofix
pnpm run test:unit
pnpm run build
pnpm run i18n:audit
```

其他命令：

| 命令 | 用途 |
|------|------|
| `pnpm run build:preview` | 使用 `.env.preview` 和 Mock 模式构建 |
| `pnpm run encoding:audit` | 检查错误编码和乱码 |
| `pnpm run i18n:extract` | 重新生成 Copilot 调用点多语言覆盖 |
| `pnpm run i18n:generate` | 重新生成核心语言文件 |
| `pnpm run lint` | 运行 ESLint 并自动修改文件 |
| `pnpm run lint:css` | 运行 Stylelint 并自动修改文件 |

`lint` 和 `lint:css` 会修改文件。进行大范围格式化前，应使用不自动修复的检查方式，或者在提交前认真检查差异。

## 目录结构

```text
QuantDinger-Vue/
├── .github/workflows/       # 正式版本和 GHCR 镜像发布流程
├── deploy/                  # Nginx 与 Caddy 部署配置
├── public/                  # 静态资源、地图、robots.txt 和 HTML 外壳
├── scripts/                 # 多语言生成、翻译和编码检查脚本
├── src/
│   ├── api/                 # 后端接口请求模块
│   ├── assets/              # 图片、图标和共享资源
│   ├── components/          # 通用 UI 组件
│   ├── config/              # 路由和应用配置
│   ├── constants/           # 服务商和交易所展示元数据
│   ├── core/                # 应用启动与权限控制
│   ├── layouts/             # 桌面端页面布局
│   ├── locales/             # 语言包和人工审核的覆盖项
│   ├── mock/                # 可选的 Vite 开发环境 Mock
│   ├── router/              # Vue Router 初始化
│   ├── services/pyodide/    # 浏览器 Python Worker 集成
│   ├── shims/               # Vite 使用的兼容层
│   ├── store/               # Vuex 模块与共享状态
│   ├── styles/              # 主题和工作区样式
│   ├── utils/               # 格式化、运行时、市场和编辑器工具
│   └── views/               # 研究、开发、回测、交易和管理页面
├── tests/unit/              # Node Test Runner 回归测试
├── Dockerfile               # 多阶段源码构建与 Nginx 运行镜像
├── Dockerfile.prebuilt      # 使用现有 dist 构建 Nginx 镜像
├── vite.config.js           # Vite 构建、代理、版本和分包配置
├── package.json
├── pnpm-lock.yaml
└── LICENSE
```

## 技术栈

| 层级 | 技术 |
|------|------|
| 框架 | Vue 2.7、Vue Router 3、Vuex 3 |
| UI | Ant Design Vue 与 Ant Design Pro Layout |
| 图表 | ECharts 6、KLineCharts 9 |
| 编辑器 | CodeMirror 5 |
| 浏览器 Python | Pyodide、Comlink |
| 请求 | Axios，以及基于 HTTP 与 WebSocket 的工作流 |
| 多语言 | vue-i18n，内置 11 种语言 |
| 构建 | Vite 6、pnpm 10 |
| 样式 | Less、Vue Scoped CSS |
| 测试 | Node.js 内置 Test Runner |

<p align="right"><a href="#top">↑ 返回顶部</a></p>

<a id="help"></a>

## 常见问题

| 现象 | 排查方向 |
|------|----------|
| 云端仍显示旧前端 | 确认云平台是从 Git 构建还是拉取 GHCR。只推送 `main` 不会发布新的 `latest`；需要发布正式/手动镜像并更新部署标签，然后核对镜像摘要并清理浏览器缓存。 |
| 本地登录或接口请求失败 | 确认后端监听 `http://127.0.0.1:5000`，或者设置 `VITE_DEV_PROXY_TARGET`。 |
| 前端容器能启动但接口不通 | 从容器网络内检查 `BACKEND_URL`。前端容器中的 `localhost` 并不代表后端容器。 |
| 长回测或 AI 生成被超时中断 | 本镜像 Nginx 允许十分钟，但上层负载均衡器或云代理可能配置了更短的超时。 |
| 策略 AI 复盘超过普通请求的 30 秒超时 | 生成复盘使用 `AI_GENERATE_TIMEOUT`（三分钟）。API 调用方可通过 `getStrategyReviewReport(id, { ...data, timeout: 毫秒数 })` 调整等待时间；此传输选项不会发送到后端。请按模型预期耗时对齐代理和后端超时。生成请求不会自动重试，历史查询仍使用普通超时。 |
| Docker 无法从 `registry-1.docker.io` 拉取 | 配置 Docker daemon/Desktop 代理，并参考主仓库安装故障排查文档。 |
| 浏览器直接打开容器 manifest 显示 `UNAUTHORIZED` | 这通常说明仓库可达。`docker pull` 会执行浏览器普通请求没有的 Token 交换。 |
| pnpm 要求重建 `node_modules` | 确认 Corepack 使用的 pnpm 版本与 `packageManager` 一致，然后执行 `pnpm install --frozen-lockfile`。 |

## 相关仓库

| 仓库 | 作用 |
|------|------|
| [QuantDinger](https://github.com/OpenByteInc/QuantDinger) | 后端、Worker、Docker Compose、数据库与运维文档 |
| **QuantDinger-Vue** | 本仓库：桌面 Web 前端 |
| [QuantDinger-Mobile](https://github.com/OpenByteInc/QuantDinger-Mobile) | 手机端与 H5 前端 |

## 许可协议

本项目采用 [Apache License 2.0](./LICENSE)，可免费商用，允许自行部署、修改和再分发。请遵守协议中的声明保留等要求，并尊重[商标政策](https://github.com/OpenByteInc/QuantDinger/blob/main/TRADEMARKS.md)和第三方许可。

[免费部署登记](https://quantdinger.com/index-zh-CN.html#license)完全自愿。[官方专业服务](https://quantdinger.com/index-zh-CN.html#services)与云端用量另行计费。

## 法律声明与合规

对外提供服务时，请使用自有品牌。可如实注明软件来源。未经书面许可，不得冒用 QuantDinger 名称、商标、Logo 或品牌形象，或暗示由官方运营、授权、合作或背书。自愿提交的部署资料仅作内部记录，登记不授予商标使用权，也不代表监管许可。

QuantDinger 仅用于**合法研究、教育和合规交易**。不得用于欺诈、市场操纵、规避制裁、洗钱或
其他违法活动。运营者有责任遵守其部署或使用本软件的每个司法辖区所适用的法律、许可要求、
税务规则、券商或交易所条款以及数据法规。

**本项目不提供法律、税务、投资、金融或监管建议。** 交易（包括自动交易和杠杆交易）可能导致
部分或全部本金损失。历史数据、回测、模拟结果、AI 输出、指标和策略示例均不能保证未来表现。
启用实盘执行前，用户必须独立审查策略、权限、订单限制和风险控制。

本软件依据适用许可证条款提供，运营者自行承担使用风险。在法律允许的范围内，项目维护者和
贡献者不对因使用或误用本软件导致的交易损失、数据丢失、服务中断、第三方故障、安全事件或
监管后果承担责任。

## 联系方式

- 官网：[quantdinger.com](https://quantdinger.com)
- Telegram：[t.me/worldinbroker](https://t.me/worldinbroker)
- 邮箱：[support@quantdinger.com](mailto:support@quantdinger.com)

<p align="right"><a href="#top">↑ 返回顶部</a></p>
