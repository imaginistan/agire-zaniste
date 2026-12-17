/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The shape of one light-art picture (docs/design/CIRA.md, "Light art"). A picture is a list of
 * stroked paths on a 120 × 120 box; the component draws them with stroke width 5, round caps and
 * joins, and adds the glow. Pictures are data, not JSX, so the same drawing serves the SVG
 * component, the poster PNG, the media-studio canvas and the tests.
 */

/** The only colours a picture may use; each is a CSS variable of the Çira tokens. */
export const TONES = ["rose", "sun", "leaf", "signal", "ember", "text"] as const;
export type Tone = (typeof TONES)[number];

/** The token values of the dark sky, for places that cannot read CSS variables (canvas, PNG). */
export const TONE_HEX: Record<Tone, string> = {
  rose: "#FF8A7A",
  sun: "#FFD25A",
  leaf: "#5BF0B0",
  signal: "#7DDCFF",
  ember: "#FF9A52",
  text: "#EEF3FF",
};

/**
 * Colours go through this helper and nowhere else, so paper mode and print can recolour them.
 * The token's dark-sky value is the fallback, so a picture is never invisible on a page that
 * has not defined the custom property.
 */
export const stroke = (token: Tone) => ({ stroke: `var(--${token}, ${TONE_HEX[token]})` });

/** The same tokens darkened for light grounds (paper mode, wool posters, light skies): 4.5:1 or better. */
export const TONE_HEX_PAPER: Record<Tone, string> = {
  rose: "#C0392B",
  sun: "#8F5F00",
  leaf: "#0B7A4B",
  signal: "#0A6A96",
  ember: "#B34700",
  text: "#1B2030",
};

/** CSS custom properties that recolour every picture inside an element for a light ground. */
export const PAPER_VARS = Object.fromEntries(TONES.map((t) => [`--${t}`, TONE_HEX_PAPER[t]])) as Record<string, string>;

export interface ArtPart {
  tone: Tone;
  /** SVG path data, absolute or relative, inside the 120 × 120 box with 8 units of margin. */
  d: string;
  /** Optional dash pattern, for dotted lines (rain, steam). */
  dash?: string;
}

export interface ArtDef {
  /** Plain English name: what the picture shows. Also its stable key for the interface. */
  name: string;
  /** Every emoji (without variation selector) that this picture stands for. */
  emoji: string[];
  parts: ArtPart[];
  /** Colour of the glow; defaults to the colour of the first part. */
  glow?: Tone;
  /**
   * Colour pictures only (red, blue, …): the colour itself is the meaning, so the stroke uses
   * this literal colour instead of a token. It is the one documented exception to the token rule.
   */
  literal?: string;
}

/** A path part. */
export const P = (tone: Tone, d: string, dash?: string): ArtPart => (dash ? { tone, d, dash } : { tone, d });
