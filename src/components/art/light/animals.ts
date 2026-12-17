/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { circle, dot, ellipse, poly, tilt } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** Animals: one animal each, side or front view, whichever is the most typical silhouette. */
export const ANIMALS: ArtDef[] = [
  {
    name: "fish",
    emoji: ["🐟", "🐠"],
    glow: "signal",
    parts: [
      P("signal", "M14 60c14-24 44-30 66-14l22-16v60L80 74C58 90 28 84 14 60z"),
      P("sun", circle(38, 55, 3.5)),
      P("signal", "M58 48c5 7 5 17 0 24"),
    ],
  },
  {
    name: "cat",
    emoji: ["🐱", "🐈"],
    parts: [
      P("ember", "M26 56L26 24L48 38Q60 34 72 38L94 24L94 56C94 78 78 94 60 94C42 94 26 78 26 56z"),
      P("sun", dot(45, 58) + dot(75, 58) + poly(56, 68, 64, 68, 60, 74)),
      P("text", "M10 66L30 70M10 82L30 76M110 66L90 70M110 82L90 76"),
    ],
  },
  {
    name: "dog",
    emoji: ["🐶", "🐕"],
    parts: [
      P("ember", "M40 30C50 24 70 24 80 30C88 50 88 72 80 84C72 94 48 94 40 84C32 72 32 50 40 30z"),
      P("signal", "M40 32C28 26 16 38 18 62C20 72 30 72 36 62M80 32C92 26 104 38 102 62C100 72 90 72 84 62"),
      P("sun", dot(50, 54) + dot(70, 54) + ellipse(60, 70, 6, 4) + "M60 74V82M52 84Q60 90 68 84"),
    ],
  },
  {
    name: "horse",
    emoji: ["🐴", "🐎"],
    parts: [
      P("ember", "M78 14L72 34C54 38 40 54 32 76C28 86 32 96 42 97C50 98 54 92 58 86C64 78 74 78 80 86L86 106H106C106 70 100 40 88 26z"),
      P("sun", "M80 32C88 46 92 62 92 84"),
      P("text", dot(60, 56) + dot(38, 86)),
    ],
  },
  {
    name: "bird",
    emoji: ["🐦"],
    parts: [
      P("signal", "M10 44L36 54C38 38 52 30 66 32C70 20 88 20 92 32L96 36C94 70 76 88 52 88C38 88 30 76 34 64z"),
      P("sun", "M92 32L108 40L94 46" + dot(80, 32)),
      P("ember", "M46 62C52 76 70 76 80 62M54 88V106M70 88V104M46 106H62M62 104H78"),
    ],
  },
  {
    name: "sheep",
    emoji: ["🐑"],
    parts: [
      P("text", "M34 56C16 52 18 28 38 30C44 14 74 14 80 30C100 28 102 52 86 56"),
      P("signal", "M44 42C40 72 50 98 60 98C70 98 80 72 76 42" + tilt(26, 68, 13, 6, 25) + tilt(94, 68, 13, 6, -25)),
      P("sun", dot(51, 64) + dot(69, 64) + "M55 82Q60 87 65 82"),
    ],
  },
  {
    name: "cow",
    emoji: ["🐄", "🐮"],
    parts: [
      P("text", "M36 36C44 30 76 30 84 36C90 60 86 96 60 98C34 96 30 60 36 36zM34 48C26 42 16 44 14 48C18 56 28 56 35 54M86 48C94 42 104 44 106 48C102 56 92 56 85 54"),
      P("sun", "M38 34C30 28 26 22 22 16M82 34C90 28 94 22 98 16" + dot(49, 56) + dot(71, 56)),
      P("rose", ellipse(60, 82, 17, 11) + dot(53, 82) + dot(67, 82)),
    ],
  },
  {
    name: "bee",
    emoji: ["🐝"],
    parts: [
      P("sun", ellipse(68, 70, 30, 22) + "M58 50Q54 70 58 90M76 49Q72 70 76 91"),
      P("signal", tilt(60, 34, 10, 18, -20) + tilt(82, 34, 10, 18, 20)),
      P("ember", circle(30, 66, 10) + dot(27, 64) + "M98 70L108 70M24 58C20 52 18 48 14 46"),
    ],
  },
  {
    name: "butterfly",
    emoji: ["🦋"],
    parts: [
      P("signal", tilt(38, 42, 26, 16, -35) + tilt(82, 42, 26, 16, 35)),
      P("rose", tilt(44, 78, 18, 12, 30) + tilt(76, 78, 18, 12, -30)),
      P("sun", "M60 34V96M60 34C58 26 52 20 46 18M60 34C62 26 68 20 74 18"),
    ],
  },
  {
    name: "paw",
    emoji: ["🐾"],
    parts: [
      P("ember", "M60 58C46 58 34 74 34 84C34 96 46 98 60 94C74 98 86 96 86 84C86 74 74 58 60 58z"),
      P("sun", ellipse(28, 54, 7, 10) + ellipse(46, 32, 7, 10) + ellipse(74, 32, 7, 10) + ellipse(92, 54, 7, 10)),
    ],
  },
  {
    name: "dove",
    emoji: ["🕊"],
    parts: [
      P("text", "M10 50L36 58C38 42 52 34 66 36C70 24 88 24 92 36L96 40C94 72 76 90 52 90C38 90 30 78 34 68z"),
      P("signal", "M48 68C40 46 46 28 64 14C66 40 72 56 84 64"),
      P("leaf", "M96 40C104 46 106 58 104 72M105 56C109 54 111 50 111 46"),
    ],
  },
  {
    name: "feather",
    emoji: ["🪶"],
    parts: [
      P("signal", "M26 98C20 58 48 22 96 16C98 62 66 94 26 98z"),
      P("sun", "M26 98L84 28M44 78L62 74M54 64L72 58"),
    ],
  },
];
