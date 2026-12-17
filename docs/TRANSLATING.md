# Translating and reviewing the interface

Agirê Zanistê is meant to be shaped by its language communities. Linguists, teachers and native speakers can improve every word of the interface without writing code.

## Where the words live
- `messages/<locale>.json`: one file per interface language (`ku-kurmanji`, `ku-sorani`, `ku-zazaki`, `tr`, `ar`, `fa`, `en`). Each line is `"key": "text"`.
- English (`en.json`) is the reference. Missing keys fall back to English, so a partial translation never breaks the app.
- Lesson content (words, stories, songs) lives in `content/lessons/` and is reviewed separately by language stewards (GOVERNANCE.md §1).

## Machine-drafted translations
Some files were drafted with an AI assistant so that every screen works in every language from the start. They are marked at the top:

```json
"_meta.needsReview": "true — machine-drafted …"
```

When a native speaker has reviewed a file, they change that line to `"false"` (or remove it) in the same pull request.

## Rules for translators
1. Keep placeholders exactly as they are: `{count}`, `{name}`, `{woven}`, `{recorded}` …
2. Keep `\n` line breaks and emoji.
3. In `studio.help.*` keep the symbols `=`, `|`, `?`, `:` and `,` where they are: the studio reads them to build lessons.
4. Keep technical names (JSON, ORCID, DOI, CC BY-SA, DCO, GitHub) unless your community has a settled term.
5. Write for a teacher in a village and a child of six: short, warm, clear.
6. Dialect and orthography choices belong to the language community; a language council (GOVERNANCE.md §1) can set a style guide for its files.

## How to send a change
- Without GitHub: send the corrected lines to the project by e-mail or message; a maintainer opens the pull request in your name (or under a pen name / the collective, as you choose).
- With GitHub: edit the file on github.com, sign off the commit (CONTRIBUTING.md), open a pull request. A language steward approves it.

Translators are contributors like teachers and developers: they keep their copyright, may stay anonymous, and count as voters after a year and three accepted contributions (GOVERNANCE.md §5).
