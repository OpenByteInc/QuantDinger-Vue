# Dependency patches and security rebuilds

This guide records why the local patches exist and how to maintain them. It is
not a release waiver or a current vulnerability report. Audit results depend on
the lockfile, built image and advisory database at the time of the scan.

## Sources of truth

- `package.json` pins the package manager.
- `pnpm-lock.yaml` records installed versions.
- `pnpm-workspace.yaml` records dependency overrides and patched packages.
- `patches/` contains the reviewed library fixes.
- `tests/unit/dependencySecurity.test.mjs` exercises the installed entrypoints.
- `src/locales/localeSecurity.mjs` adds a supported-locale allowlist at the
  application boundary. The browser uses runtime-only Vue.

## Maintained patches

| Advisory | Package | Current treatment / remaining work |
| --- | --- | --- |
| [GHSA-mh8j-9jvh-gjf6](https://github.com/advisories/GHSA-mh8j-9jvh-gjf6) | mockjs 1.1.0 | Locally patched installed entrypoint; regression tests exercise prototype and constructor payloads. Package version still matches the advisory. |
| [GHSA-mp7h-j8pr-w35w](https://github.com/advisories/GHSA-mp7h-j8pr-w35w) | vue-i18n 8.28.2 | Locally patched all six mutation APIs and recursive merge keys, including unwrapped instances. Application allowlist retained. |
| [GHSA-5j4c-8p2g-v4jx](https://github.com/advisories/GHSA-5j4c-8p2g-v4jx) | vue 2.7.16 | Locally patched raw-text parser; million-character malformed-input regression completes within a bounded child process. |
| [GHSA-g3ch-rx76-35fx](https://github.com/advisories/GHSA-g3ch-rx76-35fx) | vue-template-compiler 2.7.16 | Own-property checks backported across compiler entrypoints; inherited static class/style injection regression passes. |
| [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | glob 7.2.3 | Risky root/cwd + absolute-ignore combination explicitly rejected. This is a compatibility-preserving fail-closed mitigation, not full Glob 14 feature parity. |


MockJS2 carries the same merge-key protections as MockJS. Vue compiler fixes also
cover `@vue/compiler-sfc`. Do not load unpatched pre-minified MockJS distributions
from a CDN or compile untrusted templates. Local patches do not change upstream
version numbers or make Vue 2 a maintained framework. Version-based scanners may
continue flagging patched packages; inspect each advisory rather than hiding it.

When upgrading a patched dependency, check whether the upstream fix covers every
installed entrypoint. Remove a patch only after equivalent regression tests pass
against the replacement. Revisit overrides when their parent packages upgrade.

## Validation and deployment

Use the package manager pinned in `package.json`:

```bash
pnpm install --frozen-lockfile
pnpm audit
pnpm audit --prod
pnpm test:unit
pnpm lint:nofix
pnpm build
```

Do not suppress peer warnings as evidence of compatibility. Exercise document
parsing, JSX compilation and the production bundle after dependency changes.
The existing Vue 2 JSX plugin/Vite peer declaration and Stylelint peer mismatch
need review when those packages are upgraded.

Docker must copy `patches/` before its frozen dependency installation. For a
security rebuild, update the reviewed Nginx base and pass a new
`--build-arg OS_PATCH_LEVEL=...` to invalidate the OS-update cache. Scan the
actual resulting image, test Nginx configuration and health endpoints, and record
the digest and scanner database date in the release evidence. A cached rebuild
or restart of an old container does not apply new security fixes.

Backend images have separate dependencies and workers. Follow that repository's
`docs/security/DEPENDENCY_POLICY.md` and `docs/deployment/UPGRADE_ROLLBACK.md`;
do not infer backend or mobile security status from the desktop checks.
