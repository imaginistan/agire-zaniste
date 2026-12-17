/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { ReactNode } from "react";
import { DEFAULT_LOCALE, LOCALE_META } from "@/i18n/config";
import { BrowserLocaleProvider } from "@/i18n/browser-locale-provider";

/**
 * A whole HTML document for screens that render outside every layout (the global error
 * page and the page for URLs that match no route). The interface language follows the
 * browser; `lang` and `dir` are corrected as soon as it is known.
 */
export function StandaloneDocument({ children }: { children: ReactNode }) {
  const meta = LOCALE_META[DEFAULT_LOCALE];
  return (
    <html lang={meta.htmlLang} dir={meta.dir} className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <BrowserLocaleProvider>
          <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">{children}</main>
        </BrowserLocaleProvider>
      </body>
    </html>
  );
}
