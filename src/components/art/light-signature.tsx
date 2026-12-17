/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { lightSignature, SIGNATURE_SIZE } from "@/engine/light-signature";

/**
 * The light signature as a picture: an 8 × 8 grid of lights (ember where bright, signal where
 * dim, the line colour where unlit). Lit lights are also larger, so the meaning is not colour
 * alone. `label` is the accessible name; the digest itself is shown by the caller as text.
 */
export function LightSignature({ digest, className, label }: { digest: string; className?: string; label?: string }) {
  const grid = lightSignature(digest);
  const step = 16;
  const size = SIGNATURE_SIZE * step;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      data-light-signature={digest.slice(0, 8)}
    >
      {grid.map((row, y) =>
        row.map((level, x) => (
          <circle
            key={`${x}-${y}`}
            cx={x * step + step / 2}
            cy={y * step + step / 2}
            r={level === 0 ? 4.5 : level === 1 ? 5.5 : 6.5}
            style={{ fill: level === 2 ? "var(--ember, #FF9A52)" : level === 1 ? "var(--signal, #7DDCFF)" : "var(--line, #3A4C7A)", filter: level === 0 ? undefined : `drop-shadow(0 0 3px ${level === 2 ? "var(--ember, #FF9A52)" : "var(--signal, #7DDCFF)"})` }}
          />
        )),
      )}
    </svg>
  );
}
