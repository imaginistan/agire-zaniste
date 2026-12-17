/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { circle, dot, line, rect, tilt } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** Food and drink. */
export const FOOD: ArtDef[] = [
  {
    name: "apple",
    emoji: ["🍎"],
    glow: "rose",
    parts: [
      P("rose", "M60 40c-10-10-34-6-34 22 0 24 16 42 26 42 4 0 5-2 8-2s4 2 8 2c10 0 26-18 26-42 0-28-24-32-34-22z"),
      P("sun", "M60 40c0-10 4-17 10-21"),
      P("leaf", "M68 28c8-9 20-9 26-5-4 9-16 12-26 5z"),
    ],
  },
  {
    name: "grapes",
    emoji: ["🍇"],
    parts: [
      P("rose", circle(40, 54, 10) + circle(60, 54, 10) + circle(80, 54, 10) + circle(50, 72, 10) + circle(70, 72, 10) + circle(60, 90, 10)),
      P("sun", "M60 44V30"),
      P("leaf", tilt(78, 26, 15, 7, -20)),
    ],
  },
  {
    name: "banana",
    emoji: ["🍌"],
    parts: [
      P("sun", "M28 18L44 20C46 52 66 72 100 70C106 70 106 80 100 84C54 100 18 76 28 18z"),
      P("leaf", "M28 18L30 10"),
    ],
  },
  {
    name: "pear",
    emoji: ["🍐"],
    parts: [
      P("leaf", "M60 28C50 28 48 44 44 58C30 70 28 98 60 98C92 98 90 70 76 58C72 44 70 28 60 28z"),
      P("ember", "M60 28C60 20 62 16 66 12"),
      P("sun", tilt(76, 18, 10, 5, -25)),
    ],
  },
  {
    name: "orange fruit",
    emoji: ["🍊"],
    parts: [
      P("ember", circle(60, 68, 34)),
      P("leaf", "M60 34V24" + tilt(74, 26, 12, 6, -25)),
      P("sun", "M42 62C44 54 50 48 58 46"),
    ],
  },
  {
    name: "tomato",
    emoji: ["🍅"],
    parts: [
      P("rose", "M24 66C24 46 40 40 60 44C80 40 96 46 96 66C96 88 80 98 60 98C40 98 24 88 24 66z"),
      P("leaf", "M60 44L44 38M60 44L76 38M60 44L52 30M60 44L68 30M60 44V28"),
    ],
  },
  {
    name: "watermelon",
    emoji: ["🍉"],
    parts: [
      P("leaf", "M14 48H106C106 80 86 100 60 100C34 100 14 80 14 48z"),
      P("rose", "M26 48C26 72 42 86 60 86C78 86 94 72 94 48"),
      P("text", dot(44, 62) + dot(60, 72) + dot(76, 62)),
    ],
  },
  {
    name: "bread",
    emoji: ["🍞"],
    parts: [
      P("ember", "M20 66C14 42 36 28 60 28C84 28 106 42 100 66C100 86 98 94 90 94H30C22 94 20 86 20 66z"),
      P("sun", "M44 46L40 66M60 42L58 64M76 46L74 66"),
    ],
  },
  {
    name: "milk",
    emoji: ["🥛"],
    parts: [
      P("text", "M32 20H88L82 100H38z"),
      P("signal", "M35 44C45 38 52 50 60 44C68 38 75 50 85 44"),
    ],
  },
  {
    name: "egg",
    emoji: ["🥚"],
    parts: [
      P("text", "M60 16C40 16 28 54 28 72C28 90 42 102 60 102C78 102 92 90 92 72C92 54 80 16 60 16z"),
      P("sun", "M46 74C46 82 52 88 58 90"),
    ],
  },
  {
    name: "spoon",
    emoji: ["🥄"],
    parts: [
      P("text", tilt(40, 40, 22, 14, 45)),
      P("sun", line(56, 56, 98, 98)),
    ],
  },
  {
    name: "salt",
    emoji: ["🧂"],
    parts: [
      P("signal", "M40 40C32 60 30 82 34 104H86C90 82 88 60 80 40"),
      P("text", rect(38, 22, 44, 18, 5)),
      P("sun", dot(50, 31) + dot(60, 31) + dot(70, 31)),
    ],
  },
  {
    name: "seed",
    emoji: ["🌰"],
    parts: [
      P("sun", "M34 62C34 88 48 102 60 102C72 102 86 88 86 62z"),
      P("ember", "M26 64C26 40 40 30 60 30C80 30 94 40 94 64zM60 30V18M42 42L40 58M60 40V60M78 42L80 58"),
    ],
  },
];
