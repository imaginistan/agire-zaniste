/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The two language choices and the address bar. The interface language is the first path segment;
 * the learned language is a segment of the learning routes and a device preference. Neither is
 * ever derived from the other: a Kurmanji interface does not mean the child learns Kurmanji.
 * Pure functions over path strings.
 */

/** Routes whose second segment after the locale is the learned language. */
const LANGUAGE_ROUTES = ["learn", "garden", "poster", "library"] as const;

/** The learned language named by a path such as /tr/learn/ku-kurmanji/reng, if any. */
export function learnLanguageFromPath(pathname: string, known: readonly string[]): string | undefined {
  const [, , section, language] = pathname.split("/");
  if (!(LANGUAGE_ROUTES as readonly string[]).includes(section)) return undefined;
  return language && known.includes(language) ? language : undefined;
}

/**
 * The learned language to open: the one stored on the device when it is still offered, otherwise
 * none, and the child is asked. The interface locale is deliberately not an input.
 */
export function chosenLearnLanguage(stored: string | undefined, available: readonly string[]): string | undefined {
  return stored && available.includes(stored) ? stored : undefined;
}

/** The same page in another interface language: path, query and fragment are kept. */
export function pathForLocale(pathname: string, search: string, hash: string, locale: string): string {
  const rest = pathname.split("/").slice(2).filter(Boolean).join("/");
  return `/${locale}${rest ? `/${rest}` : ""}${search}${hash}`;
}

/**
 * The page to go to when the learned language changes. Pages that name a language move to the
 * same place in the new language as far as it exists there (a lesson id or a book belongs to one
 * language, so those go up to the language's list of lessons or the library); other pages stay where they are.
 */
export function pathForLearnLanguage(pathname: string, language: string): string | undefined {
  const parts = pathname.split("/");
  const [, locale, section, current] = parts;
  if (!(LANGUAGE_ROUTES as readonly string[]).includes(section) || !current) return undefined;
  if (current === language) return undefined;
  switch (section) {
    case "learn":
      return `/${locale}/learn/${language}`;
    case "library":
      return `/${locale}/library`;
    default:
      return `/${locale}/${section}/${language}`;
  }
}

/** Where the "Learn" tab goes: the chosen language's page, or the chooser when there is none yet. */
export function learnHref(locale: string, language: string | undefined): string {
  return language ? `/${locale}/learn/${language}` : `/${locale}/learn`;
}
