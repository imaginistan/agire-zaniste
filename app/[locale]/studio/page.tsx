/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioPanel } from "@/components/studio/studio-panel";
import { WorkshopOfflineKeeper } from "@/components/studio/workshop-offline-keeper";
import { LinkButton, PageTitle } from "@/components/ui/primitives";
import { isUiLocale } from "@/i18n/config";
import { workbenchAdvertised } from "@/i18n/advertised";
import { translatorFor } from "@/i18n/messages";
import { Icon } from "@/components/art/icon";

export async function generateMetadata(props: PageProps<"/[locale]/studio">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("studio.title") : undefined };
}

export default async function StudioPage(props: PageProps<"/[locale]/studio">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div>
      <PageTitle sub={t("studio.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="flame" className="animate-breathe h-10 w-10" /> {t("studio.title")}
        </span>
      </PageTitle>
      <WorkshopOfflineKeeper locale={locale} />
      {workbenchAdvertised(locale) ? (
        <p className="mb-4">
          <LinkButton href={`/${locale}/translate`} variant="ghost">
            <Icon name="globe" size={20} /> {t("translate.open")}
          </LinkButton>
        </p>
      ) : null}
      <StudioPanel />
    </div>
  );
}
