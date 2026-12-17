/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/art/icon";
import { PhysicsLab } from "@/components/lab/physics-lab";
import { PageTitle } from "@/components/ui/primitives";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/lab">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("lab.title") : undefined };
}

export default async function Page(props: PageProps<"/[locale]/lab">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="space-y-6">
      <PageTitle sub={t("lab.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="flask" className="h-10 w-10" /> {t("lab.title")}
        </span>
      </PageTitle>
      <PhysicsLab />
    </div>
  );
}
