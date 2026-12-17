/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { circle, cog, dot, ellipse, ngon, poly, rect } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** The seams of a football: from each corner of the middle patch out to a fork that meets the rim. */
const BALL_SEAMS = [0, 1, 2, 3, 4]
  .map((i) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    const at = (r: number, da = 0) => `${(60 + r * Math.cos(a + da)).toFixed(1)} ${(60 + r * Math.sin(a + da)).toFixed(1)}`;
    return `M${at(14)}L${at(30)}M${at(30)}L${at(43, 0.32)}M${at(30)}L${at(43, -0.32)}`;
  })
  .join("");

/** Houses, furniture, vehicles, toys and tools. */
export const HOME: ArtDef[] = [
  {
    name: "house",
    emoji: ["🏠", "🏡"],
    parts: [
      P("rose", "M14 58L60 18L106 58"),
      P("text", "M28 50V102H92V50"),
      P("sun", "M52 102V76H68V102"),
    ],
  },
  {
    name: "building",
    emoji: ["🏢"],
    parts: [
      P("signal", rect(30, 12, 60, 92, 4) + "M52 104V88H68V104"),
      P("sun", rect(42, 26, 12, 10) + rect(66, 26, 12, 10) + rect(42, 46, 12, 10) + rect(66, 46, 12, 10) + rect(42, 66, 12, 10) + rect(66, 66, 12, 10)),
    ],
  },
  {
    name: "window",
    emoji: ["🪟"],
    parts: [P("signal", rect(18, 18, 84, 84, 6) + "M60 18V102M18 60H102"), P("sun", "M28 48L40 36")],
  },
  {
    name: "ladder",
    emoji: ["🪜"],
    parts: [
      P("ember", "M40 12L32 108M80 12L88 108"),
      P("sun", "M38 34H82M36 56H84M35 78H85M33 100H87"),
    ],
  },
  {
    name: "basket",
    emoji: ["🧺"],
    parts: [
      P("ember", "M16 52H104L94 102H26z"),
      P("sun", "M20 68H100M23 84H97"),
      P("text", "M34 52C34 14 86 14 86 52"),
    ],
  },
  {
    name: "teddy bear",
    emoji: ["🧸"],
    parts: [
      P("ember", circle(36, 24, 9) + circle(84, 24, 9) + circle(60, 42, 26) + "M34 102C30 78 44 72 60 72C76 72 90 78 86 102z"),
      P("sun", ellipse(60, 52, 10, 7) + dot(50, 36) + dot(70, 36) + dot(60, 48)),
    ],
  },
  {
    name: "car",
    emoji: ["🚗"],
    parts: [
      P("signal", "M10 76C10 68 16 64 22 64L36 42C38 38 42 36 48 36H72C78 36 82 38 86 42L98 64C104 64 110 68 110 76V86H10z"),
      P("sun", "M42 62L50 44H60V62zM66 62V44H72L82 62z"),
      P("text", circle(34, 88, 11) + circle(86, 88, 11)),
    ],
  },
  {
    name: "ball",
    emoji: ["⚽"],
    parts: [
      P("text", circle(60, 60, 44)),
      P("ember", "M60 46L73 56L68 71H52L47 56z"),
      P("signal", BALL_SEAMS),
    ],
  },
  {
    name: "balloon",
    emoji: ["🎈"],
    parts: [
      P("rose", "M60 14C34 14 26 40 34 60C40 74 52 80 60 84C68 80 80 74 86 60C94 40 86 14 60 14z"),
      P("text", "M60 84L54 92H66zM60 92C54 98 66 102 60 108"),
    ],
  },
  {
    name: "key",
    emoji: ["🔑"],
    parts: [
      P("sun", circle(34, 40, 20) + "M48 54L100 106"),
      P("ember", "M82 88L94 76M92 98L102 88"),
    ],
  },
  {
    name: "lock",
    emoji: ["🔒"],
    parts: [
      P("ember", rect(24, 52, 72, 52, 8)),
      P("sun", "M36 52V40C36 24 84 24 84 40V52"),
      P("text", dot(60, 74) + "M60 76V88"),
    ],
  },
  {
    name: "open lock",
    emoji: ["🔓"],
    parts: [
      P("ember", rect(24, 52, 72, 52, 8)),
      P("sun", "M36 52V40C36 24 70 22 76 38"),
      P("text", dot(60, 74) + "M60 76V88"),
    ],
  },
  {
    name: "hammer",
    emoji: ["🔨"],
    parts: [
      P("signal", poly(18, 40, 52, 12, 72, 34, 38, 62)),
      P("ember", "M54 46L98 102"),
    ],
  },
  {
    name: "bolt and nut",
    emoji: ["🔩"],
    parts: [
      P("text", ngon(60, 30, 20, 6)),
      P("signal", rect(48, 54, 24, 52, 3) + "M48 68H72M48 82H72M48 96H72"),
    ],
  },
  {
    name: "magnet",
    emoji: ["🧲"],
    parts: [
      P("rose", "M20 104V58C20 14 100 14 100 58V104H72V60C72 44 48 44 48 60V104z"),
      P("text", "M20 88H48M72 88H100"),
    ],
  },
  {
    name: "bulb",
    emoji: ["💡"],
    parts: [
      P("sun", "M60 12C40 12 26 26 26 44C26 58 34 66 42 76C46 82 46 86 46 90H74C74 86 74 82 78 76C86 66 94 58 94 44C94 26 80 12 60 12z"),
      P("ember", "M52 68V54C52 46 68 46 68 54V68"),
      P("text", "M48 100H72M52 108H68"),
    ],
  },
  {
    name: "flashlight",
    emoji: ["🔦"],
    parts: [
      P("sun", "M60 20V8M38 26L30 16M82 26L90 16"),
      P("signal", "M32 38H88L76 60H44z"),
      P("text", rect(44, 60, 32, 46, 6) + "M60 72V82"),
    ],
  },
  {
    name: "battery",
    emoji: ["🔋"],
    parts: [
      P("text", rect(14, 36, 80, 48, 6) + "M94 50H106V70H94"),
      P("leaf", "M30 50V70M46 50V70M62 50V70"),
    ],
  },
  {
    name: "phone",
    emoji: ["📱"],
    parts: [
      P("signal", rect(32, 10, 56, 100, 10)),
      P("text", rect(40, 28, 40, 54, 2)),
      P("sun", dot(60, 96)),
    ],
  },
  {
    name: "computer",
    emoji: ["💻", "🖥️"],
    parts: [
      P("signal", rect(24, 26, 72, 50, 5)),
      P("text", "M12 96L24 80H96L108 96z"),
      P("sun", "M36 44H66M36 58H54"),
    ],
  },
  {
    name: "robot",
    emoji: ["🤖"],
    parts: [
      P("signal", rect(28, 38, 64, 52, 12) + "M20 56V72M100 56V72"),
      P("sun", circle(46, 60, 6) + circle(74, 60, 6)),
      P("ember", "M60 38V22" + circle(60, 16, 5) + "M46 78H74"),
    ],
  },
  {
    name: "palette",
    emoji: ["🎨"],
    parts: [
      P("text", "M60 16C32 16 14 36 14 58C14 82 36 100 58 100C68 100 70 92 66 86C60 78 66 72 76 72H88C98 72 106 66 106 56C106 32 86 16 60 16z"),
      P("rose", circle(38, 50, 6) + circle(80, 46, 6)),
      P("sun", circle(58, 36, 6) + circle(36, 74, 6)),
    ],
  },
  {
    name: "bin",
    emoji: ["🗑"],
    parts: [
      P("signal", "M30 38L36 106H84L90 38z"),
      P("text", "M20 38H100M48 38V26H72V38"),
      P("sun", "M50 54V90M70 54V90"),
    ],
  },
  {
    name: "globe",
    emoji: ["🌐"],
    parts: [
      P("signal", circle(60, 60, 44)),
      P("text", ellipse(60, 60, 20, 44) + "M16 60H104M24 36Q60 46 96 36M24 84Q60 74 96 84"),
    ],
  },
  {
    name: "gear",
    emoji: ["⚙"],
    parts: [P("signal", cog(60, 60, 46, 36, 8)), P("sun", circle(60, 60, 14))],
  },
  {
    name: "tv",
    emoji: ["📺"],
    parts: [
      P("signal", rect(12, 34, 96, 66, 10)),
      P("sun", "M42 14L60 34L78 14"),
      P("text", rect(26, 46, 68, 42, 4)),
    ],
  },
];
