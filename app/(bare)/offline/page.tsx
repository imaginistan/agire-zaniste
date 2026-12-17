/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { DocumentTitle } from "@/i18n/browser-locale-provider";
import { OfflineView } from "@/components/pwa/offline-view";

/** Served by the service worker when a page that was never cached is requested offline. */
export default function OfflinePage() {
  return (
    <>
      <DocumentTitle messageKey="offline.title" />
      <OfflineView />
    </>
  );
}
