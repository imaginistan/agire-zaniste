/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/art/icon";
import { SettingsPanel } from "@/components/ui/settings-panel";
import { PageTitle } from "@/components/ui/primitives";
import { isUiLocale } from "@/i18n/config";
import { isTranslated, translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/settings">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("settings.title") : undefined };
}

export default async function SettingsPage(props: PageProps<"/[locale]/settings">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle>{t("settings.title")}</PageTitle>
      <SettingsPanel locale={locale} showRecord={isTranslated(locale, "record.")} />
      <p className="mt-6 md:hidden">
        <Link href={`/${locale}/about`} className="kok-action">
          <Icon name="info" size={20} />
          {t("nav.about")}
        </Link>
      </p>
    </div>
  );
}
