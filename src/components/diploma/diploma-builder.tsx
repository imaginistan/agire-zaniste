/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useLearnLanguage } from "@/hooks/use-learn-language";
import { LanguageTag } from "@/components/ui/language-tag";
import { EmptyLanguage } from "@/components/ui/empty-language";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { project } from "@config/project";
import type { Curriculum } from "@/content/schema/lesson.schema";
import { legacyOfLevel, levelKey, type Level } from "@/content/schema/levels";
import { getLanguage, languages } from "@/content/registry";
import { CREDENTIAL_FORMAT, buildCredential, credentialLevel, moduleDefinition, prepareSubject } from "@/credentials/credential";
import type { SignRequest } from "@/credentials/sign-request";
import type { OpenBadgeCredential } from "@/credentials/types";
import { encodeDiplomaPayload, verificationUrl } from "@/credentials/verify";
import type { LessonProgress } from "@/engine/progress";
import { moduleCompletion, type ModuleCompletion } from "@/engine/progress";
import { DiplomaDocument } from "@/components/diploma/diploma-document";
import { Button, Card, Spinner } from "@/components/ui/primitives";
import { useSettings } from "@/hooks/use-settings";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";
import { getAllProgress } from "@/lib/storage/progress-store";
import { noteDiploma } from "@/lib/storage/record-store";
import { Icon } from "@/components/art/icon";

/** One row of the report card: built from progress on this device and never sent anywhere. */
export interface ReportRow {
  id: string;
  title: string;
  stars: number;
  bestScore: number;
  maxScore: number;
}

export interface IssuedDiploma {
  credential: OpenBadgeCredential;
  learnerName: string;
  report: ReportRow[];
  verifyUrl: string;
  qrDataUrl: string;
  signed: boolean;
}

