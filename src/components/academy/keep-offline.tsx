/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { cachePageWithAssets, isCacheSupported } from "@/lib/storage/offline-store";

/**
 * Keeps every Academy page that was opened readable with no network: the page and the scripts
 * it loaded go into the persistent content bucket (the same one saved lessons use), so they also
 * survive service-worker updates. Nothing is sent anywhere; this only reads this school's pages.
 */
export function KeepOffline() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || !isCacheSupported() || !navigator.onLine) return;
    void navigator.serviceWorker?.ready.then(() => cachePageWithAssets(pathname)).catch(() => undefined);
  }, [pathname]);
  return null;
}
