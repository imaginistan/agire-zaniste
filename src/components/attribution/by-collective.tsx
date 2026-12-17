/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { project } from "@config/project";

/**
 * The collective's signature in the footer (docs/DECISIONS.md #75): its mark in one colour and the
 * words "by <collective>", as one quiet link to the collective's site. It sits under the founders'
 * credit and never replaces it. The mark is drawn here, so nothing is fetched; the link sends no
 * referrer. With an empty `project.collectiveUrl` nothing is drawn.
 */
export function ByCollective({ label }: { label: string }) {
  if (!project.collectiveUrl) return null;
  return (
    <a href={project.collectiveUrl} className="by-collective" rel="noreferrer noopener" referrerPolicy="no-referrer" data-by-collective="">
      <svg viewBox="60 40 340 380" aria-hidden="true" focusable="false">
        <circle cx="213" cy="110" r="52" stroke="none" />
        <polygon points="167,183 260,183 260,263.7 167,304.9" stroke="none" />
        <polygon points="201,305.9 294,264.6 294,402 201,402" stroke="none" />
        <line x1="88" y1="348" x2="372" y2="222" strokeWidth="11" fill="none" />
      </svg>
      <span dir="ltr">{label}</span>
    </a>
  );
}
