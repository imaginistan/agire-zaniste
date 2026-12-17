/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VerifyTeacher } from "@/components/teacher/verify-teacher";
import { PageTitle } from "@/components/ui/primitives";
import { isUiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";

export async function generateMetadata(props: PageProps<"/[locale]/teacher/verify">): Promise<Metadata> {
  const { locale } = await props.params;
  return { title: isUiLocale(locale) ? translatorFor(locale)("teacher.verifyTitle") : undefined };
}

export default async function VerifyTeacherPage(props: PageProps<"/[locale]/teacher/verify">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const t = translatorFor(locale);
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle>{t("teacher.verifyTitle")}</PageTitle>
      <VerifyTeacher />
    </div>
  );
}
