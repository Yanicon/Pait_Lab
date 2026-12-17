# PAIT Lab UI · Astryx Neutral

PAIT Lab uses the built **Neutral** theme from Astryx, in light mode. The shared UI is not a second theme: `src/styles/tokens.css` adapts Astryx's public tokens for bespoke gameplay and teaching interfaces. `src/astryx-themes.ts` is CLI-generated; don't edit it by hand. The project uses npm; run it on Node 22.13+.

## Compose first

| UI role | Preferred primitive | Notes |
| --- | --- | --- |
| Main action, secondary actions, destructive actions | Astryx Button | Expose a clear name; minimum target 44 CSS px in standard chrome; split or reflow rather than hiding text. |
| Profile form | TextInput, Dialog | Keep visible labels and semantic error messages. Preserve Escape, submit and returned focus. |
| Lesson, activity, and result grouping | Card, Heading, Stack | Use heading levels in order. Don't put a card around every row. |
| Actual progress and status | ProgressBar, Badge | Include an accessible name and visible meaning; do not rely on color alone. |
| App-specific tabs, canvases, and HUD | Semantic native markup or an Astryx component | Native pointer/canvas behavior may need a small local adapter. Use the same public UI tokens. |

Use `--ui-paper / --ui-surface / --ui-well` for the page, primary panels, and inset areas. `--ui-line` separates static areas; `--ui-edge` is for interactive boundaries where sufficient. Focus uses `--ui-focus`. `--ui-card / --ui-control / --ui-tag` map to Astryx container/element/inner radii. `--sp-*` maps common gaps to growth steps; don’t introduce one-off spacing for each page. Layout can adapt at smaller widths; illustrate deliberate exceptions rather than relaxing everything globally.

## Surface and control rules

- A large independent panel uses a 32 px radius. Every inset UI surface uses `max(16px, outer surface radius − actual padding)`. Derive the number from the nearest painted container, not from an unpainted layout wrapper; for asymmetric padding use the smaller inset shared by the affected corners. Apply the rule to controls, cards and menu rows, not circles, glyphs, progress marks or explicitly animated teaching geometry.
- Leave at least 4 px between adjacent interactive surfaces, including current and hovered rows of the lesson outline. Use at least 20 px of padding on all sides of lesson prose panels; labels inside controls keep their own control padding.
- Control labels use 15 px regular, caption and secondary numeric values 13 px regular; use tabular figures for readouts. Use surface fill to identify an active control or navigation link, not weight, underlining or a border on a selected segment.
- On devices that support hover, hide interactive borders by making their color transparent, not by removing their width. Keep keyboard focus indications intact, and keep native forced-color state cues.

Lesson subjects (such as a comparison showing bad and good motion), course artwork, map materials, and game targets are content. Keep authored colors there; do not reuse them for interface chrome. Three.js remains exclusive to the central plaza. Neither the empty course nor a game pane should create a new application route or navigation item without purpose.

## Check a change

1. Read `AGENTS.md` and the [local visual-audit skill](design/pait-visual-audit/SKILL.md).
2. Query the pinned CLI for any Astryx component you want to add, e.g. `npx @astryxdesign/cli component Button`.
3. Build and verify actual output: `npm run build` then `npx @astryxdesign/cli doctor --built dist`.
4. Check the real flows, not a component-only sandbox. For functional QA, see [PAIT-LAB-RECHECK.md](PAIT-LAB-RECHECK.md).
