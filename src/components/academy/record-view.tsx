/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/art/icon";
import { AcademyText } from "@/components/academy/academy-text";
import { handOver, readFileBytes } from "@/components/academy/files";
import { KeyBadge } from "@/components/academy/key-badge";
import { useAcademy } from "@/components/academy/use-academy";
import { Button, Card } from "@/components/ui/primitives";
import type { AcademyProgramme } from "@/content/schema/academy.schema";
import { academyVerificationUrl, encodeAcademyPayload, type AcademyPayload } from "@/credentials/academy";
import { formatDate } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { ensureLearnerKey, importKeyFile, keyFile, updateProfile } from "@/lib/storage/academy-store";
import { exportBackup, importBackup } from "@/lib/storage/backup";

/**
 * "My record": the learner's key and its fingerprint, the record's export and import, the key's
 * export and import, and the micro-credentials made on this device. The record exists only here
 * until the person exports it.
 */
export function RecordView({ programmes }: { programmes: AcademyProgramme[] }) {
  const { t, locale } = useI18n();
  const academy = useAcademy();
  const recordInput = useRef<HTMLInputElement>(null);
  const keyInput = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [names, setNames] = useState<{ penName?: string; learnerName?: string }>({});
  if (!academy) return null;
  const { record, key, profile } = academy;
  const keyMissing = !!record.learner && key?.publicKey !== record.learner;
  const penName = names.penName ?? profile.penName ?? "";
  const learnerName = names.learnerName ?? profile.learnerName ?? "";

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await work();
    } catch {
      setNotice({ tone: "bad", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  };

  const exportRecord = () =>
    run(async () => {
      // The same backup as /record: the Academy record and the living record in one signed package.
      const zip = await exportBackup({ [locale]: t("academy.record.title") });
      const shared = await handOver(zip, "academy-record.zip", "application/zip");
      setNotice({ tone: "ok", text: t(shared ? "academy.export.shared" : "academy.export.saved") });
    });

  const exportKey = () =>
    run(async () => {
      const k = await ensureLearnerKey();
      await handOver(keyFile(k), "academy-key.json", "application/json");
      setNotice({ tone: "ok", text: t("academy.key.exported") });
    });

  const takeRecord = (file: File) =>
    run(async () => {
      const opened = await importBackup(await readFileBytes(file));
      if (opened.kind === "invalid")
        setNotice({
          tone: "bad",
          text: t(opened.reason === "not-record" ? "academy.package.not-record" : `academy.package.${opened.reason}`),
        });
      else setNotice({ tone: opened.academy === "imported" ? "ok" : "bad", text: t(`academy.record.${opened.academy}`) });
      if (recordInput.current) recordInput.current.value = "";
    });

  const takeKey = (file: File) =>
    run(async () => {
      const result = await importKeyFile(await file.text());
      setNotice({ tone: result === "imported" || result === "same" ? "ok" : "bad", text: t(`academy.key.${result}`) });
      if (keyInput.current) keyInput.current.value = "";
    });

  const moduleTitle = (programmeId: string, moduleId: string) =>
    programmes.find((p) => p.id === programmeId)?.modules.find((m) => m.id === moduleId)?.title;
  const modules = [...new Set(record.entries.map((e) => `${e.programme}/${e.module}`))];

  const openVerify = async (payload: AcademyPayload) =>
    window.location.assign(academyVerificationUrl(window.location.origin, await encodeAcademyPayload(payload)));

  return (
    <div className="space-y-5">
      <Card className="border-2 border-sun">
        <p className="flex items-start gap-2 font-bold" data-record-warning>
          <Icon name="info" size={22} className="shrink-0 text-sun" /> {t("academy.record.warning")}
        </p>
      </Card>

      {notice ? (
        <p className={`font-bold ${notice.tone === "ok" ? "text-leaf" : "text-danger-ink"}`} role="status">
          {notice.text}
        </p>
      ) : null}

      <Card className="space-y-3">
        <h2 className="font-bold">{t("academy.myKey")}</h2>
        {key ? (
          <KeyBadge publicKey={key.publicKey} label={t("academy.myKey")} size="w-24">
            <p className="mt-1 text-muted">{t("academy.key.hint")}</p>
          </KeyBadge>
        ) : (
          <Button
            variant="ghost"
            className="min-h-11"
            disabled={busy || keyMissing}
            onClick={() => void run(async () => void (await ensureLearnerKey()))}
          >
            <Icon name="key" size={18} /> {t("academy.key.create")}
          </Button>
        )}
        {keyMissing ? (
          <p className="font-bold text-danger-ink" role="alert">
            {t("academy.keyMissing")}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="min-h-11" disabled={busy || !key} onClick={() => void exportKey()}>
            <Icon name="key" size={18} /> {t("academy.key.export")}
          </Button>
          <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => keyInput.current?.click()}>
            <Icon name="download" size={18} /> {t("academy.key.import")}
          </Button>
          <input
            ref={keyInput}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label={t("academy.key.import")}
            data-key-input
            onChange={(e) => (e.target.files?.[0] ? void takeKey(e.target.files[0]) : undefined)}
          />
        </div>
        <p className="text-sm text-muted">{t("academy.key.secret")}</p>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">{t("academy.record.names")}</h2>
        <label className="grid min-w-0 grid-cols-1 gap-1 text-sm">
          <span className="font-bold">{t("academy.penName")}</span>
          <input
            value={penName}
            onChange={(e) => setNames((n) => ({ ...n, penName: e.target.value }))}
            onBlur={() => void updateProfile({ penName: penName.trim() || undefined })}
            maxLength={60}
            dir="auto"
            className="min-h-11 rounded-xl border border-line bg-panel px-3"
          />
          <span className="text-muted">{t("academy.penNameHint")}</span>
        </label>
        <label className="grid min-w-0 grid-cols-1 gap-1 text-sm">
          <span className="font-bold">{t("academy.learnerName")}</span>
          <input
            value={learnerName}
            onChange={(e) => setNames((n) => ({ ...n, learnerName: e.target.value }))}
            onBlur={() => void updateProfile({ learnerName: learnerName.trim() || undefined })}
            maxLength={120}
            dir="auto"
            className="min-h-11 rounded-xl border border-line bg-panel px-3"
          />
          <span className="text-muted">{t("academy.learnerNameHint")}</span>
        </label>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">{t("academy.record.file")}</h2>
        <p className="text-sm text-muted">
          {t("academy.record.entries", { count: record.entries.length, reviews: record.reviews.length })}
        </p>
        <ul className="grid min-w-0 grid-cols-1 gap-1 text-sm">
          {modules.map((m) => {
            const [programmeId, moduleId] = m.split("/");
            const title = moduleTitle(programmeId, moduleId);
            return <li key={m}>{title ? <AcademyText text={title} /> : moduleId}</li>;
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="min-h-11"
            disabled={busy || !record.learner || keyMissing}
            onClick={() => void exportRecord()}
          >
            <Icon name="share" size={18} /> {t("academy.record.export")}
          </Button>
          <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => recordInput.current?.click()}>
            <Icon name="download" size={18} /> {t("academy.record.import")}
          </Button>
          <input
            ref={recordInput}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            aria-label={t("academy.record.import")}
            data-record-input
            onChange={(e) => (e.target.files?.[0] ? void takeRecord(e.target.files[0]) : undefined)}
          />
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">{t("academy.credentials")}</h2>
        {record.credentials.length === 0 ? <p className="text-sm text-muted">{t("academy.credentials.none")}</p> : null}
        <ul className="grid gap-3">
          {record.credentials.map((payload) => (
            <li key={payload.credential.id} className="rounded-xl border border-line p-3" data-credential>
              <p className="font-bold" dir="auto">
                {payload.credential.credentialSubject.achievement.name}
              </p>
              <p className="text-sm text-muted">
                {formatDate(payload.credential.validFrom, locale)} ·{" "}
                {t("academy.credential.selfIssued", { count: payload.credential["ext:reviews"].length })}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  className="min-h-11"
                  onClick={() =>
                    void handOver(
                      JSON.stringify(payload, null, 2),
                      `academy-credential-${payload.credential["ext:module"].id}.json`,
                      "application/json",
                    )
                  }
                >
                  <Icon name="download" size={18} /> {t("academy.credential.download")}
                </Button>
                <Button variant="ghost" className="min-h-11" onClick={() => void openVerify(payload)}>
                  <Icon name="shield" size={18} /> {t("academy.credential.verify")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
