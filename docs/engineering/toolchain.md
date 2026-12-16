---
type: Engineering Contract
title: Toolchain and Modernity Contract
description: Current Node, pnpm, TypeScript, dependency, compatibility, CI, and local release rules for DpMaster.
tags: [engineering, node, pnpm, typescript, ci]
status: stable
generated: { by: openai/codex, at: 2026-10-28T05:07:52.883Z }
sources:
  - resource: ../../site/package.json
  - resource: ../../site/baseline.config.json
  - resource: ../../site/baseline-targets.ts
  - resource: ../../site/pnpm-workspace.yaml
  - resource: ../../.github/workflows/ci.yml
  - resource: ../../.github/workflows/toolchain-drift.yml
---

# Runtime and package authority

`site/` is the only package root. `.node-version` fixes the current Node 26 patch, `package.json` fixes pnpm 13 through `packageManager` and `devEngines`, and `pnpm-lock.yaml` is the reproducible dependency graph used by CI.

Node and pnpm are installed globally through pnpm's standalone runtime flow; the project does not use Corepack. npm, yarn, and bun are not alternative project workflows. Direct dependencies use a caret range whose lower bound is the current stable mainline version eligible under the release-age policy. The only exception is an exact pin that the owner approves and `scripts/check-toolchain-drift.mts` registers in `approvedPackagePins`: Shiki (below) and `typescript` 7.1.1-rc, the workspace-wide upgrade target. A pre-release caret range resolves to nightly dev builds, so the pre-release stays exact; revisit it when TypeScript 7.1.1 ships.

# Supply-chain policy

`pnpm-workspace.yaml` is the package-root settings authority:

* New package releases are quarantined for 1,440 minutes and missing publication times fail resolution.
* Node engine checks are strict.
* Dependency build scripts are denied unless explicitly approved; only the build tools required by the current graph are allowed.
* Commands fail when `node_modules` does not match the lockfile instead of silently reinstalling.

CI installs with `pnpm install --frozen-lockfile`. No task may bypass these controls with another package manager, a release-age exclusion, permissive build-script execution, or an unreviewed lockfile.

# Language and compatibility

TypeScript 7 is the source compiler. Oxlint uses TypeScript-aware analysis and treats references to `@deprecated` APIs as errors; `tsc -b` remains the authoritative type-check and build gate.

Build, check, and test scripts in `site/scripts/` are `.mts` files that Node 26 runs directly by type stripping, so they use erasable syntax only. `tsconfig.scripts.json` type-checks them with the app modules they import. Worker sources stay JavaScript; that Program lints them without type-checking. Node-side Programs target ES2025, while the app keeps its own target for the browser contract.

Production source uses ESM and current browser standards. Do not add CommonJS shims, legacy browser polyfills, deprecated platform APIs, transitional CLI commands, compatibility selectors, or lint suppression for obsolete behavior. If a required capability has no modern implementation, stop the task and request a user decision with evidence instead of adding a temporary compatibility layer.

The supported browser contract is the current and previous major versions of Chrome, Edge, Firefox, and Safari. Chromium runs the complete automated browser gate; Firefox and WebKit run the tagged cross-browser smoke gate. Real Edge, Safari, and previous-major behavior are checked before a production release.

Web Platform Baseline uses `newly` as the feature ceiling. Vite does not consume Browserslist, so `vite.config.ts` receives the explicit frozen Widely target array from `baseline-targets.ts`; the moving `baseline widely available with downstream` query is an audit input only. `pnpm baseline:check` rejects missing engines, an unapproved query advance, or a disconnected Vite target before the rest of `pnpm verify` runs.

# Maintenance and release

Dependency upgrades are independent tasks. `pnpm maintenance:check` compares the declared Node, pnpm, package, external deployment CLI, and GitHub Action baselines with the latest stable versions that have completed the 24-hour quarantine. A lookup that finds no such version is reported as a check failure, not as drift.

Shiki is deliberately fixed at 4.3.1: 4.4.3 increased the lazily loaded C++ grammar chunk from about 733 KB to 869 KB and broke both the per-file and total asset budgets. The maintenance checker treats this as an explicit approved pin, not as silent drift; remove it only after a smaller upstream release or a verified split-loading design passes `pnpm verify`.

Fonts are published as woff2 only. KaTeX and fontsource stylesheets list woff2, woff, and TrueType sources for every `@font-face`; every Baseline target browser uses woff2, so the legacy files were never downloaded yet consumed about 925 KB of the asset budget. The `woff2OnlyFonts` Vite plugin in `site/woff2-fonts.ts` rewrites each `src` to its woff2 entries before Vite resolves assets and fails the build when a face has no woff2 source. `scripts/check-assets.mts` rejects any `.woff`, `.ttf`, `.otf`, or `.eot` in `dist/assets`, and the `@cross-browser` font test confirms that all three engines load KaTeX and UI fonts from woff2 without requesting another format.

The scheduled GitHub workflow maintains one rolling issue for drift. It does not edit source, create upgrade pull requests, or deploy. Pull requests and main-branch pushes run CI only.

`pnpm release` is the sole complete production-release entry point. It runs the full verification gate once, reuses the resulting `dist/` artifact, and deploys the Cloudflare Worker. Production credentials stay local to the Wrangler CLI; GitHub Actions never receives them.

# Documentation

Keep reusable current contracts in `docs/` and release instructions in `deploy.md`. Task handoffs, machine setup, deployment receipts, historical investigations, and workspace policy belong outside this repository. Root `AGENTS.md` defines repository contribution boundaries.
