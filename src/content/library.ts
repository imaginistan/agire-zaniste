/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Server-side access to the living library (content/library/<language>/<id>.json). Books are read
 * at build time and rendered into static pages, so a book that was opened (or saved) once reads
 * with no network. Invalid files fail the build; `npm run validate:content` reports them first.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { bookSchema, summarise, type Book, type BookSummary } from "@/content/schema/book.schema";

const LIBRARY_DIR = path.join(process.cwd(), "content", "library");

/**
 * Test fixtures for the end-to-end tests of credits (tests/fixtures/library): books with
 * third-party provenance, which the real library does not have yet. Read only when the build is
 * made with AGIR_E2E_FIXTURES=1; a normal build never contains them.
 */
const FIXTURE_DIR = path.join(process.cwd(), "tests", "fixtures", "library");
const libraryDirs = () => [LIBRARY_DIR, ...(process.env.AGIR_E2E_FIXTURES === "1" ? [FIXTURE_DIR] : [])];

export function readBookFile(file: string): Book {
  return bookSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}

function bookFiles(language: string): string[] {
  return libraryDirs().flatMap((root) => {
    const dir = path.join(root, language);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => path.join(dir, f));
  });
}

export function listBooks(language: string): BookSummary[] {
  return bookFiles(language).map((f) => summarise(readBookFile(f)));
}

export function getBook(language: string, id: string): Book | null {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || !/^[a-z0-9-]+$/.test(language)) return null;
  const file = libraryDirs()
    .map((root) => path.join(root, language, `${id}.json`))
    .find((f) => existsSync(f));
  return file ? readBookFile(file) : null;
}

/** Languages that have at least one book folder. */
export function libraryLanguages(): string[] {
  const names = libraryDirs().flatMap((root) =>
    existsSync(root)
      ? readdirSync(root, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => d.name)
      : [],
  );
  return [...new Set(names)].sort();
}
