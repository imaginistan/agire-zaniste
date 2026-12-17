/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { circle, dot, poly, rect } from "@/components/art/light/shapes";
import { P, type ArtDef } from "@/components/art/light/types";

/** Books, writing, sound, screens and the things of a classroom. */
export const SCHOOL: ArtDef[] = [
  {
    name: "book",
    emoji: ["📖"],
    parts: [
      P("signal", "M60 32C46 22 28 22 12 28V92C28 86 46 86 60 96C74 86 92 86 108 92V28C92 22 74 22 60 32zM60 32V96"),
      P("text", "M24 44C32 43 40 45 48 49M24 58C32 57 40 59 48 63M96 44C88 43 80 45 72 49M96 58C88 57 80 59 72 63"),
    ],
  },
  {
    name: "books",
    emoji: ["📚"],
    parts: [
      P("sun", rect(14, 30, 18, 74, 3)),
      P("rose", rect(36, 18, 18, 86, 3)),
      P("signal", rect(58, 34, 18, 70, 3) + poly(82, 104, 80, 42, 98, 36, 106, 100)),
    ],
  },
  {
    name: "pencil",
    emoji: ["✏️"],
    parts: [
      P("sun", "M16 104L24 76L84 16L104 36L44 96z"),
      P("ember", "M24 76L44 96M72 28L92 48"),
    ],
  },
  {
    name: "page",
    emoji: ["📄"],
    parts: [P("text", "M30 12H70L92 34V108H30zM70 12V34H92"), P("signal", "M42 58H80M42 72H80M42 86H66")],
  },
  {
    name: "chart",
    emoji: ["📊"],
    parts: [
      P("leaf", rect(20, 62, 20, 44, 3)),
      P("sun", rect(50, 36, 20, 70, 3)),
      P("ember", rect(80, 16, 20, 90, 3)),
    ],
  },
  {
    name: "upload",
    emoji: ["📤"],
    parts: [P("signal", "M20 64V102H100V64"), P("sun", "M60 80V18M38 40L60 18L82 40")],
  },
  {
    name: "microphone",
    emoji: ["🎙️", "🎤"],
    parts: [
      P("signal", rect(44, 12, 32, 52, 16) + "M44 36H76"),
      P("text", "M30 52C30 82 90 82 90 52M60 80V102M44 104H76"),
    ],
  },
  {
    name: "speaker",
    emoji: ["🔊", "🔈"],
    parts: [P("ember", "M14 46H34L58 24V96L34 74H14z"), P("signal", "M72 44C80 52 80 68 72 76M84 32C98 46 98 74 84 88")],
  },
  {
    name: "magnifier",
    emoji: ["🔍"],
    parts: [P("signal", circle(50, 50, 32)), P("sun", "M74 74L104 104")],
  },
  {
    name: "hourglass",
    emoji: ["⏳"],
    parts: [
      P("ember", "M28 14H92M28 106H92"),
      P("text", "M38 14C38 40 56 52 60 60C64 52 82 40 82 14M60 60C56 68 38 80 38 106M60 60C64 68 82 80 82 106"),
      P("sun", "M48 32H72M52 98H68"),
    ],
  },
  {
    name: "question",
    emoji: ["❓"],
    parts: [P("rose", "M38 40C38 14 82 14 82 42C82 60 60 58 60 78"), P("sun", dot(60, 98))],
  },
  {
    name: "tick",
    emoji: ["✅"],
    parts: [P("leaf", circle(60, 60, 44) + "M38 62L54 78L84 44")],
  },
  {
    name: "cross",
    emoji: ["❌"],
    parts: [P("rose", "M28 28L92 92M92 28L28 92")],
  },
  {
    name: "speech bubble",
    emoji: ["💬"],
    parts: [
      P("signal", "M24 20H96C102 20 108 26 108 32V68C108 74 102 80 96 80H58L34 102V80H24C18 80 12 74 12 68V32C12 26 18 20 24 20z"),
      P("sun", dot(38, 50) + dot(60, 50) + dot(82, 50)),
    ],
  },
  {
    name: "trophy",
    emoji: ["🏆"],
    parts: [
      P("sun", "M34 14H86V46C86 66 74 76 60 76C46 76 34 66 34 46zM34 26H18C18 44 26 52 36 54M86 26H102C102 44 94 52 84 54M60 76V92"),
      P("ember", rect(42, 92, 36, 14, 3)),
    ],
  },
  {
    name: "abacus",
    emoji: ["🔢"],
    parts: [
      P("ember", rect(14, 16, 92, 88, 6)),
      P("text", "M14 40H106M14 60H106M14 80H106"),
      P("sun", circle(34, 40, 6) + circle(50, 40, 6) + circle(76, 60, 6) + circle(92, 60, 6) + circle(40, 80, 6) + circle(56, 80, 6) + circle(72, 80, 6)),
    ],
  },
];
