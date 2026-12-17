/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { arc, circle, dot } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/**
 * People and parts of the body. People are bare outlines: a head and shoulders, with no skin
 * colour, no clothes and no stereotype. Children and adults differ by size, and the four
 * people differ only by hair (short, two buns, short, long), so a picture game can tell them
 * apart without a costume.
 */
export const BODY: ArtDef[] = [
  {
    name: "boy",
    emoji: ["👦"],
    parts: [
      P("text", circle(60, 42, 18)),
      P("ember", arc(60, 42, 22, 195, 345)),
      P("signal", "M30 104C30 80 42 68 60 68C78 68 90 80 90 104"),
    ],
  },
  {
    name: "girl",
    emoji: ["👧"],
    parts: [
      P("text", circle(60, 46, 18)),
      P("ember", circle(36, 28, 8) + circle(84, 28, 8)),
      P("signal", "M30 104C30 82 42 70 60 70C78 70 90 82 90 104"),
    ],
  },
  {
    name: "man",
    emoji: ["👨"],
    parts: [
      P("text", circle(60, 34, 18)),
      P("ember", arc(60, 34, 22, 195, 345)),
      P("signal", "M18 106C18 70 36 58 60 58C84 58 102 70 102 106"),
    ],
  },
  {
    name: "woman",
    emoji: ["👩"],
    parts: [
      P("text", circle(60, 34, 18)),
      P("ember", arc(60, 34, 22, 170, 370) + "M38 34V68M82 34V68"),
      P("signal", "M18 106C18 72 36 62 60 62C84 62 102 72 102 106"),
    ],
  },
  {
    name: "baby",
    emoji: ["👶"],
    parts: [
      P("text", circle(60, 56, 32)),
      P("ember", "M56 24C52 14 62 10 68 16"),
      P("sun", dot(48, 56) + dot(72, 56) + "M50 70Q60 78 70 70"),
    ],
  },
  {
    name: "people together",
    emoji: ["🧑‍🤝‍🧑"],
    parts: [
      P("text", circle(30, 30, 10) + circle(90, 30, 10)),
      P("signal", "M30 42V74M30 74L20 104M30 74L40 104M90 42V74M90 74L80 104M90 74L100 104"),
      P("sun", "M30 52H90M30 52L16 68M90 52L104 68"),
    ],
  },
  {
    name: "walking",
    emoji: ["🚶"],
    parts: [
      P("text", circle(58, 20, 10)),
      P("signal", "M58 32L56 66M58 42L42 58M58 42L72 56M56 66L42 104M56 66L72 84L66 104"),
    ],
  },
  {
    name: "running",
    emoji: ["🏃"],
    parts: [
      P("text", circle(78, 20, 10)),
      P("signal", "M72 34L58 64M70 44L92 50M70 44L50 40M58 64L76 80L64 104M58 64L38 78L16 70"),
    ],
  },
  {
    name: "hand",
    emoji: ["✋", "🖐️"],
    parts: [
      P("ember", "M36 70L28 52C26 46 34 42 38 48L46 62V28C46 22 56 22 56 28V56V20C56 14 66 14 66 20V56V26C66 20 76 20 76 26V60V38C76 32 86 32 86 38V76C86 94 76 104 62 104C48 104 40 94 36 70z"),
    ],
  },
  {
    name: "eye",
    emoji: ["👁️"],
    parts: [
      P("signal", "M10 60C30 32 90 32 110 60C90 88 30 88 10 60z"),
      P("sun", circle(60, 60, 16)),
      P("text", dot(60, 60)),
    ],
  },
  {
    name: "ear",
    emoji: ["👂"],
    parts: [
      P("rose", "M40 66C36 36 52 14 72 16C92 18 96 44 84 62C78 72 74 78 74 88C74 102 56 108 46 98"),
      P("sun", "M58 70C54 50 62 34 72 36C82 38 80 52 72 60C68 66 66 70 66 78"),
    ],
  },
  {
    name: "brain",
    emoji: ["🧠"],
    parts: [
      P("rose", "M60 24C50 16 30 18 26 36C14 40 12 58 24 66C20 82 36 96 52 90C54 96 66 96 68 90C84 96 100 82 96 66C108 58 106 40 94 36C90 18 70 16 60 24z"),
      P("sun", "M60 24V90M36 44C42 48 44 54 40 60M84 44C78 48 76 54 80 60M44 76C50 74 54 78 56 82M76 76C70 74 66 78 64 82"),
    ],
  },
  {
    name: "yum face",
    emoji: ["😋"],
    parts: [
      P("sun", circle(60, 60, 44)),
      P("ember", "M40 50Q46 42 52 50M68 50Q74 42 80 50M38 70Q60 94 82 70"),
      P("rose", "M66 86C66 100 82 100 80 82"),
    ],
  },
  {
    name: "sleeping face",
    emoji: ["😴"],
    parts: [
      P("sun", circle(54, 66, 40)),
      P("ember", "M36 62Q44 70 52 62M58 62Q66 70 74 62" + circle(54, 84, 5)),
      P("signal", circle(98, 30, 6) + circle(108, 14, 3)),
    ],
  },
  {
    name: "afraid face",
    emoji: ["😨"],
    parts: [
      P("sun", circle(54, 62, 40)),
      P("ember", circle(40, 54, 6) + circle(68, 54, 6) + "M30 44L46 36M78 44L62 36M42 84C46 72 62 72 66 84C62 92 46 92 42 84z"),
      P("signal", "M100 40C100 40 94 50 94 54C94 58 97 60 100 60C103 60 106 58 106 54C106 50 100 40 100 40z"),
    ],
  },
  {
    name: "zipped mouth",
    emoji: ["🤐"],
    parts: [
      P("sun", circle(60, 60, 44)),
      P("ember", dot(44, 46) + dot(76, 46) + "M30 78H90"),
      P("text", "M40 72V84M50 72V84M60 72V84M70 72V84M80 72V84"),
    ],
  },
  {
    name: "speaking head",
    emoji: ["🗣"],
    parts: [
      P("text", circle(40, 44, 20) + "M8 106C8 84 22 74 40 74C54 74 64 80 68 88"),
      P("signal", "M72 36C84 42 84 56 72 62M84 24C102 34 102 64 84 74"),
    ],
  },
];
