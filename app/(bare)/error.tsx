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

/**
 * A crash on /verify, /offline or /unlock. The offline page is served for any page never kept on
 * the device, and its own scripts may not be kept either: then it still says, kindly, that the
 * device is offline and leads back, instead of showing the crash screen.
 */
export default function BareError({ error, retry }: { error: unknown; retry: () => void }) {
  if (isOfflineFailure(error, typeof navigator === "undefined" ? undefined : navigator.onLine)) return <OfflineView />;
  return <CrashView homeHref="/" onRetry={retry} />;
}
