---
type: Engineering Contract
title: Visualization Engine Contract
description: Shared DpMaster DP visualization model and demo behavior contract.
tags: [engineering, visualization, dp-engine]
status: stable
generated: { by: openai/codex, at: 2026-07-31T15:32:38+08:00 }
sources:
  - resource: ../../site/src/components/dp-engine/types.ts
  - resource: ../../site/src/components/dp-engine/DPViz.tsx
  - resource: ../../site/src/components/dp-engine/playback/
  - resource: ../../site/src/components/stage/
  - resource: ../../site/src/algorithms/
  - resource: ../../site/src/components/demos/
---

# Purpose

The DP visualization engine lets lessons show how a state table, array, tree, or bitmask evolves step by step. It keeps algorithm solving separate from rendering.

# Model Contract

Each demo should compute a `VizModel` with `frames[]`. Frames describe the current values, active state, dependency arrows, semantic cell states, formula text, and caption. The UI consumes the model and handles playback.

`VizModel` is a teaching projection, not an algorithm-result Interface. Games, tests, answer readouts, and other non-teaching callers use the typed result Modules under `site/src/algorithms/`. A migrated algorithm has one internal transition Implementation with an event sink: the result path ignores events, while its teaching Adapter records UI-neutral events and turns them into frames.

The algorithm and teaching Adapter should be deterministic for the same input. Editable inputs should regenerate the model and remount or reset the visualizer so learners can replay the new computation from the beginning.

# Supported Carriers

The engine and surrounding demos support:

* One-dimensional arrays.
* Two-dimensional tables.
* Tree-like views for tree DP and rerooting.
* Bitmask grids and set states.

# Stages

A stage draws the current frame as a Three.js scene. `StageTable` covers tables and arrays and can place the problem's own objects beside the table through a frame's `prop` (`StageProp` in `stageTypes.ts`: packs, tracks, maps, bars, and so on). `StageFigure` wraps the SVG carriers (trees, boards, grids), and `HeroStage` covers page tops. All live in `site/src/components/stage/`.

* **Same data.** A stage reads the same model and frame as its table or SVG and never computes answers. Pure projections (`tableModel.ts`, `treeModel.ts`) are unit-tested without WebGL.
* **Real content stays in the DOM.** The `<table>` or SVG remains for assistive technology while the stage is ready, becomes visible through 「查看数据表」, and is what everyone sees when the stage is pending or failed. Formulas, captions, and controls are always web text.
* **One renderer per page.** `runtime.ts` owns a single hidden WebGL context and copies each view into its own 2D canvas, so many stages do not exhaust the browser's context limit. It requests frames only for views that are on screen and moving. A scene's `tick` returns `'idle'` when only its resting sway is left, and those frames are capped at 30 per second; after 20 seconds without input the scene rests until the next pointer, key, or frame change.
* **Late start.** `three` is reached only through literal dynamic imports and must not enter a route's initial chunk or the SSR bundle. `StageCanvas` waits for the load event and an idle moment first, because creating the first WebGL context can block the main thread for hundreds of milliseconds, and for seconds in some WebKit environments. Stages mount one after another instead of all at once.
* **No stall on first draw.** `runtime.ts` compiles a view's shaders with `compileAsync` and skips the view until they are ready; shader error checks run only in development.
* **Status.** `data-stage` is `pending`, `ready`, or `failed`. A lost context moves to `failed` and a restored one back to `ready`.
* **Pointer.** Hover shows a cell's sources, click returns to the step that wrote it, and horizontal drag scrolls or turns. Everything a pointer can do is also reachable through the playback controls or the data table.
* **Colour.** State colours come from the `--viz-*` roles through `stateColor` in `kit.ts` and repaint on theme change; family colours never stand in for a state.

# Diagrams

`Diagram` in `site/src/components/stage/diagrams/` turns an article figure into a scene. The first seven lessons keep their node lists in `diagramNodes.ts` and builders in `scenes<Family>.ts`. Every other lesson has two files under `stage/lessons/<family>/`: `<slug>.nodes.ts` holds the data and node lists for the page top and all figures, and `<slug>.ts` builds them with `lesson()`. Register the lesson once in `lessons/index.ts`; its figures are then `<family>/<slug>/<name>`, and the unit and browser tests pick them up from the folder.

* **Text stays web text.** Labels come from each node's `tag` and follow the piece on every drawn frame. `layoutTags.ts` keeps the stated side when it fits and otherwise picks the side with the least overlap, always inside the frame.
* **Numbers are checked.** Values come from the public solvers, or are tested against them when the caption fixes a particular answer.
* **Once, when read.** The scene starts when more than half of it is visible, plays once, and rests. Only the corner button replays it.
* **Description.** `label` names the figure for assistive technology and is projected into the Markdown representation with the caption.
* **Framing.** `hero()` fits the camera to the pieces and reserves `room` in pixels for labels; do not tune cameras by hand per width.

# Interaction Contract

Frame-based visualizations use the single `StepPlayer` Interface and `PlaybackControls` Adapter under `site/src/components/dp-engine/playback/`. Pure state helpers clamp empty, single-frame, and out-of-range tracks; the hook owns timing, replay-at-end, speed, pause-on-track-change, and timer cleanup.

Both visual layouts expose the same controls:

* Reset, previous, play/pause, and next.
* Scrub/progress control with the current and total frame count.
* `0.5×`, `1×`, and `2×` speed control.
* Highlighting for current state, dependency source, chosen transition, settled state, and invalid/unreachable state.
* Formula and caption synchronized with the current frame.

`full` is the roomier table layout used by `DPViz`; `compact` is used by tree, board, set, and reroot carriers. The visual density may differ, but control order and meaning do not. A focused control group supports `Home` for reset, `ArrowLeft` for previous, `Space` for play/pause, and `ArrowRight` for next. Native input/editable targets keep their own keyboard behavior, and status changes are announced through a polite live region.

# Authoring Guidance

Prefer small default examples that fit on laptop screens. Keep input editing bounded so the model remains readable and fast. If a topic needs a richer specialized view, keep its teaching Adapter local to `site/src/components/demos/<topic>/` and still reuse `DPViz` where practical. Do not put HTML, colors, KaTeX, or `VizModel` into a public algorithm result.

Specialized interactions that are not a finite frame track (for example editable geometry or continuous topic-specific animation) are not forced into `StepPlayer`. If such a view later adopts a frame model, it must use the shared playback Interface instead of adding another transport bar.

# Demo Console

Every demo uses `DemoConsole` in `site/src/components/demos/console/`: the stage stays in view beside its parameters, and modes, examples, random input, and restore sit in one bar. Parameters are changed on fields that show the problem's own shape. On narrow screens they open in a sheet that leaves the stage visible.

* **Examples.** Each demo offers a few named examples that show different outcomes, including one that fails or surprises when the problem has one.
* **Refusals.** A value that does not fit keeps the last valid one and says why next to the field.
* **Selection.** Selecting a parameter marks its piece on the stage, and clicking the piece selects the parameter.
* **Result.** `.demo-console__result` states the answer for the current input in words, from the public solver.

Topic CSS must not import another topic's stylesheet. Wide state tables scroll inside `.dpviz__scroll`; the lesson page itself must not overflow horizontally. Stages use one order at every width: picture, playback controls, explanation.
