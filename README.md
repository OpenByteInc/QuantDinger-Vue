<div align="center">
  <a id="top"></a>
  <p><strong>English</strong> · <a href="README_CN.md">简体中文</a></p>
  <a href="https://ai.quantdinger.com">
    <img src="docs/desktop.svg" alt="QuantDinger Desktop" width="100%">
  </a>
  <p><strong>QuantDinger Desktop</strong> · Open Byte Inc.</p>
  <p>Research markets, edit Python strategies and review backtests in your browser.</p>
  <p><strong><a href="https://ai.quantdinger.com">Open desktop</a> &nbsp;·&nbsp; <a href="#deploy">Deploy</a> &nbsp;·&nbsp; <a href="#develop">Develop locally</a> &nbsp;·&nbsp; <a href="#build-client">Build</a> &nbsp;·&nbsp; <a href="#help">Troubleshooting</a></strong></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Vue/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Vue?style=flat-square&amp;color=2563eb" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square" alt="Apache 2.0"></a>
    <img src="https://img.shields.io/badge/Vue-2.7-148468?style=flat-square" alt="Vue 2.7">
    <img src="https://img.shields.io/badge/Vite-6-6854ce?style=flat-square" alt="Vite 6">
    <img src="https://img.shields.io/badge/UI-Ant_Design_Vue-1970c9?style=flat-square" alt="Ant Design Vue">
  </p>
  <p><a href="https://github.com/OpenByteInc/QuantDinger">Main repository</a> &nbsp;·&nbsp; <a href="https://github.com/OpenByteInc/QuantDinger-Mobile">Mobile client</a> &nbsp;·&nbsp; <a href="https://github.com/OpenByteInc/QuantDinger/tree/main/docs">Documentation</a></p>
</div>

## Repository scope

