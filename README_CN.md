<div align="center">
  <a id="top"></a>
  <p><a href="README.md">English</a> · <strong>简体中文</strong></p>
  <a href="https://ai.quantdinger.com">
    <img src="docs/desktop.png" alt="QuantDinger 桌面端" width="100%">
  </a>
  <p><strong>在浏览器里研究行情、编写 Python 策略、回测并复盘交易。</strong></p>
  <p><a href="https://ai.quantdinger.com">打开桌面端</a> &nbsp;·&nbsp; <a href="#deploy">自托管部署</a> &nbsp;·&nbsp; <a href="#develop">本地开发</a> &nbsp;·&nbsp; <a href="#build-client">构建与预览</a> &nbsp;·&nbsp; <a href="#help">常见问题</a></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Vue/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Vue?style=flat-square&amp;color=303236" alt="最新版本"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-303236?style=flat-square" alt="Apache 2.0"></a>
  </p>
</div>

<p align="center">
  <a href="docs/indicator-zh.png"><img src="docs/indicator-zh.png" width="100%" alt="QuantDinger 银灰主题下的 Python 指标编辑器、BTC/USDT 日线和三条指数移动平均线"></a>
  <br>
  <em>指标工作区 · BTC/USDT 日线与三条指数移动平均线。使用模拟行情，点击可查看大图。</em>
</p>

