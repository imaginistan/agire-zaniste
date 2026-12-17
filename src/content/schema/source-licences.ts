/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The one list of licences a source may carry for a translation or adaptation of it to enter the
 * school. Every result is shared under CC BY-SA 4.0 (the content licence), so a source must allow
 * adaptation and must not forbid commercial use (the BY-SA licence allows it):
 *
 *  - public domain and CC0: no conditions;
 *  - CC BY 4.0 / 3.0: credit the author (every export carries the credit);
 *  - CC BY-SA 4.0 / 3.0: credit and share alike; a BY-SA 3.0 adaptation may use the later version 4.0.
 *
 * It contains the free licences Agirê TV accepts for media shown as they are (VIDEO_LICENSES:
 * CC-BY-SA-4.0, CC-BY-4.0, CC0-1.0, tested in src/engine/translation/__tests__) and adds the
 * earlier 3.0 versions and the public domain, which are common for openly licensed children's books.
 *
 * Licences that are refused are listed too, so the start screen can name them and say why in a
 * plain sentence instead of leaving them out silently. No other file keeps a list of its own: the
 * provenance model (provenance.schema.ts), CREDITS.json and `npm run check:credits` all read it.
 * Pure data; no imports, so every schema can use it.
 */

export const SOURCE_LICENCES = ["public-domain", "CC0-1.0", "CC-BY-4.0", "CC-BY-3.0", "CC-BY-SA-4.0", "CC-BY-SA-3.0"] as const;
export type SourceLicence = (typeof SOURCE_LICENCES)[number];

/** Why a refused licence cannot be used; the screen turns the reason into a sentence. */
export const REFUSED_SOURCE_LICENCES = {
  "CC-BY-NC": "non-commercial",
  "CC-BY-NC-SA": "non-commercial",
  "CC-BY-ND": "no-derivatives",
  "CC-BY-NC-ND": "no-derivatives",
  "all-rights-reserved": "reserved",
  unknown: "unknown",
} as const;
export type RefusedLicence = keyof typeof REFUSED_SOURCE_LICENCES;
export type RefusalReason = (typeof REFUSED_SOURCE_LICENCES)[RefusedLicence];

/**
 * The app's own interface messages are part of the code (AGPL-3.0-or-later). A translation of a
 * message file goes back into the code under the same licence; it is never a content source.
 */
export const INTERFACE_LICENCE = "AGPL-3.0-or-later" as const;

export const isSourceLicence = (value: string): value is SourceLicence => (SOURCE_LICENCES as readonly string[]).includes(value);

/**
 * Licences a bundled *file* that is not content (a typeface) may carry on top of the source
 * licences: SIL OFL for fonts and the usual permissive software licences. Never accepted for a
 * book, a lesson, a picture, a sound or a text; the provenance rules (provenance.schema.ts) say so.
 */
export const FILE_ONLY_LICENCES = ["OFL-1.1", "MIT", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "Unlicense"] as const;
export type FileOnlyLicence = (typeof FILE_ONLY_LICENCES)[number];

/** Every licence a provenance record may name: content licences first, then the file-only ones. */
export const PROVENANCE_LICENCES = [...SOURCE_LICENCES, ...FILE_ONLY_LICENCES] as const;
export type ProvenanceLicence = (typeof PROVENANCE_LICENCES)[number];

export const isFileOnlyLicence = (value: string): value is FileOnlyLicence => (FILE_ONLY_LICENCES as readonly string[]).includes(value);

export interface LicenceFacts {
  /** The version written after the licence's name ("4.0"), or null when it has none. */
  version: string | null;
  /** The licence's own page; null for the public domain (its basis carries the address, if any). */
  url: string | null;
  /** The licence requires the creators to be named. */
  attribution: boolean;
  /** Adaptations must be shared under the same (or a compatible later) licence. */
  shareAlike: boolean;
}

/**
 * What each accepted licence asks for and where its text lives. The addresses are written as plain
 * links: the app never fetches a licence text, so credits work offline.
 */
export const LICENCE_FACTS: Record<ProvenanceLicence, LicenceFacts> = {
  "public-domain": { version: null, url: null, attribution: false, shareAlike: false },
  "CC0-1.0": { version: "1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/", attribution: false, shareAlike: false },
  "CC-BY-4.0": { version: "4.0", url: "https://creativecommons.org/licenses/by/4.0/", attribution: true, shareAlike: false },
  "CC-BY-3.0": { version: "3.0", url: "https://creativecommons.org/licenses/by/3.0/", attribution: true, shareAlike: false },
  "CC-BY-SA-4.0": { version: "4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/", attribution: true, shareAlike: true },
  "CC-BY-SA-3.0": { version: "3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/", attribution: true, shareAlike: true },
  "OFL-1.1": { version: "1.1", url: "https://openfontlicense.org/open-font-license-official-text/", attribution: true, shareAlike: false },
  MIT: { version: null, url: "https://opensource.org/license/mit", attribution: true, shareAlike: false },
  ISC: { version: null, url: "https://opensource.org/license/isc-license-txt", attribution: true, shareAlike: false },
  "Apache-2.0": { version: "2.0", url: "https://www.apache.org/licenses/LICENSE-2.0", attribution: true, shareAlike: false },
  "BSD-2-Clause": { version: null, url: "https://opensource.org/license/bsd-2-clause", attribution: true, shareAlike: false },
  "BSD-3-Clause": { version: null, url: "https://opensource.org/license/bsd-3-clause", attribution: true, shareAlike: false },
  Unlicense: { version: null, url: "https://unlicense.org/", attribution: false, shareAlike: false },
};

/**
 * Spellings of refused licences as they appear in the wild (SPDX ids with a version), mapped to
 * the reason. Anything with an NC or ND element is refused whatever its version.
 */
export function refusalOf(value: string): RefusalReason | null {
  if (isRefusedLicence(value)) return REFUSED_SOURCE_LICENCES[value];
  if (/(^|-)NC(-|$)/i.test(value)) return "non-commercial";
  if (/(^|-)ND(-|$)/i.test(value)) return "no-derivatives";
  if (/all.rights.reserved|^LicenseRef-/i.test(value)) return "reserved";
  return null;
}
export const isRefusedLicence = (value: string): value is RefusedLicence => Object.hasOwn(REFUSED_SOURCE_LICENCES, value);
