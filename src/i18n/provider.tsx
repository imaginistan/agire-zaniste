/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { LOCALE_META, localeDir, type UiLocale } from "@/i18n/config";
import { createTranslator, type Messages, type Translate } from "@/i18n/messages";

interface I18nContextValue {
  locale: UiLocale;
  dir: "ltr" | "rtl";
  t: Translate;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ locale, messages, children }: { locale: UiLocale; messages: Messages; children: ReactNode }) {
  const value = useMemo<I18nContextValue>(
    () => ({ locale, dir: localeDir(locale), t: createTranslator(messages, LOCALE_META[locale].numerals) }),
    [locale, messages],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

export function useT(): Translate {
  return useI18n().t;
}

export function useLocale(): UiLocale {
  return useI18n().locale;
}
