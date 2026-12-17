/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ReactNode } from "react";
import { ANIMALS } from "@/components/art/light/animals";
import { BODY } from "@/components/art/light/body";
import { FOOD } from "@/components/art/light/food";
import { HOME } from "@/components/art/light/home";
import { KeycapDigit } from "@/components/art/light/keycap";
import { KeycapShapes } from "@/components/art/light/keycap-shapes";
import { keycapOf } from "@/components/art/light/keycap-of";
import { NATURE } from "@/components/art/light/nature";
import { NUMBERS } from "@/components/art/light/numbers";
import { SCHOOL } from "@/components/art/light/school";
import { SCIENCE } from "@/components/art/light/science";
import { SYMBOLS } from "@/components/art/light/symbols";
import { TONE_HEX, stroke, type ArtDef, type Tone } from "@/components/art/light/types";

export { stroke } from "@/components/art/light/types";
export type { ArtDef, ArtPart, Tone } from "@/components/art/light/types";

/**
 * Light art: the pictures of the Çira design language (docs/design/CIRA.md). Each picture is
 * strokes only on a 120 × 120 box (stroke 5, round caps), coloured through CSS variables so
 * paper mode and print can recolour it. Pictures are keyed by the emoji a teacher types, so
 * lessons keep working unchanged; the emoji itself is never shown. The drawings live in
 * `art/light/<theme>.ts`; this file is the registry, the lookup and the component.
 */
export const LIGHT_ART: readonly ArtDef[] = [...ANIMALS, ...FOOD, ...NATURE, ...BODY, ...HOME, ...SCHOOL, ...SCIENCE, ...NUMBERS, ...SYMBOLS];

/** Emoji differ by an invisible variation selector; pictures are looked up without it. */
export function artKey(emoji: string): string {
  return emoji.replace(/️/gu, "");
}

const BY_KEY = new Map<string, ArtDef>();
const BY_NAME = new Map<string, ArtDef>();
for (const def of LIGHT_ART) {
  BY_NAME.set(def.name, def);
  for (const emoji of def.emoji) BY_KEY.set(artKey(emoji), def);
}

/** The picture for one emoji (variation selector ignored), or undefined when none is drawn. */
export function lightArtFor(emoji: string): ArtDef | undefined {
  return BY_KEY.get(artKey(emoji));
}

/** The picture with this plain English name ("apple", "flame", …). */
export function lightArtByName(name: string): ArtDef | undefined {
  return BY_NAME.get(name);
}

export function hasLightArt(emoji: string): boolean {
  return keycapOf(emoji) !== null || BY_KEY.has(artKey(emoji));
}

/** Splits a string such as "🍎🍎🍎" into its single emoji (ZWJ sequences and keycaps stay whole). */
export function splitEmoji(text: string): string[] {
  const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  const parts = segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
  return parts.filter((p) => p.trim().length > 0);
}

/** The emoji in a string that have no light art yet; the content tooling reports them. */
export function missingArt(text: string): string[] {
  return splitEmoji(text).filter((e) => !hasLightArt(e));
}

/** The neutral medallion shown when a picture has not been drawn yet. */
const MISSING: ReactNode = (
  <>
    <circle style={stroke("signal")} cx="60" cy="60" r="34" strokeDasharray="2 12" />
    <circle style={stroke("sun")} cx="60" cy="60" r="5" />
  </>
);

const SVG_PROPS = { viewBox: "0 0 120 120", fill: "none", strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function glowOf(def: ArtDef | undefined): string {
  if (!def) return `var(--signal, ${TONE_HEX.signal})`;
  if (def.literal) return def.literal;
  const tone: Tone = def.glow ?? def.parts[0].tone;
  return `var(--${tone}, ${TONE_HEX[tone]})`;
}

/** The strokes of one picture without an outer svg, so a poster can place it inside its own. */
export function ArtShapes({ def }: { def: ArtDef | undefined }) {
  if (!def) return <>{MISSING}</>;
  return (
    <>
      {def.parts.map((part, i) => (
        <path key={i} d={part.d} strokeDasharray={part.dash} style={def.literal ? { stroke: def.literal } : stroke(part.tone)} />
      ))}
    </>
  );
}

/** A keycap's ring and digit for embedding (the digit is already written in the right numerals). */
export { KeycapShapes };

/** One picture, by emoji or by name. Unknown pictures show the neutral medallion, never the emoji. */
export function LightArt({ emoji, name, className, label }: { emoji?: string; name?: string; className?: string; label?: string }) {
  const digit = emoji ? keycapOf(emoji) : null;
  if (digit !== null) return <KeycapDigit digit={digit} className={className} label={label} />;
  const found = name ? BY_NAME.get(name) : emoji ? BY_KEY.get(artKey(emoji)) : undefined;
  return (
    <svg
      {...SVG_PROPS}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      data-art={found?.name ?? "missing"}
      style={{ filter: `drop-shadow(0 0 6px ${glowOf(found)})` }}
    >
      <ArtShapes def={found} />
    </svg>
  );
}

/** A small picture that sits in a line of text and scales with it (button captions, notes). Decorative. */
export function InlineArt({ emoji }: { emoji: string }) {
  return <LightArt emoji={emoji} className="inline-block h-[1.15em] w-[1.15em] align-[-0.2em]" />;
}
