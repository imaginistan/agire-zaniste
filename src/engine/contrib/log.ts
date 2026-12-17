/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The ordered contribution log of one device. Every kept contribution is appended with a sequence
 * number; undo marks it undone (it stays in the log, so "keep again" is possible and the history
 * is honest). The overlay is the shipped content with the kept entries applied in order.
 * Pure: the store (src/lib/storage/contrib-store.ts) only reads and writes this shape.
 */
import { z } from "zod";
import { contributionSchema, parseContribution, type Contribution } from "@/engine/contrib/schema";

export const logEntrySchema = z.strictObject({
  seq: z.number().int().min(1),
  state: z.enum(["kept", "undone"]),
  /** When it was kept or undone, on this device. Never leaves the device except inside the contribution's own createdAt. */
  at: z.string().max(40),
  /** Made here, or received from another teacher's package and kept after review. */
  origin: z.enum(["mine", "received"]),
  contribution: contributionSchema,
});
export type LogEntry = z.infer<typeof logEntrySchema>;

export interface ContributionLog {
  version: 1;
  entries: LogEntry[];
}

export const emptyLog = (): ContributionLog => ({ version: 1, entries: [] });

/** Reads a stored log, dropping any entry that no longer validates (it is reported, not trusted). */
export function readLog(raw: unknown): { log: ContributionLog; dropped: number } {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { entries?: unknown }).entries)) return { log: emptyLog(), dropped: 0 };
  const entries: LogEntry[] = [];
  let dropped = 0;
  for (const entry of (raw as { entries: unknown[] }).entries) {
    const { contribution, ...rest } = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : { contribution: undefined };
    const shell = logEntrySchema.omit({ contribution: true }).safeParse(rest);
    const parsed = parseContribution(contribution);
    if (shell.success && parsed.ok) entries.push({ ...shell.data, contribution: parsed.contribution });
    else dropped++;
  }
  return { log: { version: 1, entries: entries.sort((a, b) => a.seq - b.seq) }, dropped };
}

const nextSeq = (log: ContributionLog) => log.entries.reduce((m, e) => Math.max(m, e.seq), 0) + 1;

/** Keeps a contribution (or keeps an undone one again, moving it to the end of the order). */
export function keep(log: ContributionLog, contribution: Contribution, at: string, origin: LogEntry["origin"] = "mine"): ContributionLog {
  const others = log.entries.filter((e) => e.contribution.id !== contribution.id);
  return { version: 1, entries: [...others, { seq: nextSeq(log), state: "kept", at, origin, contribution }] };
}

export function undo(log: ContributionLog, id: string, at: string): ContributionLog {
  return { version: 1, entries: log.entries.map((e) => (e.contribution.id === id && e.state === "kept" ? { ...e, state: "undone", at } : e)) };
}

/** Removes undone entries for good. */
export function forgetUndone(log: ContributionLog): ContributionLog {
  return { version: 1, entries: log.entries.filter((e) => e.state === "kept") };
}

/** The kept contributions, in the order they were kept. */
export function active(log: ContributionLog): Contribution[] {
  return log.entries.filter((e) => e.state === "kept").map((e) => e.contribution);
}
