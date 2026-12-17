/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect } from "react";
import { saveWorkshopOffline } from "@/lib/storage/offline-store";

/** Each time the workshop opens online, refresh its offline copy (page + assets). */
export function WorkshopOfflineKeeper({ locale }: { locale: string }) {
  useEffect(() => {
    void saveWorkshopOffline(locale).catch(() => undefined);
  }, [locale]);
  return null;
}
