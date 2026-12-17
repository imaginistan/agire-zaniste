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
import { GameMaker } from "@/components/game-maker/game-maker";
import { PageTitle } from "@/components/ui/primitives";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/game-maker">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("game.title") : undefined };
}

export default async function Page(props: PageProps<"/[locale]/game-maker">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="space-y-6">
      <PageTitle sub={t("game.subtitle")}>
        <span className="inline-flex items-center gap-3">
          <Icon name="code" className="h-10 w-10" /> {t("game.title")}
        </span>
      </PageTitle>
      <GameMaker />
    </div>
  );
}
