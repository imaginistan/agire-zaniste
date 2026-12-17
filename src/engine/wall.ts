/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The transparent wall, pure part: reading the daily connection counts the service worker
 * keeps (public/sw.js) and turning them into what a parent is shown. "We do not collect your
 * child's data" is a sentence every app prints; this makes it something a family can look at.
 */

/** One day of connections, as the service worker stores it under "wall:YYYY-MM-DD". */
export interface WallDay {
  /** Requests that read from the school's own address (pages, lessons, pictures). */
  read: number;
  /** Requests that sent something to the school's own address, by path. */
  sent: Record<string, number>;
  /** Other addresses that were reached, by host. */
  outside: Record<string, number>;
  /** Other addresses that were refused, by host. */
  blocked: Record<string, number>;
}

export const WALL_PREFIX = "wall:";

export function emptyDay(): WallDay {
  return { read: 0, sent: {}, outside: {}, blocked: {} };
}

/** The storage key of a day, in the device's own calendar (the worker uses the same rule). */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${WALL_PREFIX}${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The keys of the last `count` days, today first. */
export function recentKeys(today: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) => dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)));
}

function counts(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== "object") return out;
  for (const [name, n] of Object.entries(value as Record<string, unknown>)) {
    if (typeof n === "number" && Number.isFinite(n) && n > 0 && name.length > 0 && name.length <= 200) out[name] = Math.floor(n);
  }
  return out;
}

/** Reads a stored day defensively: anything malformed counts as nothing, never as an error. */
export function parseDay(value: unknown): WallDay {
  if (!value || typeof value !== "object") return emptyDay();
  const raw = value as Record<string, unknown>;
  const read = typeof raw.read === "number" && Number.isFinite(raw.read) && raw.read > 0 ? Math.floor(raw.read) : 0;
  return { read, sent: counts(raw.sent), outside: counts(raw.outside), blocked: counts(raw.blocked) };
}

export function mergeDays(days: WallDay[]): WallDay {
  const total = emptyDay();
  for (const day of days) {
    total.read += day.read;
    for (const kind of ["sent", "outside", "blocked"] as const) {
      for (const [name, n] of Object.entries(day[kind])) total[kind][name] = (total[kind][name] ?? 0) + n;
    }
  }
  return total;
}

export interface WallLine {
  name: string;
  count: number;
}

export interface WallSummary {
  read: number;
  sent: WallLine[];
  outside: WallLine[];
  blocked: WallLine[];
  sentTotal: number;
  outsideTotal: number;
  blockedTotal: number;
  /** True when nothing reached any address but the school's own. */
  stayedHome: boolean;
}

const lines = (record: Record<string, number>): WallLine[] =>
  Object.entries(record)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
const sum = (list: WallLine[]) => list.reduce((n, line) => n + line.count, 0);

export function summarise(day: WallDay): WallSummary {
  const sent = lines(day.sent);
  const outside = lines(day.outside);
  const blocked = lines(day.blocked);
  return { read: day.read, sent, outside, blocked, sentTotal: sum(sent), outsideTotal: sum(outside), blockedTotal: sum(blocked), stayedHome: outside.length === 0 };
}

/** What a path on the school's own address is for, as a message key; unknown paths show as they are. */
export function sentPurpose(path: string): "wall.sent.sign" | "wall.sent.studio" | "wall.sent.unlock" | null {
  if (path === "/api/credentials/sign") return "wall.sent.sign";
  if (path.startsWith("/api/studio/")) return "wall.sent.studio";
  if (path === "/api/unlock" || path === "/unlock") return "wall.sent.unlock";
  return null;
}

/** What a connection to another address was for, when the school knows it (the person's own account with a model service). */
export function outsidePurpose(host: string): "wall.outside.openrouter" | null {
  return host === "openrouter.ai" ? "wall.outside.openrouter" : null;
}
