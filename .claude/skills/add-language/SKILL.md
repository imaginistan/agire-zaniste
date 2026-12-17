---
name: add-language
description: Register a new content language (registry entry, optional UI messages, lessons folder, curriculum) and wire it into the i18n config. Use when asked to add, support or onboard a new language or dialect.
---

# Add a language

Follow `docs/ADDING_A_LANGUAGE.md`; the steps in order:

1. **Registry** — append to `content/languages.json`: `code` (lowercase, dashes), `bcp47`, `name` (endonym), `englishName`, `script` (`Latn`|`Arab`|`Cyrl`|`Other`), `dir` (`rtl` for Arabic script), `stewards` (GitHub handles of native speakers), `speechLang`.
2. **UI messages (optional)** — copy `messages/en.json` to `messages/<code>.json`, translate what the user provides, keep the `_meta.needsReview` line. Then add the code to `UI_LOCALES` and `LOCALE_META` in `src/i18n/config.ts` and import the file in `src/i18n/messages.ts`.
2b. **Lexicon** — add the language's words to `content/lexicon.json` (`words["<code>"]`, category `labels["<code>"]`) only from what a native speaker provides; the garden and tap-a-word use them. If the language is also a UI locale, its words are the meanings shown to children reading that interface.
3. **Content** — create `content/lessons/<code>/` with at least one lesson (use `/add-lesson`) and `content/curriculum/<code>.json` (title per level `"1"`, `"2"`, `"3"`, `lessonIds`, `cefr: { targetCode, provisional: true }`; `{"language": "<code>", "levels": {}}` before there are lessons — the app then shows an honest empty state).
4. **Check** — `npm run validate:content && npm run content:index && npm run typecheck && npm run build`. RTL languages: open a page and confirm `<html dir="rtl">` renders correctly.
5. **Docs** — mention the language in `README.md` only if the user asks; list the stewards in the pull request description.
