/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
/**
 * Why something received was refused for its credits: one heading and a plain sentence per reason.
 * Shown only in interface languages that have these sentences (src/i18n/advertised.ts); elsewhere
 * the refused item is simply not offered, as before.
 */
import type { RefusalCode } from "@/content/schema/provenance.schema";
import { creditRefusalTranslated } from "@/i18n/advertised";
import { useLocale, useT } from "@/i18n/provider";

export function CreditRefusal({ codes, title }: { codes: readonly RefusalCode[]; title?: string }) {
  const t = useT();
  const locale = useLocale();
  if (codes.length === 0 || !creditRefusalTranslated(locale)) return null;
  return (
    <div className="text-sm text-danger-ink" role="note" data-credit-refusal>
      <p className="font-bold">
        {title ? (
          <>
            <bdi>{title}</bdi>:{" "}
          </>
        ) : null}
        {t("attribution.problem.heading")}
      </p>
      <ul className="list-disc ps-5">
        {[...new Set(codes)].map((code) => (
          <li key={code}>{t(`attribution.problem.${code}`)}</li>
        ))}
      </ul>
    </div>
  );
}
