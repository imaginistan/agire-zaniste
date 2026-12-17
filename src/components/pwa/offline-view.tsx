/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { LinkButton } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/provider";
import { KokMark } from "@/components/kok/kok-mark";

export function OfflineView() {
  const { t, locale } = useI18n();
  return (
    <div className="mx-auto max-w-md text-center" data-offline-view="">
      <KokMark className="mx-auto h-24 w-16" />
      <h1 className="mt-4 flex items-center justify-center gap-2 text-3xl font-extrabold">{t("offline.title")}</h1>
      <p className="mt-2 text-muted">{t("offline.body")}</p>
      <div className="mt-6">
        <LinkButton href={`/${locale}`}>{t("offline.goHome")}</LinkButton>
      </div>
    </div>
  );
}
