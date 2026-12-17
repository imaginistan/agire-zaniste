# Adding open content from elsewhere

A storybook from another library, an encyclopedia article, a museum picture, an old poem: all of
these can come into the school and be translated, as long as their licence allows it and their
credits travel with them. This page is for contributors who do not write code. A person always
reads the source's own licence page; the app records what you write down and shows it everywhere,
but it cannot check that a licence claim is true.

## 1. Is the licence accepted?

| Accepted | Refused |
| --- | --- |
| Public domain (with its basis, see step 3) | NC: "non-commercial" (CC BY-NC, CC BY-NC-SA …) |
| CC0 | ND: "no derivatives" (CC BY-ND, CC BY-NC-ND …): a translation is a derivative |
| CC BY 3.0 or 4.0 | "All rights reserved", "free for personal use", "educational use only" |
| CC BY-SA 3.0 or 4.0 | "I do not know": find out first |

Typefaces may also be under the SIL Open Font License or a permissive software licence (MIT,
Apache-2.0, BSD); content may not. Everything the school makes from a source is shared under
CC BY-SA 4.0; a CC BY-SA source must stay CC BY-SA.

Read the licence of **each item**, not only the site: StoryWeaver, African Storybook, Global
Storybooks, Wellcome Collection, Wikimedia Commons and Freesound mix accepted and refused licences.
StoryWeaver's "Read Along" books and videos are CC BY-NC-ND (refused).

## 2. What to record

For the whole work, and for every part from elsewhere inside it (a picture, a sound, a quoted
passage, a data table):

- **title** as the source writes it;
- **creators** with their roles (author, illustrator, translator, adapter, editor, designer,
  photographer, narrator, compiler, publisher, or "contributors" for a list such as Wikipedia's);
  pen names are fine;
- **source**: its name and the address of the work's own page; for Wikipedia also the address of
  the article's history page (the list of authors);
- **licence** with its version (CC-BY-4.0, not just "CC BY");
- **retrieved**: the day you took it and read its licence;
- **changes**: unchanged, translated, adapted, cropped, excerpted, with a few words if useful;
- **notices**: any credit line the source asks you to keep, copied word for word.

Books and lessons keep this in their `provenance` field (`work` for the whole, `parts` for the
pieces). A picture or sound file is credited once, in `CREDITS.json`, by its path; every lesson that
uses it shows that credit. The translator's workbench writes the record for you when you translate.

## 3. Public domain needs a reason

The school is published from Belgium. In the EU a work is free from 1 January after the 70th year
after its author's death: in 2026, authors who died in **1955 or earlier**. Record one of:

- the author's death year (`author-died`), with the author named;
- for an anonymous work, the year it was published (`anonymous-published`);
- the address of a CC0 dedication or Public Domain Mark on the source's page (`statement`).

A "public domain in the USA" note (Project Gutenberg, Standard Ebooks, Wikisource, the Internet
Archive) is **not** enough: record the author's death year.

## 4. Examples

**A storybook (CC BY 4.0), translated into Kurmancî**

```json
"provenance": {
  "work": {
    "title": "The Little Cloud",
    "creators": [
      { "name": "A. Author", "role": "author" },
      { "name": "B. Illustrator", "role": "illustrator" },
      { "name": "Berfin", "role": "translator", "penName": true }
    ],
    "source": { "name": "Book Dash", "url": "https://bookdash.org/books/…" },
    "licence": "CC-BY-4.0",
    "retrieved": "2026-11-21",
    "changes": ["translated"],
    "language": "en",
    "notices": ["(the credit line the book's last page asks for, copied word for word)"]
  }
}
```

Book Dash and StoryWeaver ask for their credit line (Book Dash: with the logo credit and the note
that it was translated; StoryWeaver: Pratham Books, the funder, author, illustrator, translator).
The check fails without a notice for them.

**An encyclopedia article (CC BY-SA 4.0)**

```json
"work": {
  "title": "Hesp",
  "creators": [{ "name": "Wikipedia contributors", "role": "contributors" }],
  "source": {
    "name": "Wikipedia",
    "url": "https://ku.wikipedia.org/wiki/Hesp",
    "historyUrl": "https://ku.wikipedia.org/w/index.php?title=Hesp&action=history"
  },
  "licence": "CC-BY-SA-4.0",
  "retrieved": "2026-11-21",
  "changes": ["adapted", "excerpted"],
  "changeNote": "simplified for offline reading"
}
```

Leave Wikipedia's pictures out unless you record each one: their licences differ file by file.
Do not use the Wikipedia name or logo as decoration.

**A museum picture (CC0) in a lesson** — put the file in `content/assets/<language>/` and add to
`CREDITS.json`:

```json
{
  "path": "content/assets/ku-kurmanji/bag-face.jpg",
  "kind": "image",
  "title": "Woven bag face",
  "creators": [{ "name": "Unknown weaver", "role": "author" }],
  "source": { "name": "The Met", "url": "https://www.metmuseum.org/art/collection/search/…" },
  "licence": "CC0-1.0",
  "retrieved": "2026-11-21",
  "changes": ["cropped"],
  "sha256": "(npm run check:credits -- --hash prints it)"
}
```

CC0 does not remove other people's rights: no identifiable children, no logos, no brands.

**A public-domain poem**

```json
"work": {
  "title": "(the poem's title)",
  "creators": [{ "name": "(the poet)", "role": "author" }],
  "source": { "name": "(where you found the text)", "url": "https://…" },
  "licence": "public-domain",
  "retrieved": "2026-11-21",
  "changes": ["unchanged"],
  "publicDomain": { "basis": "author-died", "jurisdiction": "EU", "deathYear": 1951 }
}
```

From Project Gutenberg also set `"sourceMarksRemoved": true` and take its name and licence text out
of the copy, as its licence asks.

## 5. Check

`npm run validate:content` and `npm run check:credits` refuse a record that breaks a rule and say
which, in a plain sentence. Packages and contributions from other teachers are checked the same way
when they arrive; a refused one is not shown and the screen says why.

## 6. Where credits appear

Under each credited picture, in "Where this comes from" at the end of the book or lesson, on paper
when the page is printed, inside every exported file (books, lessons, text and Markdown,
hand-to-hand packages), and on the credits page (`/<language>/credits`), grouped by source and
licence.

## Questions for a lawyer (not decided by the software)

Whether a printed or plain-text address counts as a link for CC BY offline; whether the sources'
own extra terms (StoryWeaver's site terms, the Book Dash logo rule, PhET's logo rule, ESO's
"visible" credit) add duties beyond CC BY when the result is CC BY-SA; how Article 7 of Directive
2006/116 (comparison of terms) applies in Belgium to works from outside the EU.
