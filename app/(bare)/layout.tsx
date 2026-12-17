/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { BareTop } from "@/components/kok/bare-top";
import { INK } from "@/engine/kok/ink";
import { BrowserLocaleProvider } from "@/i18n/browser-locale-provider";
import { DEFAULT_LOCALE, LOCALE_META } from "@/i18n/config";
import "../globals.css";

/**
 * Second root layout for locale-less pages: /verify (the QR target, must be a
 * short stable URL) and /offline (the service worker fallback). The interface
 * follows the browser language (BrowserLocaleProvider), the default locale as fallback;
 * the document language, direction, title and description are set there too.
 */
// No title here: the language is only known in the browser, so DocumentTitle sets it there.
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
};

export default function BareLayout({ children }: { children: React.ReactNode }) {
  const meta = LOCALE_META[DEFAULT_LOCALE];
  return (
    <html lang={meta.htmlLang} dir={meta.dir} className="h-full antialiased">
      <body className="min-h-full flex flex-col" style={{ "--ground": INK.groundMask() } as CSSProperties}>
        <BrowserLocaleProvider>
          <BareTop />
          <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
            {children}
          </main>
        </BrowserLocaleProvider>
      </body>
    </html>
  );
}
