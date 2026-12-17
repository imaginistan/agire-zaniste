/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { TONE_HEX, stroke } from "@/components/art/light/types";

/** The inside of a number keycap picture (ring and digit) without an outer svg, so a poster can embed it. */
export function KeycapShapes({ shown }: { shown: string }) {
  return (
    <>
      <circle style={stroke("ember")} cx="60" cy="60" r="46" />
      <text x="60" y="62" textAnchor="middle" dominantBaseline="central" fontSize={shown.length > 1 ? 46 : 62} fontWeight={800} stroke="none" style={{ fill: `var(--text, ${TONE_HEX.text})`, fontFamily: "inherit" }}>
        {shown}
      </text>
    </>
  );
}
