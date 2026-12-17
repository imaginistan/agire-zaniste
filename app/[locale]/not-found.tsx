/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { NotFoundView } from "@/components/ui/error-pages";
import { useLocale } from "@/i18n/provider";

/** A missing page inside a language (an unknown lesson, book or video). */
export default function LocaleNotFound() {
  const locale = useLocale();
  return <NotFoundView homeHref={`/${locale}`} />;
}
