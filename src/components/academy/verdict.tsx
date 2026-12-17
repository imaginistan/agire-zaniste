/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import type { ReviewVerdict } from "@/engine/academy/record";
import { useT } from "@/i18n/provider";

/** What a reviewer signature means for this module, in words (never colour alone). */
export function ReviewVerdictText({ verdict, reason }: { verdict: ReviewVerdict; reason?: string }) {
  const t = useT();
  return (
    <>
      <p className={verdict === "counted" ? "font-bold text-leaf" : "font-bold"}>{t(`academy.verdict.${verdict}`)}</p>
      {reason ? (
        <p className="font-read mt-1 text-sm" dir="auto">
          “{reason}”
        </p>
      ) : null}
    </>
  );
}
