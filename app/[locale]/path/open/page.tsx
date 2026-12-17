/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PathOpen } from "@/components/path/path-open";
import { pathCatalogue } from "@/content/path-catalogue";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/path/open">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("path.open.title") : undefined, robots: { index: false, follow: false } };
}

/**
 * A learning path opened from a link (docs/DECISIONS.md #73). The path is in the address fragment,
 * which the server never sees, so the page is the same for every link: it only brings the titles
 * of the school's content, and the browser reads the link.
 */
export default async function PathOpenPage(props: PageProps<"/[locale]/path/open">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  return <PathOpen catalogue={pathCatalogue(locale)} />;
}
