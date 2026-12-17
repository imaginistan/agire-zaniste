/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { engineSnapshot, ensureEngine, subscribeEngine } from "@/lib/formula/engine";
import { renderTex } from "@/lib/formula/render";
import { useT } from "@/i18n/provider";

const noEngine = () => null;

/**
 * One formula, typeset with KaTeX (HTML for the eye, MathML for screen readers). The TeX is
 * untrusted: it is rendered under the strict settings of src/lib/formula/render.ts and the HTML
 * that comes back is only ever KaTeX's own output. Until KaTeX has loaded (or if it cannot load,
 * offline and never cached) the TeX source is shown as plain code, so the text is never empty.
 *
 * Formulas read left to right even inside right-to-left text. A display formula that is wider than
 * the screen scrolls inside its own labelled, focusable box; the page itself never scrolls sideways.
 * `flow="inline"` (answer tiles, which are buttons) draws display formulas as ordinary inline ones.
 */
export function Formula({ tex, display = false, flow = "block" }: { tex: string; display?: boolean; flow?: "block" | "inline" }) {
  const t = useT();
  const katex = useSyncExternalStore(subscribeEngine, engineSnapshot, noEngine);
  useEffect(() => ensureEngine(), []);
  const asDisplay = display && flow === "block";
  const html = useMemo(() => (katex ? renderTex(katex, tex, asDisplay) : null), [katex, tex, asDisplay]);

  if (!asDisplay) {
    return html === null ? (
      <code className="formula formula-source" dir="ltr" data-formula="inline">
        {tex}
      </code>
    ) : (
      <span className="formula" dir="ltr" data-formula="inline" dangerouslySetInnerHTML={{ __html: html }} />
    );
  }
  return (
    <span className="formula-display" role="group" tabIndex={0} aria-label={t("formula.label")} dir="ltr" data-formula="display">
      {html === null ? <code className="formula-source">{tex}</code> : <span dangerouslySetInnerHTML={{ __html: html }} />}
    </span>
  );
}
