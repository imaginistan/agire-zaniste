# Adding a language

Three steps. No TypeScript needed.

## 1. Register the language

Add an entry to `content/languages.json`:

```json
{
  "code": "xx-myvariety",
  "bcp47": "xx",
  "name": "Name in the language itself",
  "englishName": "Name in English",
  "script": "Latn",
  "dir": "ltr",
  "stewards": ["github-handle-of-a-native-speaker"],
  "speechLang": "xx"
}
```

- `code` is the folder name; lowercase letters, digits and dashes.
- `script` is `Latn`, `Arab`, `Cyrl` or `Other`; `dir` is `rtl` for Arabic-script languages.
- There is no link from a learned language to an interface language: a child picks both separately (the language control in the header), and any pair works. Every interface language is also listed here so it can be learned.
- Add the language's words to `content/lexicon.json` (`concepts[].words["<code>"]`, and `categories[].labels["<code>"]`): the word garden, tap-a-word and the meanings shown to children reading the interface in this language come from there. A language with no lessons yet shows an honest empty state and still has the word garden.
- `speechLang` is only a hint for the browser's speech synthesis fallback.

## 2. (Optional) Translate the interface

Copy `messages/en.json` to `messages/<code>.json` and translate what you can — missing keys fall back to English. Then add the code to `UI_LOCALES` and `LOCALE_META` in `src/i18n/config.ts` (two lines; a maintainer can do this for you in your pull request).

## 3. Add lessons and a curriculum

- Create `content/lessons/<code>/` and put lessons in it; each lesson says its `level` (1, 2 or 3). The easiest way to write one is the teacher studio; the format is documented by `content/schema/lesson.schema.json` and the examples under `content/lessons/ku-kurmanji/`.
- Create `content/curriculum/<code>.json` listing which lessons make up each level's module (this is what the diploma checks). Before there are lessons, `{"language": "<code>", "levels": {}}` is valid.
- Helper text (titles, hints, explanations, meanings) for children who read the interface in another language goes into each lesson's optional `translations` layer; `npm run validate:content` lists what is missing in `docs/TRANSLATION_COVERAGE.md` and `docs/translations/<locale>.json`.

Then run:

```bash
npm run validate:content
npm run content:index
```

Open a pull request. Name your language stewards in it (see `GOVERNANCE.md`); they will review all future content for your language.