export function DiplomaBuilder({
  locale,
  curricula,
  lessonTitles,
  initialLanguage,
  initialLevel,
}: {
  locale: UiLocale;
  curricula: Curriculum[];
  lessonTitles: Record<string, string>;
  initialLanguage?: string;
  initialLevel?: Level;
}) {
  const t = useT();
  const { settings, update } = useSettings();
  const [records, setRecords] = useState<LessonProgress[]>([]);
  const { language: learned } = useLearnLanguage();
  const [picked, setLanguageCode] = useState<string | null>(initialLanguage ?? null);
  // An address that names a language wins; otherwise the language this device learns.
  const languageCode = picked ?? (curricula.some((c) => c.language === learned) ? learned! : (curricula[0]?.language ?? ""));
  const [level, setLevel] = useState<Level | "">(initialLevel ?? "");
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? settings?.learnerName ?? "";
  const [working, setWorking] = useState(false);
  const [issued, setIssued] = useState<IssuedDiploma | null>(null);

  useEffect(() => {
    getAllProgress().then(setRecords).catch(() => undefined);
  }, []);

  const curriculum = curricula.find((c) => c.language === languageCode);
  const language = getLanguage(languageCode);
  const modules = useMemo<ModuleCompletion[]>(() => (curriculum ? moduleCompletion(curriculum, records) : []), [curriculum, records]);
  const selected = modules.find((m) => m.level === level);

  async function issue() {
    if (!curriculum || !language || !selected || !selected.complete || !name.trim()) return;
    setWorking(true);
    try {
      await update({ learnerName: name.trim() });
      const byId = new Map(records.filter((r) => r.language === languageCode).map((r) => [r.lessonId, r]));
      const definition = moduleDefinition(curriculum, { code: language.code, name: language.name }, selected.level, (id) => lessonTitles[`${languageCode}/${id}`]);
      if (!definition) return;
      // The salt never leaves this device: the server receives only the fingerprint, which it cannot reverse.
      const { salt, subjectId } = await prepareSubject(name.trim());
      const signRequest: SignRequest = { language: language.code, ageGroup: legacyOfLevel(selected.level), subjectId };
      let final: OpenBadgeCredential | null = null;
      try {
        const response = await fetch("/api/credentials/sign", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(signRequest),
        });
        if (response.ok) final = ((await response.json()) as { credential: OpenBadgeCredential }).credential;
      } catch {
        /* offline or unsigned deployment: issue a local diploma */
      }
      const signed = final !== null && final.credentialSubject?.id === subjectId;
      const credential = signed && final ? final : buildCredential({ subjectId, module: definition });
      const report: ReportRow[] = definition.lessons.map((l) => {
        const progress = byId.get(l.id);
        return { id: l.id, title: l.title, stars: progress?.stars ?? 0, bestScore: progress?.bestScore ?? 0, maxScore: progress?.maxScore ?? 0 };
      });
      const encoded = await encodeDiplomaPayload({ v: CREDENTIAL_FORMAT, credential, learnerName: name.trim(), salt });
      const verifyUrl = verificationUrl(project.issuerUrl, encoded);
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, { errorCorrectionLevel: "M", margin: 1, width: 320 });
      setIssued({ credential, learnerName: name.trim(), report, verifyUrl, qrDataUrl, signed });
      // The living record remembers the diploma (the credential only: its subject is a salted fingerprint, never the name).
      void noteDiploma(credential).catch(() => undefined);
    } finally {
      setWorking(false);
    }
  }

  if (issued && language && curriculum) {
    return (
      <DiplomaDocument
        diploma={issued}
        language={language}
        moduleTitle={curriculum.levels[levelKey(credentialLevel(issued.credential) ?? 1) as "1" | "2" | "3"]?.title ?? ""}
        locale={locale}
        onBack={() => setIssued(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="text-sm font-semibold">{t("common.language")}</span>
          <select
            value={languageCode}
            onChange={(e) => {
              setLanguageCode(e.target.value);
              setLevel("");
            }}
            className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
          >
            {languages
              .filter((l) => curricula.some((c) => c.language === l.code))
              .map((l) => (
                <option key={l.code} value={l.code} lang={l.bcp47}>
                  {l.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span className="text-sm font-semibold">{t("diploma.module")}</span>
          <select value={level} onChange={(e) => setLevel(e.target.value === "" ? "" : (Number(e.target.value) as Level))} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2">
            <option value="">—</option>
            {modules.map((m) => (
              <option key={m.level} value={m.level}>
                {t(`level.${m.level}`)} · {m.completed}/{m.total}{m.complete ? ` · ${t("diploma.moduleDone")}` : ""}
              </option>
            ))}
          </select>
        </label>
      </Card>

      {curriculum && modules.length === 0 ? <EmptyLanguage language={languageCode} kind="lessons" /> : null}
      <ul className="grid gap-3 sm:grid-cols-3">
        {modules.map((m) => (
          <li key={m.level}>
            <Card className={`h-full ${m.complete ? "border-success" : ""}`}>
              <p className="text-sm text-muted">{t(`level.${m.level}`)}</p>
              <p className="text-xl font-bold">
                <span lang={language?.bcp47} dir={language?.dir}>
                  {curriculum?.levels[levelKey(m.level) as "1" | "2" | "3"]?.title}
                </span>
                <LanguageTag code={languageCode} />
              </p>
              <p className="mt-1">{t("lessons.moduleProgress", { completed: m.completed, total: m.total })}</p>
              <p className="text-sm text-muted">
                <Icon name="star" size={16} className="me-1 inline-block align-middle" />{m.stars}/{m.maxStars}
              </p>
            </Card>
          </li>
        ))}
      </ul>

      {selected ? (
        selected.complete ? (
          <Card className="space-y-3">
            <label className="block">
              <span className="text-sm font-semibold">{t("diploma.learnerName")}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-lg" autoComplete="off" />
            </label>
            <p className="flex items-start gap-2 text-sm text-muted">
            <Icon name="lock" className="h-5 w-5 shrink-0" /> {t("diploma.namePrivacy")}
          </p>
            <Button disabled={!name.trim() || working} onClick={() => void issue()} className="touch-xl text-lg">
              {working ? <Spinner label={t("diploma.working")} /> : `${t("diploma.generate")}`}
            </Button>
          </Card>
        ) : (
          <p className="rounded-card border border-border bg-surface p-4 text-muted">{t("diploma.notComplete")}</p>
        )
      ) : null}
    </div>
  );
}
