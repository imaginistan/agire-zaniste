# Adding a font, picture or sound

Code is AGPL-3.0, content is CC BY-SA 4.0, and every file you add must be legal to redistribute
inside this open repository under those terms. "Free to download" is not enough. Follow this list
before committing any file that this project did not make itself.

1. **Read the licence on the official page of the source** (not a blog or a stock-photo roundup),
   and read it again for each file: some sites mix licences per item. Note the date you checked.
2. **Accepted licences** (the one list in `src/content/schema/source-licences.ts`): public domain
   (with its EU basis), CC0, CC BY 3.0/4.0, CC BY-SA 3.0/4.0; for fonts also SIL OFL 1.1, MIT, ISC,
   Apache-2.0, BSD, Unlicense. **Never:** anything non-commercial (NC) or no-derivatives (ND),
   "free for personal use", "research only", or a site licence that forbids redistributing the
   files in a collection, repository or pack. Any other licence needs a person to decide first
   and a change to the shared list.
3. **Known sources that fail** (checked 2026-11-09, listed with reasons in
   `src/lib/credits/validate.ts`): Pixabay, Pexels, unDraw, Freepik, Flaticon, LottieFiles files,
   Mixkit, Quaternius, Remix Icon. Safe starting points: Kenney (CC0), Open Peeps and Humaaans
   (CC0), OpenMoji (CC BY-SA 4.0), Lucide, Tabler and Phosphor icons, Smithsonian Open Access
   and The Met (CC0 items), Wikimedia Commons (check each file's own licence).
4. **Put the file in the right place** (`public/fonts`, `content/assets/<language>/`,
   `content/audio/<language>/`), together with the licence text that came with it.
5. **Add an entry to `CREDITS.json`** (schemaVersion 2.0). Each entry is a provenance record, the
   same model books and lessons use (`src/content/schema/provenance.schema.ts`), plus the file's
   place: `path`, `kind` (image, audio, video, data, text, font), `title`, `creators` with roles,
   `source` (`name`, `url`), `licence` (id from the shared list), `retrieved` (YYYY-MM-DD),
   `changes`, `notices` (the attribution line the licence asks for, word for word), `licenceFile`,
   `sha256` (`npm run check:credits -- --hash` prints it) and an optional `note` for maintainers.
   CREDITS.json is the only place a file is credited: a lesson that uses the file gets its credit
   from here (on screen, in print, in exports). Examples: `docs/ADDING_OPEN_CONTENT.md`.
6. **Run `npm run check:credits`.** It fails if the file has no entry, the entry breaks a provenance
   rule (missing creators or address for CC BY, public domain without its basis, OFL on a picture),
   the licence is refused, or the source is on the forbidden list. Recordings the studio publishes
   for a lesson (`content/audio/<language>/<lessonId>/…`) are that lesson's own work and need no
   entry. `npm run validate:content` also fails when a lesson uses a file from `content/assets` or
   `content/audio` that has no entry.
7. **Pictures of people, logos and brands:** leave them out. No identifiable children's faces.
8. **Traditional patterns and designs** (kilim, weaving, embroidery): do not copy them from
   sources of unclear permission. They may be protected beyond copyright; prefer original motifs
   made by or with artists from the community.
9. **Mention a new font or library in `docs/DECISIONS.md`** with the reason, and keep an eye on
   the size: every file is downloaded by children on cheap phones.
