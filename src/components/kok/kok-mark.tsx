/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const LIGHTS: readonly (readonly [number, number])[] = [
  [126, 62],
  [146, 100],
  [148, 138],
  [126, 168],
  [100, 178],
  [74, 168],
  [52, 138],
  [54, 100],
  [74, 62],
];

/**
 * The school's mark (docs/design/KOK.md): ten lights in the outline of a flame with an ember inside.
 * It draws in the colour of the text around it, so it works on paper, at night and on the sky;
 * the ember keeps its own colour. Decorative: the link or heading around it carries the name.
 */
export function KokMark({ className = "mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="40 10 120 178" aria-hidden="true" focusable="false" data-kok-mark="">
      <path d="M100 22 L126 62 L146 100 L148 138 L126 168 L100 178 L74 168 L52 138 L54 100 L74 62 Z" fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
      <path className="mk-f" style={{ fill: "var(--k-ember-mark)" }} d="M100 18 C128 58 152 92 152 126 A52 52 0 0 1 48 126 C48 92 72 58 100 18 Z" transform="translate(55 78) scale(0.45)" />
      <g fill="currentColor">
        <circle cx="100" cy="22" r="11" />
        {LIGHTS.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="8.5" />
        ))}
      </g>
    </svg>
  );
}
