/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Fragment } from "react";
import { Formula } from "@/components/ui/formula";
import { splitFormulas } from "@/engine/formula";

/**
 * Lesson and book text with its formulas typeset: `$x^2$` inline, `$$x^2$$` as a display
 * formula (rules in src/engine/formula.ts). Text without a dollar sign comes back as the plain
 * string, and KaTeX is loaded only when a formula is actually drawn.
 */
export function RichText({ text, flow = "block" }: { text: string; flow?: "block" | "inline" }) {
  // No dollar sign, no formula and no escape to undo: the plain string, at no cost.
  if (!text.includes("$")) return <>{text}</>;
  return (
    <>
      {splitFormulas(text).map((segment, i) =>
        segment.kind === "text" ? <Fragment key={i}>{segment.text}</Fragment> : <Formula key={i} tex={segment.tex} display={segment.display} flow={flow} />,
      )}
    </>
  );
}
