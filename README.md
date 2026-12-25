<div align="center">
  <a id="top"></a>
  <p><strong>English</strong> · <a href="README_CN.md">简体中文</a></p>
  <a href="https://ai.quantdinger.com">
    <img src="docs/desktop.png" alt="QuantDinger Desktop" width="100%">
  </a>
  <p><strong>Research markets, write Python strategies and review backtests in your browser.</strong></p>
  <p><a href="https://ai.quantdinger.com">Open the workspace</a> &nbsp;·&nbsp; <a href="#deploy">Self-host</a> &nbsp;·&nbsp; <a href="#develop">Develop locally</a> &nbsp;·&nbsp; <a href="#build-client">Build and preview</a> &nbsp;·&nbsp; <a href="#help">Troubleshoot</a></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Vue/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Vue?style=flat-square&amp;color=303236" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-303236?style=flat-square" alt="Apache 2.0"></a>
  </p>
</div>

<p align="center">
  <a href="docs/indicator-en.png"><img src="docs/indicator-en.png" width="100%" alt="Python indicator editor alongside a daily BTC/USDT chart with three exponential moving averages"></a>
  <br>
  <em>Indicator workspace · Daily BTC/USDT candles and three EMAs using simulated data. Click to enlarge.</em>
</p>

**QuantDinger Desktop** is the web client for [QuantDinger](https://github.com/OpenByteInc/QuantDinger) by Open Byte Inc. Explore an idea on a chart, test it on historical data and inspect each trade alongside the strategy that generated it. Sign in to the same deployment on [mobile](https://github.com/OpenByteInc/QuantDinger-Mobile) to follow your strategies away from your desk.

<details>
<summary><strong>Try the Python indicator shown above</strong></summary>

Open **Indicator**, create a new indicator with **+**, paste the code below and save it. Choose a symbol and a daily interval, then select **EMA Ribbon** for the chart. The editor supplies `df` with the loaded candles. Pyodide computes three exponential moving averages in your browser.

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

The teal, blue and orange lines use 12, 32 and 64 bars respectively. Change `span=12` to `span=6` and save again to see the faster line respond more quickly. This example only plots values and sends no orders.

</details>

## Inside the workspace

| Workspace | What you can do |
| --- | --- |
| **Portfolio** | Compare balances and holdings across accounts, record cash flows and import positions from a screenshot. |
| **AI Research** | Type `@` to bring a symbol, strategy or backtest into a conversation. Compare runs, attach a document or ask for a research report. |
| **Indicator** | Edit Python next to a price chart. Switch between 12 chart styles, including Dinger, and compare indicators across panes. |
| **Strategy** | Start with a CTA or portfolio template, review AI-assisted edits, validate the code and restore saved versions. |
| **Backtest** | Inspect equity, drawdowns and trades. Compare factors or test how well a parameter set holds up on unseen data. |
| **Strategy Runs** | Monitor signals, positions, orders, fees and logs. Ask AI to review a period or investigate an individual trade. |
| **Connections** | Check the broker or exchange, account environment and connection status before starting a run. |

New workspaces start in **light mode with silver accents**. Saved preferences take precedence. The interface supports 11 languages.

<details>
<summary><strong>Choose a backtest or research method</strong></summary>

- **Strategy Backtest** runs a saved CTA or portfolio strategy. Compare the equity curve and trade list using the same time range, starting capital and fee assumptions.
- **Factor Research** evaluates a factor on a point-in-time universe. Compare information coefficients, quantile returns, turnover and costs.
- **Strategy Evolution** explores parameter ranges. Use walk-forward windows and a holdout period to check robustness. Jobs run on the backend and remain accessible in the strategy’s history after you leave the page.

</details>

<details>
<summary><strong>Execution modes and permissions</strong></summary>

Signal-only runs can track simulated fills, positions and fees without sending orders to a broker. For a live run, confirm the account, order limits and risk controls. Quick Trade is available for supported markets and connected accounts.

The backend determines which providers, markets and marketplace features are available. Administrators can manage users, credits, agent tokens, AI skills and system settings. The browser client needs a compatible backend for sign-in, data, AI requests and execution.

</details>

<p align="center">
  <strong>Sign up through an exchange referral link for up to 20% back on trading fees</strong><br>
  <a href="https://www.bsmkweb.net/register?ref=DINGER001">Binance</a> ·
  <a href="https://www.gatesites.cc/share/VFFMBGONAA">Gate.io</a> ·
  <a href="https://partner.bitget.expert/bg/M3MWW6">Bitget</a> ·
  <a href="https://partner.bybit.com/b/DINGER">Bybit</a> ·
  <a href="https://www.mitxcqvwnhj.com/join/QUANTDINGER">OKX</a> ·
  <a href="https://www.htx.com/invite/zh-cn/1f?invite_code=dinger">HTX</a><br>
  <sub>Each exchange sets its own rates and eligibility rules. QuantDinger may earn a referral commission.</sub>
</p>

<a id="deploy"></a>

## Self-host the desktop site

**First installation.** Follow the [main repository’s deployment guide](https://github.com/OpenByteInc/QuantDinger) to install the backend, workers, database and web clients. The published images include the built frontend. Open `http://localhost:8888` on the host for desktop or `http://localhost:8889` for mobile. Set `FRONTEND_PORT` in the main stack to change the desktop port.

**Existing backend.** Join the desktop container to your existing Docker network. Replace `quantdinger` with its actual name. The example assumes the API is available as `backend:5000` and the live chart service as `chart-stream:5010`.

```bash
docker run -d --name quantdinger-frontend \
  --network quantdinger -p 8888:80 \
  -e BACKEND_URL=http://backend:5000 \
  ghcr.io/openbyteinc/quantdinger-frontend:latest
```

Check `http://localhost:8888/health` for an `OK` response from Nginx. Sign in to test the API, then open an instrument with streaming quotes to check the chart connection.

<details>
<summary><strong>Choose a version or deploy from Compose</strong></summary>

The [published Compose file](https://github.com/OpenByteInc/QuantDinger/blob/main/docker-compose.ghcr.yml) and [backend environment template](https://github.com/OpenByteInc/QuantDinger/blob/main/backend_api_python/env.example) are in the main repository. Save the template as `backend.env` next to the Compose file and review the settings before starting services.

```bash
docker compose -f docker-compose.ghcr.yml pull
docker compose -f docker-compose.ghcr.yml up -d
```

Use `IMAGE_TAG` in the stack’s `.env` to pin all services or `FRONTEND_TAG` to pin the desktop client separately. The [release workflow](.github/workflows/release-frontend.yml) publishes multi-architecture images, version aliases, `latest` and the static bundle on version tags (`v*`). A manual run on a branch publishes a short-SHA image. Pushing to `main` alone leaves the published image unchanged.

</details>

<a id="develop"></a>

## Local development

Use Node.js 22 and the pnpm version pinned in [package.json](package.json). Install Corepack if needed. Keep the [lockfile](pnpm-lock.yaml) and [dependency patches](patches/) together.

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Vue.git
cd QuantDinger-Vue
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:8000`. If you only need the [mock endpoints](src/mock/services/), start Vite with `pnpm dev --mode preview`. Mock coverage is partial. Other API requests still use the configured proxy.

<a id="api-config"></a>

### API and live charts

[Vite](vite.config.js) uses the same proxy rules for development and local preview. The [container’s Nginx template](deploy/nginx-docker.conf.template) routes the chart WebSocket separately from the rest of the API.

| Request | Vite target | Docker target |
| --- | --- | --- |
| `/api/indicator/chart-stream` (WebSocket) | `http://127.0.0.1:8888` | `http://chart-stream:5010` |
| Other `/api/` requests | `http://127.0.0.1:5000` | `BACKEND_URL`, default `http://backend:5000` |

To change the development targets, copy these defaults into `.env.development.local`, edit the URLs and restart Vite. If the full stack already runs on port 8888, you can point both variables at its desktop gateway.

```dotenv
VITE_DEV_PROXY_TARGET=http://127.0.0.1:5000
VITE_CHART_STREAM_PROXY=http://127.0.0.1:8888
```

Keep provider secrets and broker credentials out of `VITE_*` variables. The build exposes these values to the browser. Docker reads `BACKEND_URL` when the container starts.

<a id="build-client"></a>

## Build and preview

```bash
pnpm build
pnpm preview
```

Open `http://localhost:8001` to inspect `dist/`. For static hosting, deploy the entire directory or use `dist.tar.gz` and its `dist.tar.gz.sha256` checksum from the [same release](https://github.com/OpenByteInc/QuantDinger-Vue/releases/latest).

- Serve `index.html` at the site root over HTTPS. Vue Router uses hash routes such as `/#/indicator-ide`.
- Configure both proxy paths above. Forward WebSocket `Upgrade` and `Connection` headers on the chart route.
- Serve `.mjs` as `application/javascript` and `.wasm` as `application/wasm`. The indicator editor needs the Python runtime under `assets/pyodide/`.

<details>
<summary><strong>Browser Python, offline builds and local Docker images</strong></summary>

The [asset plugin](scripts/pyodide-assets.mjs) packages [Pyodide 0.25.0](src/services/pyodide/runtime.js), NumPy, pandas and their dependencies. It fetches missing files from jsDelivr and verifies SHA-256 hashes. For an offline build, install dependencies in advance and copy a verified `assets/pyodide/v0.25.0/full/` directory from a matching build into `.cache/assets/pyodide/v0.25.0/full/`.

The [browser worker](src/services/pyodide/pyodide.worker.js) tries local files first, then a CDN. Adjust `VITE_PYODIDE_LOCAL_BASE` or `VITE_PYODIDE_CDN_BASE` for custom paths. Set `VITE_PYODIDE_PREFER_CDN=true` to reverse the order.

Build a local image from source with `docker build -t quantdinger-frontend:local .` or reuse a complete `dist/` with `docker build -f Dockerfile.prebuilt -t quantdinger-frontend:local .`. Use the resulting image tag in the [container example](#deploy).

</details>

<a id="verify"></a>

## Validation

```bash
pnpm lint:nofix
pnpm test:unit
pnpm i18n:audit
pnpm build
```

The [unit tests](tests/unit/) cover chart behavior, research, strategy runs and account workflows. The language audit checks generated messages, encoding and locale coverage. Use `pnpm build:preview` to build with [.env.preview](.env.preview). The `lint` and `lint:css` scripts apply fixes to files.

<a id="help"></a>

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Sign-in fails locally | Confirm `VITE_DEV_PROXY_TARGET` points to a reachable backend or gateway and restart Vite. |
| The site loads but API requests fail in Docker | Test `BACKEND_URL` from the frontend container. Its `localhost` refers to the container itself. |
| The chart loads but prices stop updating | Check the WebSocket handshake on `/api/indicator/chart-stream`. Verify `VITE_CHART_STREAM_PROXY` locally or `chart-stream:5010` on the Docker network. |
| The Python engine fails to load | Check `pyodide.mjs`, the WebAssembly file and Python wheels in the browser’s Network panel. Verify paths and content types. |
| A long backtest or AI review times out | Compare the [client timeouts](src/utils/request.js) with every proxy in the request path. Strategy review generation defaults to three minutes and backtests to ten. |
| The deployed interface looks older than the screenshots | Compare the version and digest of the running image with the intended release. The source branch may contain newer changes. |

## Development resources

[Platform docs](https://github.com/OpenByteInc/QuantDinger/tree/main/docs) · [Dependency patches](docs/security/DEPENDENCY_PATCHES.md) · [Model icon credits](src/assets/model-logos/README.md) · [Build scripts](package.json)

The client uses Vue 2.7, Vue Router 3, Vuex 3, Ant Design Vue and Vite 6. Start with the [route map](src/config/router.config.js), [workspaces](src/views/), [API modules](src/api/) and [locales](src/locales/). CodeMirror powers the editors. ECharts and KLineCharts render the charts. The [Pyodide worker](src/services/pyodide/) runs supported Python calculations in the browser.

## License

This project is licensed under [Apache License 2.0](./LICENSE). Commercial use, self-hosting, modification and redistribution are free under its terms. Preserve required notices and respect [trademarks](https://github.com/OpenByteInc/QuantDinger/blob/main/TRADEMARKS.md) and third-party licenses.

[Free deployment registration](https://quantdinger.com/#license) is optional. [Professional services](https://quantdinger.com/#services) and hosted usage are billed separately.

## Legal notice and compliance

Use your own branding for third-party services. You may accurately identify QuantDinger as the source. Without written permission, do not use the QuantDinger name, trademarks, logo or visual identity to impersonate the project or imply official operation, authorization, partnership or endorsement. Voluntary registration is for internal records only. It grants no trademark rights or regulatory approval.

QuantDinger is intended for **lawful research, education, and compliant trading
only**. It must not be used for fraud, market manipulation, sanctions evasion,
money laundering, or other illegal activity. Operators are responsible for
following the laws, licensing requirements, tax rules, broker or exchange terms,
and data regulations that apply in every jurisdiction where they deploy or use
the software.

**This project does not provide legal, tax, investment, financial, or regulatory
advice.** Trading, including automated and leveraged trading, can result in the
loss of some or all capital. Historical data, backtests, simulated results, AI
output, indicators, and strategy examples do not guarantee future performance.
Users must independently review strategies, permissions, order limits, and risk
controls before enabling live execution.

The software is provided under the terms of the applicable license and is used
at the operator's own risk. To the extent permitted by law, project maintainers
and contributors disclaim liability for trading losses, data loss, service
interruption, third-party failures, security incidents, or regulatory consequences
arising from use or misuse of the software.

## Contact

- Website: [quantdinger.com](https://quantdinger.com)
- Telegram: [t.me/worldinbroker](https://t.me/worldinbroker)
- Email: [support@quantdinger.com](mailto:support@quantdinger.com)

<p align="right"><a href="#top">↑ Back to top</a></p>
