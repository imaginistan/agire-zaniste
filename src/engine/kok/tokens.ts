/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Kök tokens: the interface colours of the school, derived from one study of a tree under a sky.
 *
 * Every colour starts from the study's own tables (the sky by sun elevation, the inks of the four
 * seasons, the trunk ink, the soil, the pale root and the ember). `deriveKokTokens` turns them into
 * interface colours and moves each text colour away from its grounds until it reaches the contrast
 * it needs, so a season can never make text unreadable. Pure functions: no DOM, no clock.
 */

export type Rgb = [number, number, number];
export type KokSeason = "spring" | "summer" | "autumn" | "winter";
export type KokVerb = "learn" | "make" | "share" | "teach" | "develop" | "fruit";
type Colour = Rgb | string;

export const KOK_SEASONS: readonly KokSeason[] = ["spring", "summer", "autumn", "winter"];
export const KOK_VERBS: readonly KokVerb[] = ["learn", "make", "share", "teach", "develop", "fruit"];

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function hexToRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}
const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const asRgb = (c: Colour): Rgb => (typeof c === "string" ? hexToRgb(c) : c);

/** sRGB to Oklab. */
function toLab(c: Rgb): Rgb {
  const r = toLinear(c[0]);
  const g = toLinear(c[1]);
  const b = toLinear(c[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Oklab to sRGB, clipped to the gamut. */
function fromLab(L: Rgb): Rgb {
  const l = Math.pow(L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2], 3);
  const m = Math.pow(L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2], 3);
  const s = Math.pow(L[0] - 0.0894841775 * L[1] - 1.291485548 * L[2], 3);
  const lin: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return [clamp(toSrgb(clamp(lin[0], 0, 1)), 0, 1), clamp(toSrgb(clamp(lin[1], 0, 1)), 0, 1), clamp(toSrgb(clamp(lin[2], 0, 1)), 0, 1)];
}

/** Mixes two colours in Oklab, so a blend never passes through mud. */
export function mix(a: Colour, b: Colour, t: number): Rgb {
  const x = toLab(asRgb(a));
  const y = toLab(asRgb(b));
  return fromLab([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
}

export function withLightness(c: Colour, delta: number): Rgb {
  const L = toLab(asRgb(c));
  L[0] = clamp(L[0] + delta, 0, 1);
  return fromLab(L);
}

function desaturate(c: Colour, k: number): Rgb {
  const L = toLab(asRgb(c));
  L[1] *= 1 - k;
  L[2] *= 1 - k;
  return fromLab(L);
}

/** A CSS colour string, with alpha when it is below one. */
export function cssColour(c: Colour, alpha?: number): string {
  const v = asRgb(c);
  const r = Math.round(v[0] * 255);
  const g = Math.round(v[1] * 255);
  const b = Math.round(v[2] * 255);
  return alpha === undefined || alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

export function toHex(c: Colour): string {
  return `#${asRgb(c)
    .map((v) => Math.round(v * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function luminance(c: Colour): number {
  const v = asRgb(c);
  return 0.2126 * toLinear(v[0]) + 0.7152 * toLinear(v[1]) + 0.0722 * toLinear(v[2]);
}

/** WCAG 2 contrast ratio between two colours. */
export function contrast(a: Colour, b: Colour): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Moves lightness away from every ground until the colour reaches the contrast it needs on all of them. */
export function ensureContrast(foreground: Colour, grounds: Colour[], min: number): Rgb {
  let c = asRgb(foreground);
  const g = grounds.map(asRgb);
  const direction = luminance(g[0]) > 0.18 ? -1 : 1;
  for (let i = 0; i < 60 && g.some((ground) => contrast(c, ground) < min); i++) c = withLightness(c, direction * 0.012);
  return c;
}

interface SeasonStudy {
  haze: string;
  hazeWeight: number;
  desaturation: number;
  day: [string, string, string];
  night: [string, string, string];
}

/** The study's own tables, unchanged. */
const SEASON_STUDY: Record<KokSeason, SeasonStudy> = {
  spring: { haze: "#dfeacf", hazeWeight: 0.14, desaturation: 0, day: ["#4d7d1f", "#8db23c", "#cc7f92"], night: ["#a8cb8a", "#d3e4a2", "#e7b3bf"] },
  summer: { haze: "#f1e0b4", hazeWeight: 0.18, desaturation: 0, day: ["#b07c12", "#6a7820", "#b5301d"], night: ["#ebc76a", "#c2c87e", "#e8836d"] },
  autumn: { haze: "#e8c88a", hazeWeight: 0.16, desaturation: 0, day: ["#8a3c14", "#851629", "#b8731a"], night: ["#dc935a", "#de6b74", "#e8b866"] },
  winter: { haze: "#dde4ea", hazeWeight: 0.34, desaturation: 0.32, day: ["#22252b", "#62809a", "#8b1b26"], night: ["#eef2f5", "#a8bdcf", "#d47474"] },
};

/** Five sky stops, zenith to horizon, by sun elevation in degrees. */
const SKY: { elevation: number; stops: string[] }[] = [
  { elevation: -30, stops: ["#05070d", "#080b14", "#0c111b", "#111720", "#151b24"] },
  { elevation: -14, stops: ["#070b17", "#0b1324", "#111b30", "#1a2337", "#242c3a"] },
  { elevation: -8, stops: ["#0d1731", "#192950", "#2b3e66", "#4e5a78", "#80777f"] },
  { elevation: -3, stops: ["#21345e", "#536890", "#a99fae", "#e6b9a0", "#f2d79e"] },
  { elevation: 1, stops: ["#3a5d91", "#839fc0", "#d8cabd", "#f2d0a2", "#f7e3b6"] },
  { elevation: 6, stops: ["#4171a7", "#8cafd0", "#d6dbd4", "#efdfbb", "#f4ead0"] },
  { elevation: 14, stops: ["#2f5f9a", "#6a97c4", "#afc9dc", "#d8e2e2", "#e8ebe5"] },
  { elevation: 30, stops: ["#285a98", "#5089c0", "#9dbfdc", "#cadced", "#e3ebef"] },
  { elevation: 60, stops: ["#1f4f91", "#4a82bd", "#93b9de", "#c2d8ec", "#dfe9f0"] },
];

export interface KokPalette {
  season: KokSeason;
  dark: boolean;
  /** Sky from zenith (0) to horizon (4). */
  stops: Rgb[];
  inkDark: Rgb;
  bone: Rgb;
  live: Rgb[];
  ember: Rgb;
  soil: Rgb;
}

/** The study's palette at a fixed sun: a bright late morning by day, deep night by dark. */
export function studyPalette(season: KokSeason, dark: boolean): KokPalette {
  const elevation = dark ? -22 : 30;
  let i = 0;
  while (i < SKY.length - 2 && elevation > SKY[i + 1].elevation) i++;
  const A = SKY[i];
  const B = SKY[i + 1];
  const t = smooth(0, 1, (elevation - A.elevation) / (B.elevation - A.elevation));
  const study = SEASON_STUDY[season];
  const day = smooth(-4, 10, elevation);
  const night = 1 - smooth(-16, -4, elevation);
  let stops = A.stops.map((c, j) => mix(c, B.stops[j], t));
  stops = stops.map((c, j) => mix(c, study.haze, study.hazeWeight * day * (0.25 + (0.75 * j) / 4)));
  if (study.desaturation) stops = stops.map((c) => desaturate(c, study.desaturation * (0.5 + 0.5 * day)));
  if (season === "summer") stops[0] = mix(stops[0], "#1d4a8c", 0.22 * day);
  if (season === "winter") stops = stops.map((c, j) => mix(c, "#1b2431", 0.22 * night * (j / 4)));
  const inkDark = mix("#16171b", stops[0], 0.1);
  const bone = mix("#ece5d4", stops[4], 0.14);
  const live = (dark ? study.night : study.day).map(hexToRgb);
  const ember = dark ? hexToRgb(season === "winter" ? "#e9a06a" : "#e58a4a") : hexToRgb(season === "summer" ? "#b23a1a" : "#a4361b");
  const soil = mix(mix("#06070a", stops[2], 0.18), mix("#33291f", stops[4], 0.1), smooth(-6, 8, elevation));
  return { season, dark, stops, inkDark, bone, live, ember, soil };
}

/**
 * One hue per verb, from the study: Learn is the sky the crown grows into, Make the spring leaf,
 * Share the summer wheat, Teach the blossom, Develop the pomegranate of autumn. A step that gives
 * form is a fig, in the dusk violet of the study's sky.
 */
const VERB_STUDY: Record<"day" | "night", Record<KokVerb, string>> = {
  day: { learn: "#2f5f9a", make: "#4d7d1f", share: "#b07c12", teach: "#cc7f92", develop: "#851629", fruit: "#4e4a86" },
  night: { learn: "#9dbfdc", make: "#a8cb8a", share: "#ebc76a", teach: "#e7b3bf", develop: "#de6b74", fruit: "#b8b0e6" },
};
const ACCENT_INDEX: Record<KokSeason, number> = { spring: 0, summer: 1, autumn: 1, winter: 1 };

/** Minimum contrast each kind of token keeps on the page grounds (paper and surface). */
export const KOK_CONTRAST = { ink: 12, ink2: 7, ink3: 4.6, verbText: 4.6, verbShape: 3.2, accent: 4.8, edge: 3.2, status: 4.8, emberLabel: 4.6 } as const;

export type KokTokens = Record<string, string>;

/** Interface colours for one season and scheme, as CSS custom properties (`--paper`, `--ink` …). */
export function deriveKokTokens(season: KokSeason, dark: boolean): KokTokens {
  const p = studyPalette(season, dark);
  const st = p.stops;
  const t: KokTokens = {};
  let paper: Rgb;
  let surf: Rgb;
  let ink: Rgb;
  let ink2: Rgb;
  let ink3: Rgb;
  if (!dark) {
    // The low sky of the study, lifted; never yellowed toward cream.
    const lifted = toLab(mix(mix(st[3], st[4], 0.35), "#ffffff", 0.66));
    lifted[2] = Math.min(lifted[2], -0.002);
    paper = fromLab(lifted);
    surf = mix(paper, "#ffffff", 0.6);
    ink = ensureContrast(mix(p.inkDark, p.soil, 0.25), [paper, surf], KOK_CONTRAST.ink);
    ink2 = ensureContrast(mix(p.soil, "#3c342b", 0.4), [paper, surf], KOK_CONTRAST.ink2);
    ink3 = ensureContrast(mix(p.soil, paper, 0.25), [paper, surf], KOK_CONTRAST.ink3);
  } else {
    paper = mix(st[2], st[3], 0.45);
    surf = withLightness(mix(paper, st[4], 0.55), 0.025);
    ink = ensureContrast(p.bone, [paper, surf], KOK_CONTRAST.ink);
    ink2 = ensureContrast(mix(p.bone, paper, 0.22), [paper, surf], KOK_CONTRAST.ink2);
    ink3 = ensureContrast(mix(p.bone, paper, 0.38), [paper, surf], KOK_CONTRAST.ink3);
  }
  const grounds = [paper, surf];
  const verbs = VERB_STUDY[dark ? "night" : "day"];
  for (const verb of KOK_VERBS) {
    t[`--v-${verb}`] = toHex(ensureContrast(verbs[verb], grounds, KOK_CONTRAST.verbShape));
    t[`--v-${verb}-t`] = toHex(ensureContrast(verbs[verb], grounds, KOK_CONTRAST.verbText));
  }
  const accent = season === "spring" && !dark ? p.live[0] : p.live[ACCENT_INDEX[season]];
  const emberButton = dark ? p.ember : ensureContrast(p.ember, ["#ffffff"], 5.2);
  let emberOn = dark ? hexToRgb("#16120f") : hexToRgb("#ffffff");
  if (dark && contrast(emberOn, emberButton) < KOK_CONTRAST.emberLabel) emberOn = hexToRgb("#000000");
  // The soil band under the tree.
  const soil = dark ? mix(p.soil, "#0b0e14", 0.2) : mix(studyPalette(season, false).soil, "#2b241e", 0.25);
  const soilInk = ensureContrast(dark ? p.bone : hexToRgb("#efe9dd"), [soil], 11);
  const soil2 = ensureContrast(mix(soilInk, soil, 0.3), [soil], 5.2);
  const field = dark ? mix(soil, "#000000", 0.35) : mix(paper, "#ffffff", 0.5);
  const fieldInk = ensureContrast(ink, [field], 12);
  const fieldPlaceholder = ensureContrast(mix(ink3, field, 0.1), [field], 4.8);
  const rule = dark ? mix(p.bone, paper, 0.62) : mix(ink2, paper, 0.45);
  const edge = ensureContrast(mix(ink2, paper, 0.25), grounds, KOK_CONTRAST.edge);

  t["--paper"] = toHex(paper);
  t["--surf"] = toHex(surf);
  t["--wash"] = toHex(mix(paper, dark ? st[1] : st[3], dark ? 0.35 : 0.22));
  t["--ink"] = toHex(ink);
  t["--ink2"] = toHex(ink2);
  t["--ink3"] = toHex(ink3);
  t["--rule"] = toHex(rule);
  t["--edge"] = toHex(edge);
  t["--hair"] = toHex(mix(rule, paper, 0.45));
  t["--acc"] = toHex(ensureContrast(accent, grounds, KOK_CONTRAST.accent));
  t["--acc-g"] = toHex(ensureContrast(accent, grounds, 3.2));
  t["--ember"] = toHex(emberButton);
  t["--ember-on"] = toHex(emberOn);
  t["--ember-h"] = toHex(withLightness(emberButton, dark ? 0.06 : -0.06));
  t["--ember-mark"] = toHex(p.ember);
  t["--soil"] = toHex(soil);
  t["--soil-ink"] = toHex(soilInk);
  t["--soil-2"] = toHex(soil2);
  t["--soil-rule"] = toHex(mix(soilInk, soil, 0.72));
  t["--field"] = toHex(field);
  t["--field-ink"] = toHex(fieldInk);
  t["--field-ph"] = toHex(fieldPlaceholder);
  t["--sky0"] = toHex(st[0]);
  t["--sky1"] = toHex(st[1]);
  t["--sky4"] = toHex(st[4]);
  t["--focus"] = toHex(dark ? p.bone : ink);
  t["--ok"] = toHex(ensureContrast(dark ? "#a8cb8a" : "#4d7d1f", grounds, KOK_CONTRAST.status));
  t["--warn"] = toHex(ensureContrast(dark ? "#de6b74" : "#851629", grounds, KOK_CONTRAST.status));
  return t;
}

/** The season of a date in the northern hemisphere, where the school's first languages live. */
export function seasonOf(date: Date): KokSeason {
  const month = date.getMonth();
  return month >= 2 && month <= 4 ? "spring" : month >= 5 && month <= 7 ? "summer" : month >= 8 && month <= 10 ? "autumn" : "winter";
}
