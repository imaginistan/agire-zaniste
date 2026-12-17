/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { arc, circle, dot, ellipse, ngon, petals, rays, tilt } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** Sky, weather, plants, water and the elements. */
export const NATURE: ArtDef[] = [
  {
    name: "sun",
    emoji: ["☀️", "🌞"],
    glow: "sun",
    parts: [P("sun", circle(60, 60, 24)), P("ember", "M60 14v12M60 94v12M14 60h12M94 60h12M27 27l9 9M84 84l9 9M93 27l-9 9M36 84l-9 9")],
  },
  {
    name: "star",
    emoji: ["⭐"],
    glow: "signal",
    parts: [P("signal", "M60 14l13 30 33 4-25 22 8 32-29-17-29 17 8-32-25-22 33-4z"), P("sun", circle(60, 62, 5))],
  },
  {
    name: "moon",
    emoji: ["🌙"],
    parts: [
      P("sun", "M76 16A46 46 0 1 0 104 78A36 36 0 0 1 76 16z"),
      P("signal", dot(96, 30) + dot(106, 46)),
    ],
  },
  {
    name: "dark moon",
    emoji: ["🌑"],
    parts: [P("text", circle(60, 60, 40)), P("signal", circle(46, 48, 6) + circle(72, 64, 9) + circle(50, 78, 4))],
  },
  {
    name: "sparkles",
    emoji: ["✨"],
    parts: [
      P("sun", "M54 26C56 50 68 62 92 64C68 66 56 78 54 102C52 78 40 66 16 64C40 62 52 50 54 26z"),
      P("signal", "M92 12C93 20 98 25 106 26C98 27 93 32 92 40C91 32 86 27 78 26C86 25 91 20 92 12z"),
      P("text", "M94 88C95 93 98 96 103 97C98 98 95 101 94 106C93 101 90 98 85 97C90 96 93 93 94 88z"),
    ],
  },
  {
    name: "night sky",
    emoji: ["🌌"],
    parts: [
      P("signal", "M60 60C60 54 66 52 70 56C74 62 66 70 58 68C48 66 44 54 50 46C58 36 76 38 82 50C88 64 80 80 64 84C44 90 26 76 24 56"),
      P("sun", dot(92, 24) + dot(20, 28) + dot(98, 94) + dot(30, 98)),
    ],
  },
  {
    name: "tree",
    emoji: ["🌳", "🌲"],
    parts: [
      P("leaf", "M60 12C42 12 30 24 32 38C20 42 18 62 34 66C40 72 80 72 86 66C102 62 100 42 88 38C90 24 78 12 60 12z"),
      P("ember", "M60 70V108M60 92L48 82M60 84L72 74"),
    ],
  },
  {
    name: "sprout",
    emoji: ["🌱"],
    parts: [
      P("leaf", "M60 74C40 74 24 62 22 44C42 44 58 56 60 74zM60 62C60 42 76 26 98 24C98 46 82 60 60 62z"),
      P("ember", "M60 108V62M34 108H86"),
    ],
  },
  {
    name: "leaf",
    emoji: ["🍃", "🌿"],
    parts: [
      P("leaf", tilt(60, 58, 40, 22, -45)),
      P("ember", "M32 86L16 102"),
      P("sun", "M32 86L88 30M46 72L45 63M46 72L55 73M60 58L59 49M60 58L69 59M74 44L73 35M74 44L83 45"),
    ],
  },
  {
    name: "fallen leaf",
    emoji: ["🍂"],
    parts: [
      P("ember", "M60 14L68 34L84 28L80 46L100 48L86 62L96 78L72 74L68 90L60 80L52 90L48 74L24 78L34 62L20 48L40 46L36 28L52 34z"),
      P("sun", "M60 80V106"),
    ],
  },
  {
    name: "flower",
    emoji: ["🌸", "🌺", "🌼"],
    parts: [
      P("rose", petals(60, 46, 22, 14, 10, 5)),
      P("sun", circle(60, 46, 8)),
      P("leaf", "M60 78V108M60 98C70 90 82 92 90 100"),
    ],
  },
  {
    name: "wave",
    emoji: ["🌊"],
    parts: [
      P("signal", "M10 42C22 30 34 30 46 42C58 54 70 54 82 42C94 30 106 32 110 38"),
      P("text", "M10 64C22 52 34 52 46 64C58 76 70 76 82 64C94 52 106 54 110 60"),
      P("signal", "M10 86C22 74 34 74 46 86C58 98 70 98 82 86C94 74 106 76 110 82"),
    ],
  },
  {
    name: "drop",
    emoji: ["💧"],
    glow: "signal",
    parts: [
      P("signal", "M60 14C60 14 28 52 28 74C28 92 42 104 60 104C78 104 92 92 92 74C92 52 60 14 60 14z"),
      P("text", "M44 78C44 86 50 92 56 94"),
    ],
  },
  {
    name: "snowflake",
    emoji: ["❄️"],
    parts: [
      P("signal", rays(60, 60, 0, 46, 6)),
      P("text", [0, 1, 2, 3, 4, 5].map((i) => {
        const a = ((-90 + i * 60) * Math.PI) / 180;
        const bx = 60 + 30 * Math.cos(a);
        const by = 60 + 30 * Math.sin(a);
        const l = (da: number) => `M${bx.toFixed(1)} ${by.toFixed(1)}L${(bx + 12 * Math.cos(a + da)).toFixed(1)} ${(by + 12 * Math.sin(a + da)).toFixed(1)}`;
        return l(0.8) + l(-0.8);
      }).join("")),
    ],
  },
  {
    name: "flame",
    emoji: ["🔥"],
    parts: [
      P("ember", "M62 12C64 34 92 48 92 76C92 94 78 106 60 106C42 106 28 94 28 76C28 62 36 54 42 46C44 58 50 62 54 62C50 42 52 26 62 12z"),
      P("sun", "M60 106C50 106 46 98 46 90C46 80 54 76 58 66C64 76 74 82 74 92C74 100 68 106 60 106z"),
    ],
  },
  {
    name: "ice",
    emoji: ["🧊"],
    parts: [P("signal", ngon(60, 60, 42, 6)), P("text", "M60 60L24 39M60 60L96 39M60 60V102")],
  },
  {
    name: "steam",
    emoji: ["♨️"],
    parts: [
      P("rose", "M36 18C28 30 44 38 36 52M60 12C52 24 68 34 60 50M84 18C76 30 92 38 84 52"),
      P("text", "M22 68H98C98 90 82 104 60 104C38 104 22 90 22 68z"),
    ],
  },
  {
    name: "cloud",
    emoji: ["☁️"],
    parts: [P("text", "M32 88C14 88 10 62 30 58C28 38 52 28 66 40C76 28 100 36 98 56C112 60 112 88 94 88z")],
    glow: "signal",
  },
  {
    name: "rain",
    emoji: ["🌧️"],
    parts: [
      P("text", "M32 66C14 66 10 42 30 38C28 20 52 12 66 24C76 12 100 20 98 38C112 42 112 66 94 66z"),
      P("signal", "M36 82L30 98M58 82L52 98M80 82L74 98"),
    ],
  },
  {
    name: "mountain",
    emoji: ["⛰️", "🏔️"],
    parts: [
      P("text", "M12 96L42 42L58 68L76 40L108 96z"),
      P("signal", "M30 62L36 54L42 62L48 54L54 62"),
    ],
  },
  {
    name: "rainbow",
    emoji: ["🌈"],
    parts: [P("rose", arc(60, 90, 48, 180, 360)), P("sun", arc(60, 90, 36, 180, 360)), P("signal", arc(60, 90, 24, 180, 360))],
  },
  {
    name: "stone",
    emoji: ["🪨"],
    parts: [
      P("text", "M14 90L22 58L46 34L80 32L102 54L106 90z"),
      P("signal", "M46 34L54 62L22 58M54 62L70 90M80 32L72 56L102 54"),
    ],
  },
  {
    name: "log",
    emoji: ["🪵"],
    parts: [
      P("ember", "M36 36H92C100 36 106 46 106 60C106 74 100 84 92 84H36" + ellipse(36, 60, 12, 24)),
      P("sun", ellipse(36, 60, 5, 11) + "M58 48H78M66 72H86"),
    ],
  },
  {
    name: "lightning",
    emoji: ["⚡"],
    parts: [P("sun", "M70 10L30 66H56L48 110L92 50H66z")],
  },
  {
    name: "umbrella",
    emoji: ["☂️"],
    parts: [
      P("rose", "M12 62C12 34 34 18 60 18C86 18 108 34 108 62C100 54 90 54 84 62C78 54 66 54 60 62C54 54 42 54 36 62C30 54 20 54 12 62z"),
      P("ember", "M60 62V94C60 102 50 102 48 96"),
    ],
  },
];
