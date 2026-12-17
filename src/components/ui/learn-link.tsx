/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { learnHref } from "@/engine/learn-language";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import type { UiLocale } from "@/i18n/config";

/** The "Learn" tab: the stored learned language's page, or the language chooser on the first visit. */
export function LearnLink({
  locale,
  className,
  children,
  ...rest
}: {
  locale: UiLocale;
  className: string;
  children: React.ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page";
}) {
  const { language } = useLearnLanguage();
  return (
    <Link href={learnHref(locale, language)} className={className} data-nav-learn {...rest}>
      {children}
    </Link>
  );
}
