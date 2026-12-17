/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { circle, dot, poly } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** Instruments and the smallest things of science. */
export const SCIENCE: ArtDef[] = [
  {
    name: "microscope",
    emoji: ["🔬"],
    parts: [
      P("signal", poly(32, 18, 48, 10, 72, 54, 56, 62)),
      P("text", "M26 76H62M22 106H98M62 62C96 56 104 92 80 106"),
    ],
  },
  {
    name: "telescope",
    emoji: ["🔭"],
    parts: [
      P("signal", "M12 70L22 44L96 22L108 52z"),
      P("text", "M54 62L40 106M66 58L82 106"),
      P("sun", "M52 36L60 62"),
    ],
  },
  {
    name: "flask",
    emoji: ["🧪", "⚗️"],
    parts: [
      P("signal", "M48 14H72M52 14V46L24 96C20 106 26 108 32 108H88C94 108 100 106 96 96L68 46V14"),
      P("leaf", "M36 82C48 76 60 88 84 80"),
      P("sun", dot(58, 96) + dot(72, 62)),
    ],
  },
  {
    name: "scale",
    emoji: ["⚖️"],
    parts: [
      P("sun", "M60 14V102M34 106H86M18 32H102"),
      P("text", "M18 32L10 62M18 32L28 62M8 62H30C30 78 8 78 8 62zM102 32L92 62M102 32L110 62M90 62H112C112 78 90 78 90 62z"),
    ],
  },
  {
    name: "cell",
    emoji: ["🦠"],
    parts: [
      P("leaf", "M60 14C80 12 98 28 100 50C106 70 90 98 62 100C34 104 14 84 18 58C16 34 36 16 60 14z"),
      P("sun", circle(52, 52, 10) + circle(76, 76, 6) + dot(38, 78)),
    ],
  },
];