This repository contains the Vue desktop client for [QuantDinger](https://github.com/OpenByteInc/QuantDinger). You can preview the interface with local mocks. Research, strategy runs, trading and billing require a compatible backend.

| Goal | Where to start |
| --- | --- |
| Run the full platform | [Install the stack](#deploy) and open the desktop client on port 8888. |
| Work on the interface | [Start Vite](#develop) on port 8000 and connect it to your API. |
| Verify a change | [Build and preview](#build-client), then run the [quality checks](#verify). |

## Current product areas

| Workspace | What you can do |
| --- | --- |
| Portfolio | Track balances and cash movements. Enter positions manually or import a screenshot. |
| AI research | Compare markets, review watchlists and share reports. |
| Strategies and indicators | Edit Python code, validate changes and restore previous versions. |
| Backtesting | Examine trades, compare factor groups and test parameter choices. |
| Operations | Monitor paper, signal-only and live runs, including fills and account health. |
| Administration | Manage users, credit history, access tokens and platform settings. |

<details>
<summary><strong>Explore all workspace features</strong></summary>

### Research and market context

- AI asset research with market context, watchlists, scheduled analysis, professional reports, and shareable report pages
- Market, sentiment, technical, and fundamental views with ECharts and KLineCharts visualizations
- Reusable universes for stock and crypto research
- Multilingual, light/dark theme, and responsive desktop layouts

### Strategy and indicator authoring

- CTA and portfolio strategy workspaces based on Strategy API V2 contracts
- Indicator editor, indicator marketplace, factor library, templates, parameter forms, and code verification
- AI-assisted strategy editing with source-scoped conversation memory
- Exact code-edit operations for focused changes, automatic application after validation, and changed-line highlighting
- Clear separation between discussion replies, valid code candidates, and generation or validation errors
- Source versions, restore workflows, publish readiness checks, and backtest handoff

### Backtesting and research

- CTA and portfolio backtests with saved history, equity, drawdown, trades, and chart review
- Point-in-time factor research with IC, quantile portfolios, factor correlation, turnover, and fee analysis
- Strategy evolution with asynchronous jobs, user-defined parameter ranges, bar-count walk-forward validation, blind holdouts, robustness scoring, Monte Carlo analysis, and per-strategy history
- Strategy evolution jobs continue on the backend when the user leaves the page

### Trading operations

- Unified strategy runtime for paper, signal-only, and live workflows
- Signal-only virtual accounts with simulated orders, fills, positions, fees, PnL, and equity curves without broker submission
- Live positions, orders, execution records, strategy logs, AI decision records, grid resting orders, and review reports
- Quick Trade for supported crypto and US stock accounts, with chart-linked pricing, position cost lines, and entry markers
- Broker account, credential, environment, and account-health management
- Explicit pause, stop, and close-position controls with status feedback

### Platform administration

- Authentication, profile security, billing, credits, notifications, and user management
- Agent token and AI skill administration
- System settings for providers, research sources, branding, and runtime configuration

</details>

## Architecture at a glance

```text
Browser
  └── Vue 2.7 single-page application
        ├── /api/* ── Vite proxy (development) ── QuantDinger backend
        ├── /api/* ── Nginx proxy (container) ─── QuantDinger backend
        ├── CodeMirror strategy and indicator editors
        ├── ECharts and KLineCharts visualizations
        └── Pyodide worker for supported browser-side Python tasks
```

The application uses hash-based Vue Router routes. Production containers serve static files through Nginx and proxy `/api/` to `BACKEND_URL`, which keeps browser requests same-origin.

<a id="deploy"></a>

## Production deployment

Most users should deploy the full stack from the main repository. A production installation does not require Node.js or a checkout of this frontend repository when it uses the published image.

### Install the full stack

Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/install.ps1 | iex
```

The default desktop URL is:

```text
http://localhost:8888
```

The port can be changed through `FRONTEND_PORT` in the main repository environment configuration.

### Start from the published Compose file

```bash
curl -O https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/docker-compose.ghcr.yml
curl -o backend.env https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/backend_api_python/env.example
# Review backend.env before exposing the deployment publicly.
docker compose -f docker-compose.ghcr.yml pull
docker compose -f docker-compose.ghcr.yml up -d
```

Published frontend image:

```text
ghcr.io/openbyteinc/quantdinger-frontend
```

Release tags include the full semantic version, major/minor aliases, and `latest`. Pin the complete stack with `IMAGE_TAG`, or set `FRONTEND_TAG` when only the frontend should use a different image tag.

### Run the frontend container alone

Use this only when a compatible backend is already available:

```bash
docker run -d --name quantdinger-frontend \
  -p 8888:80 \
  -e BACKEND_URL=http://host.docker.internal:5000 \
  ghcr.io/openbyteinc/quantdinger-frontend:latest
```

`BACKEND_URL` is read at container startup and controls the Nginx `/api/` proxy. In the full Compose stack it normally remains `http://backend:5000`.

### Understand when images are published

Pushing a commit to this repository's `main` branch updates source code, but it does **not** publish a new GHCR image by itself. The release workflow publishes a multi-architecture image when:

- a `v*` release tag is pushed; or
- **Publish frontend image to GHCR** is started manually from GitHub Actions.

A release tag publishes semantic-version aliases and `latest`. A manual run publishes a short-SHA image tag. If a cloud deployment still shows old UI after a source push, confirm whether the host builds directly from Git or pulls a previously published Docker tag.

<p align="right"><a href="#top">↑ Back to top</a></p>

<a id="develop"></a>

## Local development

### Requirements

| Tool | Requirement |
|------|-------------|
| Node.js | Node 18 or newer; Node 22 LTS is recommended |
| pnpm | 10.x through Corepack; the exact version is pinned in `package.json` |
| Backend | QuantDinger API at `http://127.0.0.1:5000`, unless the proxy target is overridden |

Use `pnpm` with the committed `pnpm-lock.yaml`. `package-lock.json` is intentionally ignored.

### Install and start

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Vue.git
cd QuantDinger-Vue
corepack enable
pnpm install --frozen-lockfile
pnpm run dev
```

Open <http://localhost:8000>. Start the backend first, either through the main repository's Docker Compose stack or as a local Python service.

`pnpm run serve` is an alias for the same Vite development server.

### Development API proxy

Browser requests to `/api/*` are proxied by `vite.config.js`. The default target is:

```text
http://127.0.0.1:5000
```

Override it for another backend:

Linux or macOS:

```bash
VITE_DEV_PROXY_TARGET=http://127.0.0.1:5000 pnpm run dev
```

Windows PowerShell:

```powershell
$env:VITE_DEV_PROXY_TARGET = 'http://127.0.0.1:5000'
pnpm run dev
```

Seeing `http://localhost:8000/api/...` in browser developer tools is expected. Vite receives the browser request and forwards it to the configured backend.

### Environment variables

| Variable | Purpose | Typical development value |
|----------|---------|---------------------------|
| `VITE_DEV_PROXY_TARGET` | Vite `/api` and WebSocket proxy target | `http://127.0.0.1:5000` |
| `VITE_ENABLE_MOCK` | Enables modules from `src/mock/services` | `false` |
| `VITE_API_BASE_URL` | Browser API base path | `/api` |
| `VITE_PYTHON_API_BASE_URL` | Optional direct Python API base used by compatible modules | `http://127.0.0.1:5000` |
| `VITE_PYODIDE_CDN_BASE` | Custom Pyodide CDN base | empty for the default |
| `VITE_PYODIDE_LOCAL_BASE` | Self-hosted Pyodide asset base | empty |
| `VITE_PYODIDE_PREFER_CDN` | Prefer CDN assets when both sources exist | empty or `true` |
| `VITE_APP_VERSION` | Explicit version stamped into the build | normally inferred |

Do not put exchange credentials, provider secrets, or private API keys in Vite environment variables. Values prefixed with `VITE_` are compiled into browser assets.

<a id="build-client"></a>

## Build and preview

```bash
pnpm run build
pnpm run preview
```

`pnpm run build` writes production assets to `dist/`. `pnpm run preview` serves them on <http://localhost:8001> and uses the same development proxy target for `/api`.

Production and preview builds include Pyodide 0.25.0, NumPy, pandas and their dependencies in `dist/assets/pyodide/v0.25.0/full/`. Publish the entire `dist/` directory. Serve `.mjs` as `application/javascript` and `.wasm` as `application/wasm`. The browser uses the local files first and falls back to the CDN if initialization fails.

The first build fetches these files from jsDelivr and checks SHA-256 hashes. Later builds reuse verified files. For an offline build with dependencies already installed, extract the runtime ZIP into `.cache/` so that `.cache/assets/pyodide/v0.25.0/full/pyodide.mjs` exists, then run `pnpm build`. For Docker, use `Dockerfile.prebuilt` with that output. A missing or corrupt file that cannot be retrieved stops the build.

Build a complete local image from source:

```bash
docker build -t quantdinger-frontend:local .
docker run --rm -p 8888:80 \
  -e BACKEND_URL=http://host.docker.internal:5000 \
  quantdinger-frontend:local
```

If `dist/` already exists and pulling a Node builder image is undesirable:

```bash
pnpm run build
docker build -f Dockerfile.prebuilt -t quantdinger-frontend:local .
```

<a id="verify"></a>

## Quality checks

Run the relevant checks before submitting a change:

```bash
pnpm run lint:nofix
pnpm run test:unit
pnpm run build
pnpm run i18n:audit
```

Additional commands:

| Command | Purpose |
|---------|---------|
| `pnpm run build:preview` | Build with `.env.preview` and mock mode |
| `pnpm run encoding:audit` | Detect invalid text encodings and mojibake |
| `pnpm run i18n:extract` | Regenerate Copilot call-site locale overrides |
| `pnpm run i18n:generate` | Regenerate core locale files |
| `pnpm run lint` | Run ESLint with automatic fixes |
| `pnpm run lint:css` | Run Stylelint with automatic fixes |

The `lint` and `lint:css` commands modify files. Use their non-fixing equivalents or review the diff before committing broad formatting changes.

## Project structure

```text
QuantDinger-Vue/
├── .github/workflows/       # Tagged release and GHCR image workflow
├── deploy/                  # Nginx and Caddy deployment configuration
├── public/                  # Static assets and robots.txt
├── scripts/                 # Locale generation, translation, and encoding audits
├── src/
│   ├── api/                 # Backend request modules
│   ├── assets/              # Images, icons, and shared assets
│   ├── components/          # Shared UI components
│   ├── config/              # Route and application configuration
│   ├── constants/           # Provider and exchange presentation metadata
│   ├── core/                # Application bootstrapping and permissions
│   ├── layouts/             # Desktop page layouts
│   ├── locales/             # Locale bundles and reviewed overrides
│   ├── mock/                # Optional Vite development mocks
│   ├── router/              # Vue Router initialization
│   ├── services/pyodide/    # Browser Python worker integration
│   ├── shims/               # Compatibility shims used by Vite
│   ├── store/               # Vuex modules and shared state
│   ├── styles/              # Theme and workspace styles
│   ├── utils/               # Formatting, runtime, market, and editor helpers
│   └── views/               # Research, authoring, backtest, trading, and admin pages
├── tests/unit/              # Node test-runner regression tests
├── index.html               # Vite application entry and loading shell
├── Dockerfile               # Multi-stage source build and Nginx runtime
├── Dockerfile.prebuilt      # Nginx image from an existing dist directory
├── vite.config.js           # Vite build, proxy, version, and chunk configuration
├── package.json
├── pnpm-lock.yaml
└── LICENSE
```

## Technology

Dependency overrides and local security patches are documented in
[Dependency patches and security rebuilds](docs/security/DEPENDENCY_PATCHES.md).

| Layer | Technology |
|-------|------------|
| Framework | Vue 2.7, Vue Router 3, Vuex 3 |
| UI | Ant Design Vue and Ant Design Pro Layout |
| Charts | ECharts 6 and KLineCharts 9 |
| Editors | CodeMirror 5 |
| Browser Python | Pyodide and Comlink |
| Networking | Axios with HTTP and WebSocket-backed workflows |
| Localization | vue-i18n with 11 shipped languages |
| Build | Vite 6 and pnpm 10 |
| Styling | Less and scoped Vue CSS |
| Tests | Node.js built-in test runner |

<p align="right"><a href="#top">↑ Back to top</a></p>

<a id="help"></a>

## Troubleshooting

| Symptom | What to check |
|---------|---------------|
| A cloud deployment still shows old frontend code | Determine whether it builds from Git or pulls GHCR. A `main` push alone does not publish `latest`; publish a release/manual image and update the deployed tag. Then verify the image digest and clear browser cache. |
| Login or API requests fail locally | Confirm the backend is listening on `http://127.0.0.1:5000`, or set `VITE_DEV_PROXY_TARGET`. |
| The frontend container starts but API calls fail | Check `BACKEND_URL` from inside the container network. `localhost` inside the frontend container does not refer to the backend container. |
| Long backtests or AI generation time out behind another proxy | Nginx in this image allows ten minutes, but an upstream load balancer or cloud proxy may have a shorter timeout. |
| Strategy AI review exceeds the ordinary 30-second request timeout | Review generation uses `AI_GENERATE_TIMEOUT` (three minutes). API callers can set `getStrategyReviewReport(id, { ...data, timeout: milliseconds })`; this transport option is not sent to the backend. Align proxy and backend timeouts with the expected model latency. Generation is not automatically retried; history keeps the ordinary timeout. |
| Docker cannot pull from `registry-1.docker.io` | Configure the Docker daemon/Desktop proxy and follow the main repository's installation troubleshooting guide. |
| A direct browser request to a container manifest returns `UNAUTHORIZED` | That often confirms the registry is reachable. `docker pull` performs a token exchange that a plain browser request does not. |
| pnpm wants to recreate `node_modules` | Ensure the Corepack pnpm version matches the `packageManager` field, then reinstall with `pnpm install --frozen-lockfile`. |

## Related repositories

| Repository | Role |
|------------|------|
| [QuantDinger](https://github.com/OpenByteInc/QuantDinger) | Backend, workers, Docker Compose, databases, and operational documentation |
| **QuantDinger-Vue** | This repository: desktop web frontend |
| [QuantDinger-Mobile](https://github.com/OpenByteInc/QuantDinger-Mobile) | Mobile and H5 frontend |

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
