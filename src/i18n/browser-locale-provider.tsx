/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { project } from "@config/project";
import { DEFAULT_LOCALE, LOCALE_META, isUiLocale, type UiLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { localeFromTags } from "@/i18n/negotiate";
import { I18nProvider, useT } from "@/i18n/provider";

function detectLocale(): UiLocale {
  // A language in the address (for example /ku-sorani/unknown-page) wins over the browser language.
  const fromPath = window.location.pathname.split("/")[1] ?? "";
  if (isUiLocale(fromPath)) return fromPath;
  return localeFromTags(navigator.languages ?? [navigator.language]) ?? DEFAULT_LOCALE;
}

const subscribe = () => () => undefined;

/**
 * For locale-less pages (/verify, /offline, error screens): the interface language follows the
 * language in the address, then the browser's preferred language, falling back to the default
 * locale on the server.
 */
export function BrowserLocaleProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribe, detectLocale, () => DEFAULT_LOCALE);
  const messages = getMessages(locale);

  // The root layout is rendered on the server without knowing the browser language, so the
  // document language, writing direction and description follow the locale once it is known.
  useEffect(() => {
    const meta = LOCALE_META[locale];
    document.documentElement.lang = meta.htmlLang;
    document.documentElement.dir = meta.dir;
    let description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) {
      description = document.createElement("meta");
      description.name = "description";
      document.head.appendChild(description);
    }
    description.content = project.taglineOverride ?? messages["project.tagline"] ?? "";
  }, [locale, messages]);

  return (
    <I18nProvider locale={locale} messages={messages}>
      {children}
    </I18nProvider>
  );
}

/** Sets the tab title of a locale-less page from a message key (the server cannot know the language). */
export function DocumentTitle({ messageKey }: { messageKey: string }) {
  const t = useT();
  useEffect(() => {
    document.title = `${t(messageKey)} · ${project.name}`;
  }, [t, messageKey]);
  return null;
}