**QuantDinger 桌面端** 是 Open Byte Inc. 开发的 [QuantDinger](https://github.com/OpenByteInc/QuantDinger) 网页客户端。你可以先在图表上观察交易信号，再把想法写成策略，通过回测逐笔核对成交。离开电脑后，登录同一套服务的[移动端](https://github.com/OpenByteInc/QuantDinger-Mobile)即可继续跟踪策略。

<details>
<summary><strong>试试截图里的 Python 指标</strong></summary>

打开 **指标**，点击 **+** 新建指标，粘贴下方代码并保存。选择标的和日线周期，在图表中选中 **EMA Ribbon**。编辑器会将当前 K 线数据传入 `df`，由浏览器里的 Pyodide 计算三条指数移动平均线。

```python
# Moving average ribbon
my_indicator_name = "EMA Ribbon"

close = df["close"]
fast = close.ewm(span=12).mean()
slow = close.ewm(span=32).mean()
trend = close.ewm(span=64).mean()


def line(label, series, color):
    return {
        "name": label,
        "type": "line",
        "data": series.tolist(),
        "color": color,
        "overlay": True,
    }


output = {
    "name": my_indicator_name,
    "plots": [
        line("EMA 12", fast, "#118B87"),
        line("EMA 32", slow, "#4262D4"),
        line("EMA 64", trend, "#D48B39"),
    ],
    "signals": [],
}
```

青色、蓝色和橙色曲线的周期分别为 12、32 和 64 根 K 线。将 `span=12` 改为 `span=6` 再保存，观察青色曲线如何更快地跟随价格变化。这个示例只绘图，不会下单。

</details>

## 桌面工作区

| 入口 | 常用操作 |
| --- | --- |
| **资产总览** | 对比各账户的余额和持仓，登记资金变动，或用截图导入持仓。 |
| **AI 投研** | 输入 `@` 引用标的、策略或回测记录，在会话中比较回测结果、附上文档或生成研究报告。 |
| **指标** | 对照行情图编写 Python 指标，在多个图窗中比较指标，切换 Dinger 等 12 种图表样式。 |
| **策略** | 从 CTA 或组合策略模板开始，核对 AI 辅助修改、校验代码，必要时恢复历史版本。 |
| **回测** | 查看净值、回撤和逐笔交易，比较因子表现，检验参数在样本外的稳定性。 |
| **运行** | 跟踪信号、持仓、委托、费用和日志。用 AI 复盘某个时段的表现，或追问某笔交易。 |
| **账户连接** | 启动策略前核对券商或交易所、账户环境和连接状态。 |

新工作区默认采用**浅色模式和银灰主题色**，已有偏好会保留。界面支持 11 种语言。

<details>
<summary><strong>如何选择回测和研究方式</strong></summary>

- **策略回测**支持已保存的 CTA 和组合策略。比较不同版本时，保持时间区间、初始资金和费率一致，再对照净值曲线和成交明细。
- **因子研究**按各历史时点的标的池评估因子，比较信息系数（IC）、分组收益、换手率和交易成本。
- **策略进化**在指定范围内搜索参数，通过滚动样本外验证和独立留出期检验稳健性。任务在后端运行，离开页面后仍可从策略历史记录中查看结果。

</details>

<details>
<summary><strong>运行模式与权限</strong></summary>

仅信号模式可以记录模拟成交、持仓和费用，不会向券商提交订单。启动实盘前请核对账户、订单限额和风控设置。闪电交易仅适用于支持的市场和已连接的账户。

可用的数据源、交易市场以及是否开放策略和指标市场由后端配置决定。管理员可管理用户、积分、智能体令牌、AI 技能和系统设置。登录、行情数据、AI 请求和策略执行都需要兼容的后端。

</details>

<p align="center">
  <strong>交易所邀请注册 · 最高 20% 手续费返佣</strong><br>
  <a href="https://www.bsmkweb.net/register?ref=DINGER001">Binance</a> ·
  <a href="https://www.gatesites.cc/share/VFFMBGONAA">Gate.io</a> ·
  <a href="https://partner.bitget.expert/bg/M3MWW6">Bitget</a> ·
  <a href="https://partner.bybit.com/b/DINGER">Bybit</a> ·
  <a href="https://www.mitxcqvwnhj.com/join/QUANTDINGER">OKX</a> ·
  <a href="https://www.htx.com/invite/zh-cn/1f?invite_code=dinger">HTX</a><br>
  <sub>返佣比例和参与资格以各交易所规则为准。QuantDinger 可能获得推荐佣金。</sub>
</p>

<a id="deploy"></a>

## 自托管部署

**首次安装**时，请按[主仓库部署指南](https://github.com/OpenByteInc/QuantDinger)安装后端、任务服务、数据库和网页客户端。发布镜像已包含构建好的前端。在宿主机上访问 `http://localhost:8888` 打开桌面端，访问 `http://localhost:8889` 打开移动端。如需更改桌面端口，可在主仓库的部署配置中设置 `FRONTEND_PORT`。

**已有后端**时，可以把桌面端容器接入现有的 Docker 网络。请将示例中的 `quantdinger` 替换为实际网络名。示例假设网络内能通过 `backend:5000` 访问 API，并通过 `chart-stream:5010` 访问实时行情服务。

```bash
docker run -d --name quantdinger-frontend \
  --network quantdinger -p 8888:80 \
  -e BACKEND_URL=http://backend:5000 \
  ghcr.io/openbyteinc/quantdinger-frontend:latest
```

访问 `http://localhost:8888/health`，返回 `OK` 表示 Nginx 已启动。再登录账户验证 API，打开支持实时推送的标的检查行情连接。

<details>
<summary><strong>选择版本或通过 Compose 部署</strong></summary>

主仓库提供 [Compose 文件](https://github.com/OpenByteInc/QuantDinger/blob/main/docker-compose.ghcr.yml)和[后端环境变量模板](https://github.com/OpenByteInc/QuantDinger/blob/main/backend_api_python/env.example)。将模板另存为 `backend.env`，与 Compose 文件放在同一目录，启动前先检查配置。

```bash
docker compose -f docker-compose.ghcr.yml pull
docker compose -f docker-compose.ghcr.yml up -d
```

在主仓库的 `.env` 中使用 `IMAGE_TAG` 固定整套服务版本，或用 `FRONTEND_TAG` 单独指定桌面端版本。推送版本标签（`v*`）后，[发布工作流](.github/workflows/release-frontend.yml)会发布多架构镜像、版本别名、`latest` 和静态资源包。在分支上手动触发工作流会生成以短提交哈希标记的镜像。仅推送到 `main` 时，已发布的镜像保持不变。

</details>

<a id="develop"></a>

## 本地开发

推荐使用 Node.js 22，pnpm 版本以 [package.json](package.json) 为准。如果本机没有 Corepack，请先安装。安装依赖时请保留仓库中的[锁文件](pnpm-lock.yaml)和[依赖补丁](patches/)。

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Vue.git
cd QuantDinger-Vue
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

在浏览器中打开 `http://localhost:8000`。如需启用[模拟接口](src/mock/services/)，可用 `pnpm dev --mode preview` 启动 Vite。模拟数据只覆盖部分接口，其他请求仍会发往配置的代理目标。

<a id="api-config"></a>

### API 和实时行情

[Vite](vite.config.js) 在开发和本地预览时使用相同的代理规则。[容器中的 Nginx](deploy/nginx-docker.conf.template) 会把行情 WebSocket 和普通 API 请求分别转发到不同服务。

| 请求 | Vite 代理目标 | Docker 代理目标 |
| --- | --- | --- |
| `/api/indicator/chart-stream`（WebSocket） | `http://127.0.0.1:8888` | `http://chart-stream:5010` |
| 其余 `/api/` 请求 | `http://127.0.0.1:5000` | `BACKEND_URL`，默认 `http://backend:5000` |

如需调整开发环境的代理地址，把下面的默认配置复制到 `.env.development.local`，修改后重启 Vite。如果已在 8888 端口运行整套服务，也可以将两个地址都指向该桌面端网关。

```dotenv
VITE_DEV_PROXY_TARGET=http://127.0.0.1:5000
VITE_CHART_STREAM_PROXY=http://127.0.0.1:8888
```

`VITE_*` 变量会随构建结果暴露给浏览器，请勿在其中填写服务密钥或券商凭据。Docker 容器启动时读取 `BACKEND_URL`。

<a id="build-client"></a>

## 构建与预览

```bash
pnpm build
pnpm preview
```

打开 `http://localhost:8001` 检查 `dist/`。静态托管时，请部署整个目录，也可以从[同一个发布版本](https://github.com/OpenByteInc/QuantDinger-Vue/releases/latest)下载 `dist.tar.gz` 和 `dist.tar.gz.sha256` 校验文件。

- 使用 HTTPS，在站点根路径提供 `index.html`。Vue Router 使用 `/#/indicator-ide` 这样的哈希路由。
- 配置上面的两条代理路径。行情路由需要转发 WebSocket 的 `Upgrade` 和 `Connection` 请求头。
- 将 `.mjs` 的响应类型设为 `application/javascript`，`.wasm` 设为 `application/wasm`。指标编辑器需要加载 `assets/pyodide/` 下的 Python 运行环境。

<details>
<summary><strong>浏览器内的 Python、离线构建与本地 Docker 镜像</strong></summary>

[资源构建插件](scripts/pyodide-assets.mjs)会打包 [Pyodide 0.25.0](src/services/pyodide/runtime.js)、NumPy、pandas 及其依赖。从 jsDelivr 下载缺失的文件后，插件会校验 SHA-256。离线构建前，请先安装依赖，再从版本匹配、已通过校验的构建中把 `assets/pyodide/v0.25.0/full/` 复制到 `.cache/assets/pyodide/v0.25.0/full/`。

[浏览器工作线程](src/services/pyodide/pyodide.worker.js)默认先加载本地资源，失败后尝试 CDN。可用 `VITE_PYODIDE_LOCAL_BASE` 和 `VITE_PYODIDE_CDN_BASE` 自定义地址。设置 `VITE_PYODIDE_PREFER_CDN=true` 可优先加载 CDN。

从源码构建镜像可执行 `docker build -t quantdinger-frontend:local .`。已有完整 `dist/` 时，可执行 `docker build -f Dockerfile.prebuilt -t quantdinger-frontend:local .`。运行时将[容器示例](#deploy)中的镜像替换为本地构建的标签。

</details>

<a id="verify"></a>

## 验证

```bash
pnpm lint:nofix
pnpm test:unit
pnpm i18n:audit
pnpm build
```

[单元测试](tests/unit/)覆盖图表交互、投研、策略运行和账户流程。多语言审计检查生成的文案、编码和语言覆盖情况。执行 `pnpm build:preview` 可使用 [.env.preview](.env.preview) 构建。`lint` 和 `lint:css` 脚本会直接修改文件。

<a id="help"></a>

## 常见问题

| 现象 | 排查方法 |
| --- | --- |
| 本地开发时无法登录 | 确认 `VITE_DEV_PROXY_TARGET` 指向可访问的后端或网关，修改后重启 Vite。 |
| Docker 中页面能打开，API 请求失败 | 从前端容器内检查 `BACKEND_URL` 的可达性。容器内的 `localhost` 指向容器自身。 |
| 图表能加载，但价格不再更新 | 检查 `/api/indicator/chart-stream` 的 WebSocket 握手。本地开发检查 `VITE_CHART_STREAM_PROXY`，Docker 环境检查 `chart-stream:5010`。 |
| Python 引擎无法加载 | 在浏览器网络面板检查 `pyodide.mjs`、WebAssembly 文件和 Python 依赖包的请求路径及响应类型。 |
| 回测或 AI 复盘超时 | 对照[客户端超时配置](src/utils/request.js)检查各层代理。生成策略复盘的默认超时时间为 3 分钟，回测为 10 分钟。 |
| 部署的界面与截图有差异 | 核对运行中镜像的版本和摘要是否与目标发布版本一致。源码分支可能包含尚未发布的更新。 |

## 开发资源

[平台文档](https://github.com/OpenByteInc/QuantDinger/tree/main/docs) · [依赖补丁](docs/security/DEPENDENCY_PATCHES.md) · [模型图标来源](src/assets/model-logos/README.md) · [构建脚本](package.json)

桌面端使用 Vue 2.7、Vue Router 3、Vuex 3、Ant Design Vue 和 Vite 6。可从[路由配置](src/config/router.config.js)、[工作区页面](src/views/)、[接口模块](src/api/)和[语言资源](src/locales/)入手。编辑器使用 CodeMirror，图表使用 ECharts 和 KLineCharts。[Pyodide 工作线程](src/services/pyodide/)在浏览器中执行支持的 Python 计算。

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
