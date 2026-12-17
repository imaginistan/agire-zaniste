# Çira — the design language of Agirê Zanistê

This replaces "Sanctuary signal" (SIGINAK.md) and the earlier felt and kilim worlds. The founders
chose it on 13 November 2026 from an interactive prototype (`reference/prototype.html`, design "A ·
Alacakaranlık"). Open that file in a browser before changing anything: it is the reference for
colour, shape, motion and sound.

## The idea

**Fire and light.** The project's name means "the fire of knowledge". A spark is a first word, an
ember is knowledge that was repeated and stayed, a *çira* (lamp) is a community, and lamps joined
together are a constellation. One lamp lights another and loses nothing. No motif belongs to one
people or one craft, so any language community can live in it.

**One sky for every age.** The background is a twilight sky full of the signs of science: planets,
an atom, a DNA helix, a molecule ring, a constellation, formulas drifting upward, a warm beam from
below and a cool one from above. The child grows; the sky stays; the interface in front of it
changes.

## What is gone

- Pixel corners, 3D tiles, slabs, the fibre band and every "arcade" surface (`.pixel-corners`,
  `.tile-3d`, `.slab`, `--corner-*`, `--fibre-band`).
- Woven 12×12 kilim pictures and the kilim look of seals. The seal keeps its function (a pattern
  drawn from a SHA-256) and becomes a **light signature**: an 8×8 grid of lights.
- Emoji anywhere on screen. Pictures are light art (below); icons are the icon set.
- The word "ocak" / "hearth" in the interface. The community unit is **Çira** in every locale
  (it is a name, like the project's name); routes move from `/hearth` to `/cira` with a redirect.
- The near-black ground. The sky is lighter (twilight), on purpose.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--sky` | `#16203A` | page ground (canvas paints `#1B2748` → `#141C33`) |
| `--panel` | `#1E2A4A` | solid surfaces |
| `--panel-a` | `rgba(30,42,74,.9)` | cards over the sky |
| `--line` | `#3A4C7A` | borders, unlit sparks, progress tracks |
| `--text` | `#EEF3FF` | text |
| `--muted` | `#B4C2DD` | secondary text (7.9:1 on `--sky`) |
| `--ember` | `#FF9A52` | primary actions, progress, what is lit |
| `--signal` | `#7DDCFF` | listening, links, the network |
| `--leaf` | `#5BF0B0` | correct, nature |
| `--sun` | `#FFD25A` | the guiding star, highlights |
| `--rose` | `#FF8A7A` | warm picture strokes; never an error colour on its own |
| `--ink` | `#1B1206` | text on ember |
| `--on-signal` | `#0C1830` | text and icons on signal |

Text on a filled ember or signal button uses `--ink` / `--on-signal` (both above 8:1). Never put
`--text` on ember. State is never colour alone: a lit spark is also filled, a correct answer also
gets a ring and a sound.

A **paper mode** exists only for long reading (Academy texts, library books): ground `#F7F5EF`,
text `#1B2030`, the same accents darkened to pass 4.5:1.

## Four interfaces

The interface is chosen by the learner's age group, not by a theme switch.

| Tier | Age group in content | Name (tr) | Rules |
|---|---|---|---|
| Spark | `3-6` | Kıvılcım | No text the child must read. One task per screen. Picture, listen button, picture answers. Targets ≥ 72 px. Progress is five sparks. Radii 28–40 px. Typeface: Nunito 600/800. |
| Road | `7-10` | Işığın yolu | A path of lights; each lesson lights one. Picture plus short text. Streak chip, labelled bottom navigation. Targets ≥ 52 px. Radii 22–26 px. Nunito. |
| Workshop | `11-15` | Atölye | Calm, dense, close to real tools. Review cards, projects, "sign and share". Targets ≥ 44 px. Radii 12–16 px. Typeface: Manrope 500/600/700. |
| Academy | 16+ | Akademi | Reading first. Module pages, reviewer signatures, evidence, paper mode. Manrope for the interface, Source Serif 4 for reading. |

The existing content age groups (`3-6`, `7-10`, `11-15`) stay as they are; moving 81 lessons to new
folders is not worth it. Formulas, hashes and code use JetBrains Mono. Arabic-script locales keep
Vazirmatn. All four families are OFL; self-host them under `public/fonts` (no Google Fonts request
at run time: the wall would block it and it would leak a visit).

## The sky

One `<canvas>` behind the app shell, painted by a pure function of time and size
(see the `frame` function in the prototype).

- Calmer with age: opacity factor 0.9 / 1 / 0.8 / 0.5 for Spark / Road / Workshop / Academy.
- Cheap phones first: cap device pixel ratio at 1.5, aim at 30 fps, pause when the tab is hidden,
  and draw a single still frame when the person prefers reduced motion or data saving is on.
- The sky never carries meaning; it is `aria-hidden`.

## Light art (pictures)

Every picture is drawn "with light": strokes only, no fills, round caps and joins, on a
120 × 120 box, stroke width 5, at most three colours taken from `--rose`, `--sun`, `--leaf`,
`--signal`, `--ember`, `--text` through CSS variables so paper mode and print can recolour them.
A soft glow (`drop-shadow` of the main stroke colour) is added by the component, not baked in.
A picture must be recognisable at 48 px and by a four-year-old: one object, its most typical
silhouette, no perspective tricks, no text. Pictures are keyed by the emoji teachers type, so
existing lessons need no change (`src/components/art/light-art.tsx`). When no picture exists the
component shows a neutral light medallion and the content tooling reports the gap; it never
shows the raw emoji.

## Icons

24 × 24 box, stroke 2, round caps and joins, `currentColor` (`src/components/art/icon.tsx`).
Icon-only buttons always carry an `aria-label` from messages.

## Logo

`reference/logo/mark.svg` — a flame made of ten joined stars with a small flame kept inside it:
the network protects the fire it carries. Use it wherever the logo is small (app icon, favicon,
header).

`reference/logo/seal.svg` — the same flame with a symbol in each star, clockwise from the top:
the guiding star, science, freedom, peace, ecology, knowledge, woman, resistance, uprising,
language. Use it only at 160 px and larger (opening screen, About page, diplomas, posters).

## Sound

The interface has a voice for each tier; all sounds are synthesised on the device (no files, no
network), start only after a tap, and obey a sound switch stored on the device.

| Tier | Wave | Length | Feel |
|---|---|---|---|
| Spark | sine | 0.45 s | soft, round; a four-note rise for "correct" |
| Road | triangle | 0.28 s | brighter, quicker |
| Workshop | square, very quiet | 0.09 s | a tick |
| Academy | sine, very quiet | 0.07 s | almost silent |

A word is never spoken by a voice of another language. If there is no recording (and no voice of
that exact language on the device), the listen button says so and invites a recording; it does
not fall back to a wrong-language robot voice or a beep that pretends to be the word.

## Words

Every string comes from `messages/*.json` in all seven locales. New strings in languages other
than English and Turkish are drafts until a native speaker signs them.
