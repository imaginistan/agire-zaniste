/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { KokSeason } from "./tokens";

/** The five gates of the school, in the order they stand on the tree. */
export const KOK_GATES = ["learn", "make", "share", "teach", "develop"] as const;
export type KokGate = (typeof KOK_GATES)[number];

export function isKokGate(value: string): value is KokGate {
  return (KOK_GATES as readonly string[]).includes(value);
}

/**
 * Interface languages whose wording is complete and looked after: English, Kurmanji and Turkish.
 * The others are drafted from what the school already has and say so on the entrance.
 */
export const COMPLETE_LOCALES: readonly string[] = ["en", "ku-kurmanji", "tr"];
export function isGrowingLocale(locale: string): boolean {
  return !COMPLETE_LOCALES.includes(locale);
}

/**
 * Parts of the school that are still growing: they work, but are not finished. The gate that holds
 * them says so beside their name (the same sprout the entrance uses for a growing language).
 */
export const GROWING_PLACES: readonly string[] = ["/game-maker", "/media-studio"];
export function isGrowingPlace(path: string): boolean {
  return GROWING_PLACES.includes(path);
}

/** The working keys the drawing engines (ink.js, tree.js) were written with. */
export const STUDY_VERB: Record<KokGate, string> = { learn: "ogren", make: "yap", share: "paylas", teach: "ogret", develop: "gelistir" };
export const STUDY_SEASON: Record<KokSeason, string> = { spring: "ilkbahar", summer: "yaz", autumn: "guz", winter: "kis" };

/** A place behind a gate: an existing part of the school, named by its message key. */
export interface GatePlace {
  /** Path after the locale, e.g. `/library`. An empty string is the lessons of the chosen language. */
  path: string;
  titleKey: string;
  /**
   * A message key or prefix that must be translated in the chosen interface language before the
   * gate names this place ("Not advertised until translated"). The page itself still opens.
   */
  advertisedWhen?: string;
  /**
   * The path of a place this one stands in for: it is named only where that place is not. The
   * printable level certificate (/diploma) is reached from inside the learning record (/record);
   * the gate names it on its own only where the record is not advertised yet.
   */
  standsInFor?: string;
}

/** Where each existing part of the school lives. One part belongs to one gate. */
export const GATE_PLACES: Record<KokGate, GatePlace[]> = {
  learn: [
    { path: "", titleKey: "lessons.title" },
    { path: "/garden", titleKey: "garden.title" },
    { path: "/library", titleKey: "library.title" },
    { path: "/tv", titleKey: "tv.title" },
    { path: "/radio", titleKey: "radio.title" },
    { path: "/ai", titleKey: "ai.card" },
    { path: "/academy", titleKey: "academy.title" },
  ],
  make: [
    { path: "/lab", titleKey: "lab.title" },
    { path: "/game-maker", titleKey: "game.title" },
    { path: "/media-studio", titleKey: "media.title" },
  ],
  share: [
    { path: "/cira", titleKey: "cira.title" },
    { path: "/record", titleKey: "record.title", advertisedWhen: "record." },
    { path: "/diploma", titleKey: "diploma.title", standsInFor: "/record" },
  ],
  teach: [
    { path: "/path", titleKey: "path.title", advertisedWhen: "path." },
    { path: "/studio", titleKey: "studio.title" },
  ],
  develop: [
    { path: "/translate", titleKey: "translate.title", advertisedWhen: "translate." },
    { path: "/about", titleKey: "about.title" },
    { path: "/credits", titleKey: "credits.title", advertisedWhen: "credits." },
    { path: "/settings", titleKey: "settings.title" },
  ],
};

/**
 * Parts of the school that are not listed behind a gate but still belong to one, so the top bar can
 * show where a person is: a lesson belongs to Learn, a poster to Make, a teacher's check to Teach.
 */
const GATE_ROUTES: Record<KokGate, string[]> = {
  learn: ["/learn"],
  make: ["/poster"],
  share: [],
  teach: ["/teacher"],
  develop: [],
};

function under(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * The gate that owns a page, from its address (`/tr/library/…`, `/ku-kurmanji/gate/make`). The
 * entrance itself and pages outside the five gates own none.
 */
export function gateOfPath(pathname: string): KokGate | undefined {
  const parts = pathname.split(/[?#]/)[0].split("/").filter(Boolean);
  if (parts.length < 2) return undefined;
  if (parts[1] === "gate") return parts[2] && isKokGate(parts[2]) ? parts[2] : undefined;
  const rest = `/${parts.slice(1).join("/")}`;
  for (const gate of KOK_GATES) {
    if (GATE_PLACES[gate].some((place) => place.path !== "" && under(rest, place.path))) return gate;
    if (GATE_ROUTES[gate].some((prefix) => under(rest, prefix))) return gate;
  }
  return undefined;
}

/** The places of a gate a locale may name: those whose words are translated there. */
export function placesFor(gate: KokGate, translated: (keyOrPrefix: string) => boolean): GatePlace[] {
  const named = (place: GatePlace) => !place.advertisedWhen || translated(place.advertisedWhen);
  return GATE_PLACES[gate].filter((place) => {
    if (!named(place)) return false;
    const stood = place.standsInFor && GATE_PLACES[gate].find((other) => other.path === place.standsInFor);
    return !stood || !named(stood);
  });
}

/** Folds case and the letters of the school's Latin alphabets, so a search forgives a missing accent. */
export function foldForSearch(text: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", ê: "e", î: "i", û: "u" };
  return text.toLocaleLowerCase("tr").replace(/[çğıöşüâêîû]/g, (c) => map[c] ?? c);
}

export interface SearchItem {
  title: string;
  href: string;
  /** Shown under the title: the gate or the language the item belongs to. */
  where: string;
  lang?: string;
  dir?: "ltr" | "rtl";
  /** The gate whose glyph marks the row. */
  gate?: KokGate;
  /** More words that find the item, e.g. a language's Latin name ("sorani") beside its own script. */
  keywords?: string;
}

/** Items whose title contains every word of the question, in the order they were given. */
export function searchItems(items: SearchItem[], question: string, limit = 12): SearchItem[] {
  const words = foldForSearch(question).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return items.filter((item) => words.every((word) => foldForSearch(`${item.title} ${item.keywords ?? ""}`).includes(word))).slice(0, limit);
}
