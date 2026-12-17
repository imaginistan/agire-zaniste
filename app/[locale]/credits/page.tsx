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
import { project } from "@config/project";
import { creditCounts, groupCredits } from "@/content/attribution";
import { allCreditEntries } from "@/content/credits";
import { AttributionRecord } from "@/components/attribution/attribution";
import { Card, PageTitle } from "@/components/ui/primitives";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: PageProps<"/[locale]/credits">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("credits.title") : undefined };
}

/**
 * Every third-party work and part the school ships, grouped by source and licence, generated at
 * build time from the content and CREDITS.json: the place where a rights holder or a careful
 * teacher can check what is used and how it is credited. Opens by address in every locale; the
 * links to it appear only where its words are translated (src/i18n/advertised.ts).
 */
export default async function CreditsPage(props: PageProps<"/[locale]/credits">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  const groups = groupCredits(allCreditEntries());
  const counts = creditCounts(groups);
  const n = (value: number) => formatNumber(value, locale);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageTitle sub={t("credits.subtitle")}>{t("credits.title")}</PageTitle>
      <p className="font-bold" data-credits-counts>
        {groups.length ? t("credits.counts", { works: n(counts.works), sources: n(counts.sources), licences: n(counts.licences) }) : t("credits.empty")}
      </p>
      {groups.map((group) => (
        <section key={`${group.source}-${group.licence}`} className="space-y-3" aria-labelledby={`g-${group.source}-${group.licence}`.replace(/[^A-Za-z0-9_-]/g, "-")} data-credits-group>
          <h2 id={`g-${group.source}-${group.licence}`.replace(/[^A-Za-z0-9_-]/g, "-")} className="text-xl font-extrabold">
            <bdi>{group.source}</bdi> · {t(`attribution.licence.${group.licence}`)}{" "}
            <span className="text-base font-semibold text-muted">({t("credits.groupCount", { count: n(group.entries.length) })})</span>
          </h2>
          <ul className="space-y-3">
            {group.entries.map((entry, i) => (
              <li key={i}>
                <Card className="attribution space-y-2">
                  <AttributionRecord record={entry.record} />
                  <p className="text-sm">
                    <span className="font-bold">{t("credits.usedIn")}:</span> {t(`credits.use.${entry.use.kind}`)}
                    {entry.use.href ? (
                      <>
                        {" · "}
                        <Link href={`/${locale}${entry.use.href}`} className="underline">
                          <bdi>{entry.use.title}</bdi>
                        </Link>
                      </>
                    ) : null}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-sm">{t("credits.own", { licence: t(`attribution.licence.${project.contentLicense}`) })}</p>
      <p className="text-sm text-muted">{t("credits.limits")}</p>
    </div>
  );
}
