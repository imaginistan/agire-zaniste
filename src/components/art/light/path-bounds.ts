/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Rough bounds of SVG path data, used by the tests to prove that every picture stays inside its
 * 120 × 120 box with a margin. It walks the commands, samples curves and arcs, and tracks the
 * extreme points; it is not a renderer.
 */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const TOKEN = /([MmLlHhVvCcSsQqTtAaZz])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi;
const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

export function pathBounds(d: string): Bounds {
  const b: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const add = (x: number, y: number) => {
    b.minX = Math.min(b.minX, x);
    b.maxX = Math.max(b.maxX, x);
    b.minY = Math.min(b.minY, y);
    b.maxY = Math.max(b.maxY, y);
  };
  const tokens: (string | number)[] = [];
  for (const m of d.matchAll(TOKEN)) tokens.push(m[1] ?? Number(m[2]));
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let lastCtrl: [number, number] | null = null;
  let lastQuad: [number, number] | null = null;
  const num = (): number => {
    const t = tokens[i++];
    if (typeof t !== "number") throw new Error(`path: number expected in "${d}"`);
    return t;
  };
  while (i < tokens.length) {
    if (typeof tokens[i] === "string") cmd = tokens[i++] as string;
    else if (cmd === "M") cmd = "L";
    else if (cmd === "m") cmd = "l";
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    if (!(up in ARITY)) throw new Error(`path: unknown command ${cmd}`);
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    if (up === "Z") {
      x = sx;
      y = sy;
      lastCtrl = lastQuad = null;
      continue;
    }
    if (up === "M" || up === "L") {
      x = ox + num();
      y = oy + num();
      if (up === "M") {
        sx = x;
        sy = y;
      }
      add(x, y);
      lastCtrl = lastQuad = null;
    } else if (up === "H") {
      x = ox + num();
      add(x, y);
      lastCtrl = lastQuad = null;
    } else if (up === "V") {
      y = oy + num();
      add(x, y);
      lastCtrl = lastQuad = null;
    } else if (up === "C" || up === "S") {
      let c1: [number, number];
      if (up === "C") c1 = [ox + num(), oy + num()];
      else c1 = lastCtrl ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
      const c2: [number, number] = [ox + num(), oy + num()];
      const e: [number, number] = [ox + num(), oy + num()];
      for (let k = 1; k <= 16; k++) {
        const t = k / 16;
        const u = 1 - t;
        add(u * u * u * x + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * e[0], u * u * u * y + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * e[1]);
      }
      x = e[0];
      y = e[1];
      lastCtrl = c2;
      lastQuad = null;
    } else if (up === "Q" || up === "T") {
      let c: [number, number];
      if (up === "Q") c = [ox + num(), oy + num()];
      else c = lastQuad ? [2 * x - lastQuad[0], 2 * y - lastQuad[1]] : [x, y];
      const e: [number, number] = [ox + num(), oy + num()];
      for (let k = 1; k <= 16; k++) {
        const t = k / 16;
        const u = 1 - t;
        add(u * u * x + 2 * u * t * c[0] + t * t * e[0], u * u * y + 2 * u * t * c[1] + t * t * e[1]);
      }
      x = e[0];
      y = e[1];
      lastQuad = c;
      lastCtrl = null;
    } else {
      // Elliptical arc, SVG implementation notes F.6.5.
      let rx = Math.abs(num());
      let ry = Math.abs(num());
      const phi = (num() * Math.PI) / 180;
      const large = num() !== 0;
      const sweep = num() !== 0;
      const ex = ox + num();
      const ey = oy + num();
      if (rx === 0 || ry === 0 || (ex === x && ey === y)) {
        add(ex, ey);
      } else {
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        const dx = (x - ex) / 2;
        const dy = (y - ey) / 2;
        const x1 = cp * dx + sp * dy;
        const y1 = -sp * dx + cp * dy;
        const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
        if (lam > 1) {
          rx *= Math.sqrt(lam);
          ry *= Math.sqrt(lam);
        }
        const num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
        const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
        const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num2 / den));
        const cxp = (co * rx * y1) / ry;
        const cyp = (-co * ry * x1) / rx;
        const cx = cp * cxp - sp * cyp + (x + ex) / 2;
        const cy = sp * cxp + cp * cyp + (y + ey) / 2;
        const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
        const t1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry);
        let dt = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry);
        if (!sweep && dt > 0) dt -= 2 * Math.PI;
        if (sweep && dt < 0) dt += 2 * Math.PI;
        for (let k = 0; k <= 48; k++) {
          const t = t1 + (dt * k) / 48;
          add(cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp);
        }
      }
      x = ex;
      y = ey;
      lastCtrl = lastQuad = null;
    }
  }
  return b;
}
