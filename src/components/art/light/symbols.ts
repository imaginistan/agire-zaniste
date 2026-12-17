/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { circle, poly } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** Arrows and signs. */
export const SYMBOLS: ArtDef[] = [
  { name: "arrow down", emoji: ["⬇️"], parts: [P("ember", "M60 14V100M34 74L60 100L86 74")] },
  { name: "arrow up", emoji: ["⬆️"], parts: [P("ember", "M60 106V20M34 46L60 20L86 46")] },
  { name: "arrow right", emoji: ["➡️"], parts: [P("ember", "M14 60H100M74 34L100 60L74 86")] },
  { name: "arrow both ways", emoji: ["↔️"], parts: [P("ember", "M16 60H104M36 40L16 60L36 80M84 40L104 60L84 80")] },
  { name: "arrow up and over", emoji: ["⤴️"], parts: [P("ember", "M24 100C24 60 44 38 92 38M72 18L92 38L72 58")] },
  { name: "repeat", emoji: ["🔁"], parts: [P("signal", "M26 52C26 32 44 24 62 24H92M80 12L94 24L80 36M94 68C94 88 76 96 58 96H28M40 84L26 96L40 108")] },
  { name: "play", emoji: ["▶️"], parts: [P("leaf", poly(38, 20, 98, 60, 38, 100))] },
  { name: "previous", emoji: ["⏮"], parts: [P("signal", "M24 22V98" + poly(96, 22, 46, 60, 96, 98))] },
  { name: "next", emoji: ["⏭"], parts: [P("signal", "M96 22V98" + poly(24, 22, 74, 60, 24, 98))] },
  {
    name: "stopwatch",
    emoji: ["⏱"],
    parts: [P("signal", circle(60, 68, 38) + "M48 14H72M60 14V30"), P("sun", "M60 68V46M60 68L76 76")],
  },
];
