/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { project } from "@config/project";
import { Card, PageTitle } from "@/components/ui/primitives";
import { KokMark } from "@/components/kok/kok-mark";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";
import { projectTagline } from "@/i18n/project-text";
import { Icon } from "@/components/art/icon";
import Link from "next/link";
import { creditsAdvertised } from "@/i18n/advertised";

export async function generateMetadata(props: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("about.title") : undefined };
}

/**
 * The About screen is part of the licence terms: founder attribution, licence
 * and source link must stay visible in every deployment (AGPLv3 §7(b),
 * LICENSE-ADDITIONAL-TERMS.md).
 */
export default async function AboutPage(props: PageProps<"/[locale]/about">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="mx-auto max-w-2xl">
      <KokMark className="mx-auto mb-4 h-32 w-24" />
      <PageTitle sub={projectTagline(t)}>{project.name}</PageTitle>
      <div className="space-y-4">
        <Card>
          <h2 className="font-bold">{t("about.founder")}</h2>
          <p className="mt-1">
            {project.founderUrl ? (
              <a href={project.founderUrl} className="underline" rel="noreferrer">
                {project.founderName}
              </a>
            ) : (
              project.founderName
            )}
          </p>
          <p className="mt-2 text-sm text-muted">{t("about.attribution", { name: project.founderName })}</p>
        </Card>
        <Card>
          <h2 className="font-bold">{t("about.license")}</h2>
          <p className="mt-1">{t("about.codeLicenseName", { id: project.codeLicense })}</p>
          <h2 className="mt-4 font-bold">{t("about.contentLicense")}</h2>
          <p className="mt-1">{t("about.contentLicenseName", { id: project.contentLicense })}</p>
          {creditsAdvertised(locale) ? (
            <p className="mt-3">
              <Link href={`/${locale}/credits`} className="font-bold underline" data-credits-link>
                {t("credits.link")}
              </Link>
            </p>
          ) : null}
        </Card>
        <Card>
          <h2 className="font-bold">{t("about.source")}</h2>
          <p className="mt-1 ltr-only">
            <a href={project.repoUrl} className="underline break-all" rel="noreferrer">
              {project.repoUrl}
            </a>
          </p>
        </Card>
        <Card>
          <h2 className="font-bold">
            <span role="img" aria-label={t("about.privacyLabel")} className="text-leaf">
              <Icon name="lock" className="h-8 w-8" />
            </span>
          </h2>
          <p className="mt-1">{t("about.privacy")}</p>
        </Card>
      </div>
    </div>
  );
}
