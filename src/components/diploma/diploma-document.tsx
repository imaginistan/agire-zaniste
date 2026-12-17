/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { project } from "@config/project";
import type { Language } from "@/content/schema/lesson.schema";
import type { IssuedDiploma } from "@/components/diploma/diploma-builder";
import { credentialLevel } from "@/credentials/credential";
import { KokMark } from "@/components/kok/kok-mark";
import { Icon } from "@/components/art/icon";
import { Button, Stars } from "@/components/ui/primitives";
import type { UiLocale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import { projectTagline } from "@/i18n/project-text";
import { useT } from "@/i18n/provider";

/** The printable A4-landscape diploma plus the report card underneath it. */
export function DiplomaDocument({
  diploma,
  language,
  moduleTitle,
  locale,
  onBack,
}: {
  diploma: IssuedDiploma;
  language: Language;
  moduleTitle: string;
  locale: UiLocale;
  onBack: () => void;
}) {
  const t = useT();
  const { credential } = diploma;
  const issuedOn = formatDate(credential.validFrom, locale);
  const lessons = diploma.report;
  const cefr = credential.credentialSubject.achievement.alignment?.[0];

  function downloadJson() {
    const blob = new Blob([JSON.stringify(credential, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.slug}-diploma-${credential.id.slice(-8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap gap-2">
        <Button variant="ghost" onClick={onBack}>
          <Icon name="arrowLeft" size={18} className="me-2 inline-block align-middle rtl:-scale-x-100" />{t("common.back")}
        </Button>
        <Button onClick={() => window.print()}>{t("diploma.print")}</Button>
        <Button variant="secondary" onClick={downloadJson}>
          <Icon name="download" size={18} /> {t("diploma.downloadJson")}
        </Button>
      </div>

      <section className="diploma-sheet relative mx-auto aspect-[297/210] w-full max-w-4xl rounded-lg border-8 border-double border-accent bg-white p-6 text-black shadow-xl sm:p-10" aria-label={t("diploma.title")}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <KokMark className="h-16 w-11 shrink-0 sm:h-28 sm:w-20" />
            <div>
              <p className="text-2xl font-extrabold">{project.name}</p>
              <p className="text-sm text-neutral-600">{projectTagline(t)}</p>
            </div>
          </div>
          <a href={diploma.verifyUrl} className="block text-center text-[10px] text-neutral-500" aria-label={t("verify.title")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- generated QR data URL */}
            <img src={diploma.qrDataUrl} alt={t("diploma.verifyHint")} className="mx-auto h-28 w-28 sm:h-36 sm:w-36" />
            {t("verify.title")}
          </a>
        </div>

        <div className="mt-6 text-center sm:mt-10">
          <p className="text-lg uppercase tracking-[0.3em] text-neutral-500">{t("diploma.title")}</p>
          <p className="mt-4 text-neutral-600">{t("diploma.certifies")}</p>
          <p className="mt-2 text-4xl font-extrabold sm:text-5xl">{diploma.learnerName}</p>
          <p className="mx-auto mt-4 max-w-2xl text-lg">
            {t("diploma.statement", {
              // First-strong isolates: the module title and language name are in the learned language.
              module: `\u2068${moduleTitle}\u2069`,
              level: t(`level.${credentialLevel(credential) ?? 1}`),
              language: `\u2068${language.name}\u2069`,
            })}
          </p>
          {cefr ? <p className="mt-2 text-sm text-neutral-600">{t("diploma.cefr", { level: cefr.targetCode })}</p> : null}
        </div>

        <div className="absolute inset-x-6 bottom-6 flex flex-wrap items-end justify-between gap-3 text-xs text-neutral-600 sm:inset-x-10 sm:bottom-10">
          <div>
            <p>
              <strong>{t("diploma.issuedBy")}:</strong> {credential.issuer.name}
            </p>
            <p>
              <strong>{t("diploma.issuedOn")}:</strong> {issuedOn}
            </p>
            <p>{t("diploma.founded", { name: project.founderName })}</p>
          </div>
          <div className="ltr-only text-end">
            <p className="font-mono">
              {t("diploma.credentialId")}: {credential.id.replace("urn:uuid:", "")}
            </p>
            <p>{diploma.signed ? <><Icon name="check" size={14} className="me-1 inline-block align-middle" />{t("diploma.signed")}</> : t("diploma.unsigned")}</p>
            <p className="font-mono text-[10px] text-neutral-400">{diploma.verifyUrl.split("#")[0]}</p>
          </div>
        </div>
      </section>

      <section className="diploma-sheet mx-auto w-full max-w-4xl rounded-lg border border-border bg-surface p-6">
        <h2 className="text-2xl font-bold">{t("diploma.reportCard")}</h2>
        <p className="text-muted">
          {t("diploma.curriculum")}:{" "}
          <span lang={language.bcp47} dir={language.dir}>
            {moduleTitle}
          </span>{" "}
          · <span lang={language.bcp47} dir={language.dir}>{language.name}</span> · {t(`level.${credentialLevel(credential) ?? 1}`)}
        </p>
        <table className="mt-4 w-full text-start">
          <thead>
            <tr className="border-b border-border text-sm text-muted">
              <th className="py-2 text-start">{t("diploma.lesson")}</th>
              <th className="py-2 text-start">{t("diploma.stars")}</th>
              <th className="py-2 text-start">{t("diploma.bestScore")}</th>
            </tr>
          </thead>
          <tbody>
            {lessons.map((l) => (
              <tr key={l.id} className="border-b border-border/60">
                <td className="py-2 font-semibold" lang={language.bcp47} dir={language.dir}>
                  {l.title}
                </td>
                <td className="py-2">
                  <Stars stars={l.stars} />
                </td>
                <td className="py-2 ltr-only">
                  {l.bestScore} / {l.maxScore}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-sm text-muted">{t("diploma.verifyHint")}</p>
      </section>
    </div>
  );
}
