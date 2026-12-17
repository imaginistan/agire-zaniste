---
name: release-check
description: Run the full definition-of-done checklist before a release or before declaring work finished — headers, content validation, typecheck, lint, tests, build, placeholder audit, metadata sync. Use when asked to check, verify, release, or finish.
---

# Release check

Run every step; stop and fix at the first failure.

1. `npm run check:headers` — every source file carries the attribution header.
2. `npm run validate:content && npm run content:index` — content valid, index fresh (commit `content/index.json`).
3. `npm run typecheck` — `next typegen && tsc --noEmit`.
4. `npm run lint` — zero errors (React Compiler rules included).
5. `npm run test` — Vitest green.
6. `npm run build` — production build; confirm all lesson pages are listed as static (●).
7. **Placeholder audit**: `grep -rn "TODO\|FIXME" src app scripts config` must be empty. `Agirê Zanistê` may appear only in `config/project.ts`, headers and static metadata/docs.
8. **UI text audit**: `grep -rn "\"[A-Z][a-z]\+ [a-z]\+" src/components app --include=*.tsx | grep -v "t(\|aria-\|className"` and check nothing user-visible is hard-coded.
9. **Metadata sync** (releases only): same `version` and date in `package.json`, `CITATION.cff`, `.zenodo.json`, `codemeta.json`; update `docs/DECISIONS.md` for any new dependency.
10. **Smoke test**: `npm run start` and open `/`, a lesson page, `/tr/studio`, `/tr/diploma`, `/verify`, `/.well-known/issuer.json`, `/manifest.webmanifest`, `/sw.js` — all 200 (`/` redirects). If Playwright browsers are installed, `npm run test:e2e`.
11. Report: what passed, what is a fallback (no LLM key, no GitHub token, no issuer key), and what native speakers still need to review.
