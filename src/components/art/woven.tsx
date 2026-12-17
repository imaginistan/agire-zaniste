/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { useId } from "react";

/**
 * What is left of the kilim looms: `WovenGrid`, the grid renderer of the lesson loom (studio), which
 * is a progress display and not a picture. Pictures are light art (`LightArt`).
 */

/** Merges runs of the same yarn on a row into one rect, so a grid is a few dozen rects. */
function runs(rows: string[], yarn: (ch: string) => string | undefined) {
  const out: { x: number; y: number; w: number; fill: string }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = yarn(ch);
      if (fill) out.push({ x, y, w: end - x, fill });
      x = end;
    }
  });
  return out;
}

/** Renders a grid as woven knots with a faint thread texture (the lesson loom). */
export function WovenGrid({ rows, yarn, className, label }: { rows: string[]; yarn: (ch: string) => string | undefined; className?: string; label?: string }) {
  const id = useId().replace(/:/g, "");
  const cells = runs(rows, yarn);
  const w = rows[0]?.length ?? 12;
  const h = rows.length;
  return (
    <svg
      viewBox={`-0.5 -0.5 ${w + 1} ${h + 1}`}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      shapeRendering="crispEdges"
    >
      <defs>
        <pattern id={`t${id}`} width="1" height="1" patternUnits="userSpaceOnUse">
          <rect x="0" y="0.48" width="1" height="0.08" fill="#000" opacity="0.16" />
          <rect x="0.48" y="0" width="0.06" height="0.5" fill="#fff" opacity="0.14" />
          <rect x="0" y="0.92" width="1" height="0.08" fill="#000" opacity="0.1" />
        </pattern>
        <clipPath id={`c${id}`}>
          {cells.map((c, i) => (
            <rect key={i} x={c.x} y={c.y} width={c.w} height={1} />
          ))}
        </clipPath>
      </defs>
      {cells.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={c.w} height={1.02} fill={c.fill} />
      ))}
      <rect x="0" y="0" width={w} height={h} fill={`url(#t${id})`} clipPath={`url(#c${id})`} />
    </svg>
  );
}
