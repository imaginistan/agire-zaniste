# Kök: the look of the school

Kök ("root") replaces the twilight sky of Çira. The school is drawn as a tree on paper: light by day, deep night by dark, with a different ink for each season. It arrives in phases; this file describes what is in the repository now.

## Where the colours come from

One study of a tree under a sky gives every colour:

- the sky by sun elevation (five stops from zenith to horizon),
- three live inks for each of the four seasons, by day and by night,
- the trunk ink, the soil, the pale root (bone) and the ember,
- one hue for each verb of the school: Learn, Make, Share, Teach, Develop, and the fig of a step that gives form.

`src/engine/kok/tokens.ts` derives the interface colours from these tables and moves each text colour away from its grounds until it reaches the contrast it needs (body ink 12:1, secondary ink 7:1, quiet ink and coloured text at least 4.6:1, shapes 3.2:1). A season can therefore never make text unreadable; `src/engine/__tests__/kok-tokens.test.ts` checks every season in both schemes.

## How they reach the page

- `npm run kok:tokens` writes `app/kok-tokens.css` from the engine. The file is committed; a unit test fails when it no longer matches the engine.
- Tokens are named `--k-…` (`--k-paper`, `--k-surf`, `--k-ink`, `--k-ember`, `--k-v-learn` …).
- The season is `data-season` on the root element (`spring`, `summer`, `autumn`, `winter`); without it the page is in autumn.
- The scheme follows the device. `data-scheme="light"` or `"dark"` on the root element overrides it.
- `app/globals.css` maps the names components already use (`--sky`, `--panel`, `--text`, `--muted`, `--ember`, `--signal` …) onto the Kök tokens, so existing screens change together without being rewritten.

## What changed for the old sky

The full-screen sky canvas is no longer rendered behind the pages; the ground is the paper. The text halo that protected headings from the sky is gone with it. Paper mode for long reading is unchanged.

## One shell, one interface

Every inner page has the same frame as the study: the top bar (mark and name back to the entrance, the five gates on wide screens, language, profile), a trail naming the gate the page belongs to, the footer, and the bottom bar of gates on phones. There is one interface for every person; nothing asks an age. Lessons are one list per language, grouped by subject, with the stored folder shown only as a level number.

## Phases

1. Foundations: tokens, grounds, shell (this document).
2. The entrance: the tree with five gates, and the language entrance.
3. A page for each gate.
4. The learning record as a tree.
5. Removal of the remaining sky code, test and accessibility sweep.
