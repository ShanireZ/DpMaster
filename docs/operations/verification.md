---
type: Runbook
title: Verification Runbook
description: Build, lint, route, documentation, and deployment verification gates for DpMaster.
tags: [operations, verification, build]
status: stable
generated: { by: openai/codex, at: 2026-10-28T05:02:45.233Z }
sources:
  - resource: ../../site/package.json
  - resource: ../../site/scripts/verify.mts
  - resource: ../
  - resource: ../../deploy.md
---

# Verification

Run project commands from `site/` using the runtime and pnpm declarations in `.node-version` and `package.json`. Install dependencies with `pnpm install --frozen-lockfile`. Browser verification also needs `pnpm exec playwright install chromium firefox webkit`; CI prepares those engines and their system dependencies.

## Local gate

```bash
pnpm verify
```

`VERIFY_STAGES` in [verify.mts](../../site/scripts/verify.mts) is authoritative. Steps within a stage run at the same time; a failed step stops verification after its stage finishes:

1. React unit tests, alone because each test has a time limit.
2. Baseline, generated content, translations, SEO, Node contracts, and zero-warning type-aware lint.
3. Type-check and build.
4. HTML/Markdown checks and the asset budget.
5. The browser matrix, alone because it uses the whole processor.

Verification checks generated files and never rewrites them. When they are stale, run `pnpm content:generate` or `pnpm seo:generate`, or `pnpm build`, which runs both; inspect the diff before committing.

| Change | Relevant evidence |
|---|---|
| Scripts, Worker, content/protocol contracts | `pnpm test`; affected negative cases must exercise the real path. |
| React components | `pnpm test:unit` and affected real-browser flows. |
| Code diagnostics | `pnpm lint`; `tsc -b` also runs in build. |
| Lesson examples/exercises | `pnpm content:generate`, then `pnpm check:content`; include generated data. |
| Public rendering or semantic source | `pnpm seo:generate`, `pnpm check:seo`, build, and HTML checks. |
| Complete local delivery | `pnpm verify`. |

Algorithm contracts cover independent small-case oracles/properties, legality of key witnesses, malformed inputs, deterministic events, public-result/teaching-projection equality, and the enumerated teaching adapters. These checks do not imply every incidental result field has its own oracle. Node-imported TypeScript modules use explicit runtime `.ts` extensions.

## Browser and rendering checks

Chromium runs all browser specifications. Firefox and WebKit run `@cross-browser` smoke cases against the production build via the strict preview server. Tests inside a file also run in parallel, so each one must set up its own state. No test can reach the internet: the configured proxy refuses every address except the preview server. On local Windows, Chromium renders WebGL on the GPU; CI has none and keeps software rendering, so only CI covers that path. Failure traces keep actions, network, and console but no DOM snapshots or screenshots; rerun a single test with `--trace on` when those are needed. Automated coverage includes direct deep links, hydration, metadata, focus and route announcements, fragment offsets, immediate scroll reset, reduced motion, real 404s, lazy game loading, deterministic displayed-seed replay, and duplicate-safe round statistics.

For affected routes, inspect actual interaction, light/dark themes, desktop/mobile layout, keyboard use, no page overflow, browser console errors, and input-driven state changes. A decorative demo hero stays unchanged while solver/playback state changes. Sampled automation is not pixel approval or real Edge/Safari evidence; release acceptance also checks the current and previous supported majors.

Discovery checks require agreement among catalog routes, sitemap, prerendered HTML, and Markdown. Semantic source digests preserve unchanged content times and advance only from real source evidence. HTML checks reject manual beacons, unresolved streaming placeholders, missing/extra representations, illegal outlines, browser controls/internal paths in Markdown, broken public links, and divergence from the same semantic HTML. Repeat projection checks establish deterministic output.

## Documentation checks

Run the documentation contract directly from the repository root:

```bash
node --test site/scripts/okf-contract.test.mts
```

The public bundle starts at `docs/index.md` with `okf_version: "0.2"`. Every published concept has YAML frontmatter with `type`, `status`, and real producer metadata. Use `sources[].resource` for provenance, and keep every concept reachable from the index with valid repository-local links. The family specification template is the sole intentional non-navigation document.

The two exact ignored `docs/web-baseline.md` and `docs/web-contracts.md` paths are local shared-workspace verification inputs, not published concepts. The existing copy gate checks their bytes against workspace authorities; standalone clones report that cross-workspace comparison as SKIP. No other Markdown document inherits that exclusion.

For changes to Markdown navigation or guides, also check local files/fragments, YAML syntax, prose consistent with each document's language, synchronized translations/navigation, and preserved product/generated bytes. In the shared workspace, run the workspace context-budget and documentation-graph gates. Keep their failure/skip boundaries separate from repository results. Run the full local gate when code/build contracts change; documentation checks alone do not establish runtime behavior.

## Authorized release checks

The release process is in [deploy.md](../../deploy.md). These checks require the corresponding release and message-send authorization:

- Open the home page and a deep link on `https://dp.round1.cc`; confirm self-canonical metadata, `hreflang` links for eight languages plus `x-default`, valid structured data, and one visible heading. Repeat on one deep link of each language: `<html lang>`, title, and text match the prefix, and the language switch leads to the same lesson.
- Send HTML and `text/markdown` GET and HEAD requests, plus an unacceptable media type; confirm 200 selections and 406, `Vary: Accept`, alternate/canonical links, and `Content-Signal: search=yes, ai-train=yes, ai-input=yes`.
- Confirm representation-specific ETag/cache isolation. The Worker preserves asset validators; final HTML injection can remove its ETag, while Markdown retains its own validator. Keep established edge injection enabled.
- Alternate representations through the final edge to detect cache crossover. Direct `/_representations/` requests return 404.
- Check final robots for no managed block or `Disallow`, and check sitemap, llms, and route summaries. Repository policy and final edge policy must agree.
- A made-up path returns 404 with `noindex,nofollow` and no canonical.
- Match a synthetic feedback receipt to `feedback_received`, the delivery log, and the destination message. Only confirmed delivery returns `status: delivered`; missing/failed forwarding returns 503/502.
- Confirm a valid same-origin analytics event returns 204 and is logged. Confirm RUM from real navigation; exercise controlled alerts in staging.
- If rate limiting changed, use a disposable source to verify request eleven within 30 minutes returns 429 and `Retry-After`. The built-in limiter is per edge instance.

Record deployment versions, dashboards, account facts, and observation receipts in the operator workspace. Report exactly what was executed, failed, skipped, or left unverified.
