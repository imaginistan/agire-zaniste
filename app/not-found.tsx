/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { NotFoundHome } from "@/components/ui/error-pages";
import { BrowserLocaleProvider } from "@/i18n/browser-locale-provider";
import "./globals.css";

/**
 * URLs that match no route at all (and a language segment that is not a language). With two root
 * layouts, Next.js supplies the surrounding `<html>` itself, so this renders only the page; the
 * language follows the browser and the BrowserLocaleProvider fixes `lang` and `dir` on it.
 */
export default function RootNotFound() {
  return (
    <BrowserLocaleProvider>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <NotFoundHome />
      </main>
    </BrowserLocaleProvider>
  );
}
