/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { CrashView } from "@/components/ui/error-pages";
import { OfflineView } from "@/components/pwa/offline-view";
import { isOfflineFailure } from "@/engine/offline-failure";
import { StandaloneDocument } from "@/components/ui/standalone-document";
import "./globals.css";

/**
 * Last resort when a root layout itself fails; replaces the whole document. Offline, a layout whose
 * scripts were never kept on the device (the offline page served for a page never visited) lands
 * here too: it then says kindly that the device is offline and leads back, not that something broke.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const offline = isOfflineFailure(error, typeof navigator === "undefined" ? undefined : navigator.onLine);
  return (
    <StandaloneDocument>
      {offline ? <OfflineView /> : <CrashView homeHref="/" onRetry={retry} />}
    </StandaloneDocument>
  );
}
