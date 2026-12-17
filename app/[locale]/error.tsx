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
import { useLocale } from "@/i18n/provider";
import { isOfflineFailure } from "@/engine/offline-failure";

/**
 * A crash inside a page: the shell around it keeps working, so the person can go home or try again.
 * A page that could not be fetched without a network says so in the friendly offline words instead.
 */
export default function LocaleError({ error, retry }: { error: unknown; retry: () => void }) {
  const locale = useLocale();
  if (isOfflineFailure(error, typeof navigator === "undefined" ? undefined : navigator.onLine)) return <OfflineView />;
  return <CrashView homeHref={`/${locale}`} onRetry={retry} />;
}
