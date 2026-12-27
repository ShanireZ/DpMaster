---
type: Engineering Contract
title: Content Authoring Contract
description: How to maintain DpMaster type pages, examples, formulas, code, and registration.
tags: [content, authoring, lessons]
status: stable
generated: { by: openai/codex, at: 2026-10-28T05:02:08.368Z }
sources:
  - resource: ../../site/src/content/a/Knapsack01.tsx
  - resource: ../../site/src/content/a/KnapsackComplete.tsx
  - resource: ../../site/src/components/ui/ProblemBits.tsx
  - resource: ../../site/src/components/ui/CodeBlock.tsx
---

# Golden Flow

Each DP type page should follow this teaching sequence:

1. Scenario introduction with a concrete small input and a figure.
2. State definition and transition derivation.
3. Hand calculation using the same small input.
4. Editable visualization.
5. Deeper contrast, optimization, or common trap.
6. 2-3 examples.
7. 3 exercises where the native problem pool supports it.
8. Previous/next navigation.

The A/01 and A/complete knapsack pages are the strongest current templates.

# Minimum Page Shape

A mature type page should usually have:

* 6-8 `section.lesson` blocks.
* At least 3 on-brand figures when the topic allows it.
* At least 1 editable demo.
* At least one key-idea info box and a common-traps box where applicable.
* 2-3 example cards and practice entries.
* Cross-links to nearby families/types when a concept is reused.

# Components

Use existing UI components and classes:

* `section.lesson` and `h2.section-title`; `h3.subsection-title` inside a section.
* `.prose` for readable lesson text.
* `figure.figure` with a live `Diagram` around an SVG illustration, which stays as the fallback. The caption, the diagram, and its `label` must state the same numbers.
* `.steps` and `.step` for hand calculation.
* `<InfoBox kind="key|warn">`.
* `<ExampleCard>`, `<Field>`, and `<Exercise>`.
* `<CodeBlock code={...} luogu="Pxxxx" />`.
* `<M>` and `<MB>` for formulas.

# C++ Style

Example code must follow ShanireZ OJ style:

* Allman braces.
* 4-space indentation.
* 1-based indexing where natural for OI-style problems.
* Explicit `long long` when values can exceed `int`.
* `endl` in examples where it matches the established style.
* Short Simplified Chinese comments on genuinely important lines; each one is translated for the other languages.

# Registration Checklist

When adding or changing a type:

1. Place the lesson implementation under `site/src/content/<part>/`.
2. Register its metadata and literal lazy import once in `site/src/data/catalog.ts`.
3. Give the lesson a question and a direct answer in `site/src/data/editorial.ts`. The answer opens the page and is the description that search results and AI answers quote, so it must stand alone in 40–120 characters.
4. Keep example/exercise metadata as literal props on lesson `ExampleCard` / `Exercise` entries.
5. Run `pnpm content:generate` to refresh generated `site/src/data/problems.ts`.
6. Give every `CODE_*` program 3–6 input/output cases in `site/scripts/cpp-samples/<part>.json`. The outputs come from an independent brute force, not from the program itself. `pnpm test` compiles and runs them wherever `g++` is installed.
7. Translate the new or changed text into every catalog ([internationalization](internationalization.md)).
8. Add or update any demo solvers under `site/src/components/demos/<topic>/`, and the page top and diagrams under `site/src/components/stage/lessons/<part>/` (see the [visualization engine contract](visualization-engine.md#diagrams)).
9. Run `pnpm verify` from `site/`.

# Lesson Hero Art

Upgraded families register one lazy art module in `site/src/components/art/familyArtRegistry.ts`. The catalog remains the sole source for family and lesson identity; the art registry must not copy titles, slugs, descriptions, or ordering. Each module supplies a category hero, a same-motif journey wireframe, and a `640 × 390` semantic lesson plate selected by the catalog slug. All ready families have their own module; `PartGlyph` is a defensive unknown-family fallback.
