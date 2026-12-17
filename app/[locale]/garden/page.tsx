/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GardenHome } from "@/components/garden/garden-home";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/garden">): Promise<Metadata> {
  const { locale } = await props.params;
  return isUiLocale(locale) ? { title: translatorFor(locale)("garden.title") } : {};
}

/** The garden of the language this device learns; the child is asked when none is chosen yet. */
export default async function GardenHomePage(props: PageProps<"/[locale]/garden">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  return <GardenHome />;
}
