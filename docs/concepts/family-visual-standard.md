---
type: Design Standard
title: DP Family Visual Standard
description: Durable visual contract for A–G family heroes, course journeys, and lesson semantic plates.
tags: [design, family-art, polygon, accessibility]
status: stable
generated: { by: openai/codex, at: 2026-10-28T05:02:08.368Z }
sources:
  - resource: ../../site/src/components/art/
  - resource: ../../site/src/components/stage/
---

# Family visual standard

Warm Ink and [tokens.css](../../site/src/styles/tokens.css) govern the visual system. The catalog alone owns lesson titles, slugs, order, and content. Family art explains a state, transition, constraint, or boundary.

## Three art slots

Every family implements `HeroArt`, `JourneyArt`, and `LessonPlate` through the lazy family-art registry:

- Hero: transparent polygon sculpture; decorative, with empty alt text and `aria-hidden`. A Three.js scene takes its place once ready (see [Live heroes](#live-heroes)).
- Journey: deterministic SVG/CSS structure connecting real lesson links. Link labels, numbers, summaries, and actions remain DOM.
- Lesson plate: a unique semantic composition per slug, with an accessible name explaining its state or transition.

Keep shared geometry, lighting direction, detail density, fine engineering lines, soft ground shadows, and transparent edges. Light and dark themes use identical geometry and information. Family identity tokens never replace the cross-family `--viz-current/source/chosen/settled/invalid` roles.

## Live heroes

The home hero, all seven family heroes, and the page tops registered in [heroScenes.ts](../../site/src/components/stage/heroScenes.ts) are Three.js scenes. Lessons outside that registry keep their plate.

- The page starts without the original picture and the scene builds itself from an empty stage. The picture is downloaded only when WebGL is unavailable or the context is lost.
- A scene shows the family's own state, transition, or boundary, and its pose depends only on progress from 0 to 1. Replay, reduced motion, and screenshots therefore share one end state.
- Every selectable piece is a `StageNode` in [heroNodes.ts](../../site/src/components/stage/heroNodes.ts), with values taken from the solvers. Selecting one lights its sources and opens a card beside it; following a source selects that piece. Only the corner button replays.
- Horizontal drag turns; vertical gestures and the wheel stay with the page. Reduced motion shows the finished pose and holds it still.
- Scenes contain no lesson titles, formulas, or explanations. A lesson scene carries the same accessible description as the plate it replaces.

The home categories reuse the family scenes. Selecting a piece never leaves the page; each category and lesson has its own link.

## Material and composition

- Build recognizable, crafted objects: brass-bound boards, stone pedestals, turned chessmen, cut crystals. Give each material its own grain and edge wear through `craft.ts` and `scenes/joinery.ts`.
- Trees show bark, branching, and roots without foliage. Decoration that does not carry a state, value, or transition is clutter.
- Size, height, and count encode data. When a stack has four slabs, the weight is four.

## Assets and responsive composition

Keep high-resolution sources separate from compressed production AVIF. Artwork contains no lesson titles, formulas, numbers, or explanatory labels; DOM supplies meaning. Atlas cells use 3:2 viewports with about 6% silhouette safety space and optical centering based on visible bounds. Unused cells stay empty.

| Family | Material and spatial grammar | Atlas |
|---|---|---|
| C Interval | Terracotta endpoints, nested arches, splits | 3×2; last cell empty |
| D Matrix | Olivine planes, hinges, transformation axes | 2×1 |
| E Reroot | Muted amethyst root stations, orbit, two-way flow | 2×2 |
| F Tree | Ochre mineral subtree containers, upward aggregation | 3×2; last cell empty |
| G Bitmask | Rose-quartz sparse states, legal edges, contour | 3×2; last cell empty |

Journey art and lesson links share one composition. Below 900px, use two-column document flow; below 700px, use one column. Hide secondary structure on narrow screens while retaining complete titles, summaries, sequence, and actions. Do not crop meaningful endpoints or force page-level horizontal scrolling.

The family specifications link to desktop light/dark and mobile concept references. These are design comparisons; existing Chinese labels are product-content examples. Production rendering stays in the art modules and semantic DOM.

## Lesson instruments

All 37 ready lessons use `data-demo-standard="instrument"` and `data-demo-intensity="enhanced"`, with at least one real editable demo. Use the catalog scope rather than a second lesson allowlist.

Existing `.demo` layouts share the vertical instrument rail, sequential numbering, engineering grid, focus treatment, and 44×44px touch targets. New work uses `DemoWorkbench`, `InstrumentRail`, `DemoTableViewport`, `DemoDetailSwitch`, and `VizStateRole`. Reuse shared playback through these primitives.

A lesson's first real demo opens with one of two things, never both:

- A live stage driven by the current playback frame, following the [visualization engine contract](../engineering/visualization-engine.md#stages). Stage demos have no separate decorative picture.
- For lessons without a stage, a decorative `DemoSculptureHero` asset of its own. Keep empty alt text and `aria-hidden`; exclude controls, embedded SVG, and coupling to parameters, solver results, or playback frames. Do not reuse another lesson's art or bake dynamic state into the picture.

Large tables scroll inside their own viewport. Mobile layouts preserve the main algorithm structure and rearrange controls, tables, and explanation. State roles need a second channel beyond color: outline, symbol, pattern, or line style. Reduced motion changes presentation, never steps or results.

## Article diagrams

The sample lessons' figures use the `Diagram` component: a small scene, web text pinned to its pieces, and the existing caption. The line drawing passed as its child is the fallback without WebGL. See the [visualization engine contract](../engineering/visualization-engine.md#diagrams).

## Acceptance

Check light/dark and reduced motion, plus 1600×1000, 1440×900, 1024px, 820px, and 390×844 layouts. Require no page overflow, one family hero, a same-motif journey, a unique accessible lesson plate per ready slug, no production `PartGlyph` fallback, and, per lesson, either a live stage or one independent static demo hero. Check stages and live heroes with WebGL, without WebGL, and after a lost context. The current route loads only its own family art module/assets.

Asset limits remain 760 KB per file and 80 KB per CSS file; the total build budget is enforced by [check-assets.mts](../../site/scripts/check-assets.mts). Optimize assets rather than increasing limits.
