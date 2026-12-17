# Design guide — "sanctuary signal"

Current theme: the holographic sanctuary (docs/design/SIGINAK.md). The earlier "hearth & weave" theme is in docs/design/hearth-and-weave.css.txt; swap it into `app/globals.css` to return to it.

The look is meant to change over time. Everything visual lives in a few places, so a designer, an illustrator or a language community can change it without touching game logic.

| What | Where | How to change |
| --- | --- | --- |
| Colours, radius, fonts | `app/globals.css` (`:root` tokens and `@theme`) | Edit the token values; every component reads them. Dark mode has its own block. |
| Woven pictures | `src/components/art/woven-patterns.ts` | Each picture is a grid of letters, one per knot; letters map to yarn colours in `WOVEN_YARN`. Add a pattern and map an emoji to it in `EMOJI_TO_WOVEN`. |
| Fibre threads, panel edges, corner nodes | `--fibre-band`, `--corner-*`, `.holo-panel` in `app/globals.css` | Small SVGs and gradients; replace freely. |
| Living background | `src/engine/sanctuary-field.ts` (glyphs, speeds, ignite chance) | Pure and seeded; the component only draws it. |
| Age weights | `[data-age=…]` rules in `app/globals.css` | Each age group can change radius, neon colour and fonts. |
| The mark (woven flame) | `src/components/ui/logo.tsx`, `public/icons/` | Replace the pattern or the component; regenerate the icons. |
| Pictures from illustrators | lesson `imageUrl` | A real drawing always wins over a woven picture; `Picture` shows it first. |

## Principles
- Pictures come from the culture of the children, not from stock or generated art. Generated images may be used as mood references only and are never shipped.
- No flags or political symbols in the core; a deployment may add its own.
- Big touch targets (48 px minimum, 64 px in games), readable for 3-year-olds, right-to-left aware.
- Every deployment may override tokens in its own fork; keep the founder attribution.
