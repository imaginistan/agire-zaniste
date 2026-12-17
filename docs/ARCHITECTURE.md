# Architecture

## Goals

1. Runs on any phone without an app store, and keeps working offline.
2. Code and curriculum are decoupled: a language community never touches TypeScript to add lessons.
3. No child data leaves the device.
4. Any community can run its own deployment and issue its own diplomas.

## Layers

```
┌────────────────────────── Browser (PWA) ──────────────────────────┐
│ app/[locale]/*           React Server Components + client islands  │
│ src/components/games     renderers for vocabulary / story / logic  │
│ src/engine               pure reducer: session, scoring, progress  │
│ src/lib/storage          IndexedDB (idb-keyval): progress, drafts, │
│                          settings, "saved for offline" list        │
│ public/sw.js             caches shell, pages, /content/**          │
└───────────────────────────────┬────────────────────────────────────┘
                                │ fetch (same origin only)
┌───────────────────────────────▼────────────────────────────────────┐
│ app/content/[...path]    serves content/** (lessons, audio, images) │
│ app/api/studio/generate  LLM → Zod-validated lesson (or structured) │
│ app/api/studio/publish   Octokit → branch + commit + pull request   │
│ app/api/credentials/sign Ed25519 signature over a name-free payload │
│ app/.well-known/issuer.json public issuer profile + public key      │
└────────────────────────────────────────────────────────────────────┘
```

## Data flow

**Playing a lesson.** The lesson page is statically generated for every `(locale, language, lessonId)` from `content/index.json` (built by `scripts/build-content-index.ts`). The page reads the lesson JSON at build time and hands it to `GamePlayer`, a client component that drives `src/engine` with `useReducer`. On completion `recordSession` merges the result into IndexedDB. "Save for offline" fetches the page, the lesson JSON and its media into the `<slug>-content-v1` cache that the service worker reads.

**Teacher studio.** `StudioPanel` keeps a draft (lesson + chat) in IndexedDB. Each message is posted to `/api/studio/generate`; `generateLesson` calls the configured provider with `src/lib/llm/prompts/lesson-generator.ts` (the same prompt the teacher's local AI uses in the browser, see `src/lib/llm/local-ai.ts`), validates the JSON with Zod, retries once with the errors, and otherwise returns them so the teacher can edit the JSON directly. Without a provider the deterministic `structured-parser` builds the lesson. Recordings are `MediaRecorder` blobs kept as data URIs in the draft (`audioData`). `packageLesson` moves them to files under `content/audio/<language>/<lessonId>/` and rewrites `audioUrl`; `publishLesson` turns the package into one commit on a new branch and opens the PR. Without `GITHUB_TOKEN` the same package becomes a zip in the browser.

**Diplomas.** `moduleCompletion` compares `content/curriculum/<language>.json` with the progress records. `buildCredential` creates an Open Badges 3.0 `OpenBadgeCredential` whose subject is `urn:sha256:<salt + normalised name>`; the name itself never enters the credential. `/api/credentials/sign` adds an `Ed25519Signature2020` proof when the deployment has a key. The credential plus the name are deflate-compressed into the URL fragment of `/verify#c=…`, encoded as a QR code and printed. `/verify` recomputes the fingerprint, fetches the issuer's public key and checks the signature — no database anywhere.

**The living record.** `/[locale]/record` collects, on the device, what the other stores already hold (progress, garden, posters, drafts, contributions, narration, the Academy) into an append-only, hash-linked log signed by the person's own key (`src/engine/record`, `src/lib/storage/record-store.ts`). A chosen selection is shared as a signed file or a `/verify#r=…` link and checked in the browser; no server is involved. See decision 64 in `docs/DECISIONS.md`.

## Content model

- `content/languages.json` — registry (code, BCP-47, script, direction, stewards).
- `content/lessons/<language>/<id>.json` — one lesson (with a `level`, 1 to 3; docs/DECISIONS.md #69), validated by `src/content/schema/lesson.schema.ts` (JSON Schema export in `content/schema/`).
- `content/curriculum/<language>.json` — which lessons form each level's module, with a provisional CEFR mapping.
- `content/index.json` — generated; the only thing the app reads at runtime to list lessons.

## i18n

UI locales (`src/i18n/config.ts`) are independent from content languages. Messages are flat JSON with English fallback. The root layout lives at `app/[locale]/layout.tsx` and sets `<html lang dir>`; `/verify` and `/offline` use a second root layout under `app/(bare)/` because they must be short, locale-less URLs.

## Build and checks

`npm run ci` = headers → content validation → index → typegen + tsc → eslint → vitest → next build. See `docs/DECISIONS.md` for the choices behind the stack.
