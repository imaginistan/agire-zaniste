/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { project } from "@config/project";
import { KokMark } from "@/components/kok/kok-mark";
import { useI18n } from "@/i18n/provider";

/**
 * The top bar of the pages outside a language (/verify, /unlock, /offline): the Kök mark and the
 * school's name, leading to the entrance in the language the page is shown in.
 */
export function BareTop() {
  const { t, locale } = useI18n();
  return (
    <header className="kok top no-print">
      <div className="top-in">
        <Link className="brand" href={`/${locale}`} aria-label={`${project.name}, ${t("kok.entrance")}`} data-bare-home="">
          <KokMark />
          <span aria-hidden="true">{project.name}</span>
        </Link>
      </div>
    </header>
  );
}
