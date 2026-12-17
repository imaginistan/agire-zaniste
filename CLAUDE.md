# CLAUDE.md — working rules for AI assistants in this repository

Agirê Zanistê is an open-source, decentralised digital school (PWA) for children aged 3–15 who learn stateless or endangered languages. Founded by Esat Kaya & Ahmet Argiş; the attribution is part of the licence.

## Non-negotiable rules
1. **No child data leaves the device.** Progress, names, drafts live in IndexedDB only. Never add analytics, cookies, accounts or server-side storage of learner data.
2. **Every file in `src/`, `app/`, `config/`, `scripts/` starts with the attribution header** (copy it from any file; `npm run check:headers -- --fix` adds it). Never remove or alter it.
3. **No UI text in code.** All strings go through `messages/*.json` and `useT()` / `translatorFor()`. English is the fallback locale.
4. **Code, comments, commits and docs are in English.** Talk to the user in their language.
5. **Game logic lives in `src/engine`** (pure TypeScript, tested with Vitest). Components only render.
6. **Model output is untrusted.** Anything from an LLM is validated with Zod (`parseLesson`) before use.
7. **Name and founders come from `config/project.ts`.** Use `project.name` / `project.founderName` in code; never hard-code them. The project is Agirê Zanistê, founded by Esat Kaya and Ahmet Argiş.
8. **The Charter in GOVERNANCE.md §4 is entrenched.** Never add fees, ads, data collection about children, non-free or non-share-alike licensing, CLAs, or anything that removes pen-name/collective publishing.
9. Commits are signed off (`git commit -s`, DCO).
10. No `TODO`, stubs or empty functions. Anything not fully possible gets a working, labelled fallback.

## Commands
- `npm run dev` — dev server · `npm run build` — production build (runs content validation + index first)
- `npm run typecheck` — `next typegen && tsc --noEmit` · `npm run lint` — ESLint (React Compiler rules on)
- `npm run test` — Vitest (engine, credentials, parser) · `npm run ci` — everything
- `npm run validate:content` / `content:index` / `content:schema` — content tooling
- `npm run check:headers` · `npm run check:credits` (third-party files vs `CREDITS.json`, see docs/ADDING_ASSETS.md) · `npm run check:charter` (the eight Charter commitments as far as a machine can read them, docs/CHARTER_CHECKS.md; never weaken a check) · `npm run rename-project -- "Name" slug` · `npm run keys:generate`

## Map
- `app/[locale]/…` routes (root layout sets `<html lang dir>`); `app/(bare)/` = `/verify`, `/offline`
- `app/api/studio/{generate,publish,status}`, `app/api/credentials/sign`, `app/content/[...path]`, `app/.well-known/issuer.json`
- `src/engine` state machine · `src/components/games` renderers · `src/components/studio` teacher assistant · `src/components/diploma`
- `src/credentials` Open Badges 3.0 + Ed25519 · `src/lib/llm` provider-agnostic LLM (server providers, `local-ai.ts` for the teacher's own endpoint / WebLLM, shared `lesson-from-model.ts`) · `src/lib/lexicon` offline lexicon (`content/lexicon.json`, `findWord` for running text) · `src/components/library` + `src/content/library.ts` living library (books in `content/library/<language>/`) · `src/components/tv` + `src/content/tv.ts` Agirê TV (videos in `content/tv/`, see docs/ADDING_VIDEOS.md) · `src/components/media-studio` + `src/engine/animation.ts` media studio · `src/components/lab` + `src/engine/lab` physics lab (Matter.js) · `src/components/game-maker` + `src/engine/blocks` block-coding game studio · `content/tracks/` + `src/content/tracks.ts` learning tracks (AI education at `/[locale]/ai`, see docs/AI_CURRICULUM.md) · `src/lib/github` Octokit PR · `src/lib/audio` player/recorder · `src/lib/storage` IndexedDB
- `content/` lessons (`<language>/<id>.json`, each with a `level` 1–3), `languages.json`, `curriculum/`, generated `index.json`
- `docs/DECISIONS.md` explains every dependency and non-obvious choice — append there when you add one.

## Next.js note
This repo uses Next.js 16 (App Router, Turbopack, `cacheComponents: false`). `params` and `searchParams` are Promises; use the generated `PageProps<'/route'>` / `RouteContext<'/route'>` types; `proxy.ts` replaces `middleware.ts`. Read `node_modules/next/dist/docs/` before relying on memory.

## Skills
`.claude/skills/add-lesson`, `.claude/skills/add-language`, `.claude/skills/release-check` hold the step-by-step procedures. Invoke with `/add-lesson`, `/add-language`, `/release-check`.
