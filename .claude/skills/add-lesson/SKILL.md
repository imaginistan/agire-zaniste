---
name: add-lesson
description: Write, validate and index a new lesson JSON file under content/lessons for a given language, level and type. Use when asked to add, create or import a lesson, vocabulary set, story or logic puzzle into the content folder.
---

# Add a lesson

1. **Collect** from the user: content language code (must exist in `content/languages.json`), level (`1`, `2`, `3`), lesson type (`vocabulary`, `story`, `logic`), title, and the actual words / sentences / puzzles **in the user's own spelling**. Never invent vocabulary in the target language; ask for anything missing.
2. **Write** `content/lessons/<language>/<id>.json` following `content/schema/lesson.schema.json` and the examples next to it:
   - `id` kebab-case, unique within the language; file name = `<id>.json`.
   - `schemaVersion: "1.0"`, `license: "CC-BY-SA-4.0"`, `version: 1`, `createdAt: today`, `needsReview: true`.
   - `contributor.name` = the user's name (or "Teacher").
   - Every prompt/option/page gets `"audioUrl": null` (recordings are added later in the studio). Use `emoji` for pictures when there is no image file.
   - vocabulary/logic cards: 2–4 `options` + `correctOptionId`; story: reading cards with `storyPages`, then 1–3 question cards. level 1: 4–8 cards, tap-only; level 2: 5–10; level 3: 5–12.
3. **Curriculum**: if the lesson belongs to a module, add its id to `content/curriculum/<language>.json` under its level.
4. **Validate and index**: run `npm run validate:content && npm run content:index`. Fix every reported problem.
5. **Report** the file path, card count and the review note (a native speaker must review before classroom use).
