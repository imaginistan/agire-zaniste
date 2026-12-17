/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Small path builders so pictures stay short and exact. Every result is plain SVG path data. */

const n = (x: number) => Math.round(x * 10) / 10;
const pt = (x: number, y: number) => `${n(x)} ${n(y)}`;

/** A circle as two arcs. */
export const circle = (cx: number, cy: number, r: number) => `M${pt(cx - r, cy)}A${n(r)} ${n(r)} 0 1 0 ${pt(cx + r, cy)}A${n(r)} ${n(r)} 0 1 0 ${pt(cx - r, cy)}z`;

export const ellipse = (cx: number, cy: number, rx: number, ry: number) => `M${pt(cx - rx, cy)}A${n(rx)} ${n(ry)} 0 1 0 ${pt(cx + rx, cy)}A${n(rx)} ${n(ry)} 0 1 0 ${pt(cx - rx, cy)}z`;

/** An open polyline through the points. */
export const line = (...p: number[]) => {
  let d = "";
  for (let i = 0; i < p.length; i += 2) d += `${i === 0 ? "M" : "L"}${pt(p[i], p[i + 1])}`;
  return d;
};

/** A closed polygon through the points. */
export const poly = (...p: number[]) => `${line(...p)}z`;

/** A single round dot (a zero-length stroke with round caps). */
export const dot = (x: number, y: number) => `M${pt(x, y)}v.1`;

/** A rectangle with rounded corners. */
export function rect(x: number, y: number, w: number, h: number, r = 0): string {
  if (r <= 0) return poly(x, y, x + w, y, x + w, y + h, x, y + h);
  const q = n(r);
  return `M${pt(x + r, y)}H${n(x + w - r)}A${q} ${q} 0 0 1 ${pt(x + w, y + r)}V${n(y + h - r)}A${q} ${q} 0 0 1 ${pt(x + w - r, y + h)}H${n(x + r)}A${q} ${q} 0 0 1 ${pt(x, y + h - r)}V${n(y + r)}A${q} ${q} 0 0 1 ${pt(x + r, y)}z`;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A circular arc from angle a0 to a1 (degrees, 0 = right, 90 = down), drawn clockwise on screen. */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const sweep = ((a1 - a0) % 360 + 360) % 360;
  const x0 = cx + r * Math.cos(rad(a0));
  const y0 = cy + r * Math.sin(rad(a0));
  const x1 = cx + r * Math.cos(rad(a1));
  const y1 = cy + r * Math.sin(rad(a1));
  return `M${pt(x0, y0)}A${n(r)} ${n(r)} 0 ${sweep > 180 ? 1 : 0} 1 ${pt(x1, y1)}`;
}

/** A star (or any spiky shape): `points` tips between radius `outer` and `inner`. */
export function star(cx: number, cy: number, outer: number, inner: number, points: number, start = -90): string {
  const p: number[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = rad(start + (i * 180) / points);
    const r = i % 2 === 0 ? outer : inner;
    p.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  return poly(...p);
}

/** Short straight rays around a centre, like the sun's. */
export function rays(cx: number, cy: number, from: number, to: number, count: number, start = -90): string {
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = rad(start + (i * 360) / count);
    d += `M${pt(cx + from * Math.cos(a), cy + from * Math.sin(a))}L${pt(cx + to * Math.cos(a), cy + to * Math.sin(a))}`;
  }
  return d;
}

/** A regular polygon with `sides` sides and circumradius r. */
export function ngon(cx: number, cy: number, r: number, sides: number, start = -90): string {
  const p: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rad(start + (i * 360) / sides);
    p.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  return poly(...p);
}

/** An ellipse turned by `deg` degrees (leaves, petals, wings). */
export function tilt(cx: number, cy: number, rx: number, ry: number, deg: number): string {
  const a = rad(deg);
  const x0 = cx - rx * Math.cos(a);
  const y0 = cy - rx * Math.sin(a);
  const x1 = cx + rx * Math.cos(a);
  const y1 = cy + rx * Math.sin(a);
  return `M${pt(x0, y0)}A${n(rx)} ${n(ry)} ${n(deg)} 1 0 ${pt(x1, y1)}A${n(rx)} ${n(ry)} ${n(deg)} 1 0 ${pt(x0, y0)}z`;
}

/** A cog: `teeth` square-ish teeth between radius `inner` and `outer`. */
export function cog(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const p: number[] = [];
  const step = 360 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - 90;
    for (const [da, r] of [[-0.3 * step, inner], [-0.17 * step, outer], [0.17 * step, outer], [0.3 * step, inner]] as const) {
      p.push(cx + r * Math.cos(rad(a + da)), cy + r * Math.sin(rad(a + da)));
    }
  }
  return poly(...p);
}

/** Petals: `count` ellipses around a centre, each pointing outwards. */
export function petals(cx: number, cy: number, distance: number, rx: number, ry: number, count: number, start = -90): string {
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = start + (i * 360) / count;
    d += tilt(cx + distance * Math.cos(rad(a)), cy + distance * Math.sin(rad(a)), rx, ry, a);
  }
  return d;
}
