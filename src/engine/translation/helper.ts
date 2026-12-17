/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * What a helper (a language model) may send back, and how it is checked. A helper is untrusted:
 *
 *  - its reply is size-limited, its JSON parsed, and every item validated on its own with a strict
 *    schema; an item that fails is dropped and counted, never shown;
 *  - every id must be one of the segments that were sent in that batch; anything else is dropped;
 *  - a draft only ever fills an empty segment (state.ts), so a helper can never overwrite a
 *    person's text;
 *  - a doubt must point at words that are really in the text it is about (or at no words);
 *    otherwise it is dropped, because a doubt about words that are not there would be shown as if
 *    it were true.
 *
 * Pure: the prompt text lives in src/lib/llm/prompts/translation.ts, the calls in
 * src/lib/llm/translation-helper.ts.
 */
import { z } from "zod";
import type { HelperDoubt } from "@/engine/translation/state";
import { CONTROL_CHARACTERS, fold, wordsOf } from "@/engine/translation/text";

/** Replies longer than this are refused unread. */
export const MAX_HELPER_REPLY = 96 * 1024;

const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !CONTROL_CHARACTERS.test(s), "no control characters");

export const helperDraftItem = z.strictObject({ id: z.string().max(40), text: text(4000).refine((s) => s.trim().length > 0, "empty") });
export const helperDoubtItem = z.strictObject({ id: z.string().max(40), words: z.array(text(80)).max(6).default([]), reason: text(300).refine((s) => s.trim().length > 0, "empty") });
export const helperBackItem = z.strictObject({ id: z.string().max(40), text: text(4000) });

export interface HelperReply {
  drafts: { id: string; text: string }[];
  doubts: { id: string; doubt: HelperDoubt }[];
  back: { id: string; text: string }[];
  /** Items that were malformed or pointed at segments that were not sent. */
  dropped: number;
  /** The reply as a whole could not be read (not JSON, too large). */
  unreadable: boolean;
}

/** The first JSON object in a reply (code fences and chatter around it are ignored). */
export function firstJsonObject(reply: string): unknown {
  const trimmed = reply.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Whether every word of a doubt is in the text (folded, endings allowed). */
function wordsAreIn(words: readonly string[], target: string, language: string): boolean {
  const have = wordsOf(target).map((w) => fold(w, language));
  return words.every((w) => {
    const parts = wordsOf(w).map((x) => fold(x, language));
    return parts.length > 0 && parts.every((p) => have.some((h) => h.startsWith(p)));
  });
}

/**
 * Validates a helper reply against the batch it answers. `targets` gives, for each id that was sent,
 * the text a doubt is about: the draft in the same reply when there is one, else the translator's text.
 */
export function readHelperReply(reply: string, sent: ReadonlyMap<string, string>, targetLanguage: string): HelperReply {
  const out: HelperReply = { drafts: [], doubts: [], back: [], dropped: 0, unreadable: false };
  if (reply.length > MAX_HELPER_REPLY) return { ...out, unreadable: true };
  const json = firstJsonObject(reply);
  if (!json || typeof json !== "object" || Array.isArray(json)) return { ...out, unreadable: true };
  const body = json as Record<string, unknown>;
  const list = (key: string): unknown[] => {
    const value = body[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      out.dropped++;
      return [];
    }
    return value.slice(0, 200);
  };
  const seen = new Set<string>();
  for (const item of list("drafts")) {
    const parsed = helperDraftItem.safeParse(item);
    if (!parsed.success || !sent.has(parsed.data.id) || seen.has(parsed.data.id)) {
      out.dropped++;
      continue;
    }
    seen.add(parsed.data.id);
    out.drafts.push(parsed.data);
  }
  for (const item of list("back")) {
    const parsed = helperBackItem.safeParse(item);
    if (!parsed.success || !sent.has(parsed.data.id)) out.dropped++;
    else out.back.push(parsed.data);
  }
  for (const item of list("doubts")) {
    const parsed = helperDoubtItem.safeParse(item);
    if (!parsed.success || !sent.has(parsed.data.id)) {
      out.dropped++;
      continue;
    }
    const about = out.drafts.find((d) => d.id === parsed.data.id)?.text ?? sent.get(parsed.data.id) ?? "";
    const words = parsed.data.words.map((w) => w.trim()).filter(Boolean);
    if (!about.trim() || !wordsAreIn(words, about, targetLanguage)) {
      out.dropped++;
      continue;
    }
    out.doubts.push({ id: parsed.data.id, doubt: { words, reason: parsed.data.reason.trim() } });
  }
  return out;
}
