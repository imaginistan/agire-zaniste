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
import { handOver } from "@/components/academy/files";
import { KeyBadge } from "@/components/academy/key-badge";
import { ExcerptView, dayText } from "@/components/record/entry-card";
import { Button, Card } from "@/components/ui/primitives";
import { WITNESS_ROLES, type SignedEntry, type WitnessRole } from "@/engine/record/schema";
import { useI18n } from "@/i18n/provider";
import { openWitnessRequest, witnessFile } from "@/lib/storage/record-store";

type Opened = { entry: SignedEntry; evidenceMatches: boolean | null };

/**
 * The witness's side: open someone's request file, look at the entry and its work, and sign with
 * this device's own key that you saw it. The signature says who saw it, never what it is worth.
 */
export function WitnessPanel() {
  const { t, locale } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [role, setRole] = useState<WitnessRole>("teacher");
  const [penName, setPenName] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; key: string } | null>(null);

  async function open(file: File) {
    setNotice(null);
    const result = await openWitnessRequest(await file.text());
    if (result.ok) setOpened({ entry: result.entry, evidenceMatches: result.evidenceMatches });
    else {
      setOpened(null);
      setNotice({
        tone: "bad",
        key: result.reason === "signature" ? "record.witness.badSignature" : "record.witness.notRequest",
      });
    }
  }

  async function sign() {
    if (!opened) return;
    const result = await witnessFile(opened.entry, role, penName);
    if (!result.ok) {
      setNotice({ tone: "bad", key: result.reason === "own-work" ? "record.witness.ownWork" : "record.keyMissing" });
      return;
    }
    await handOver(result.text, `witness-${opened.entry.sig.slice(0, 8)}.json`, "application/json");
    setNotice({ tone: "ok", key: "record.witness.signed" });
    setOpened(null);
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-bold">{t("record.witness.title")}</h2>
      <p className="text-sm text-muted">{t("record.witness.hint")}</p>
      <Button variant="ghost" className="min-h-11" onClick={() => input.current?.click()}>
        <Icon name="upload" size={18} /> {t("record.witness.open")}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        aria-label={t("record.witness.open")}
        data-witness-request
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void open(file);
          e.target.value = "";
        }}
      />
      {notice ? (
        <p role="status" className={`font-bold ${notice.tone === "ok" ? "text-leaf" : "text-danger-ink"}`}>
          {t(notice.key)}
        </p>
      ) : null}
      {opened ? (
        <div className="kok-inset space-y-3">
          <p className="text-sm text-muted">
            {t(`record.kind.${opened.entry.kind}`)} · {dayText(opened.entry.day, locale)}
          </p>
          <p className="font-read text-lg font-semibold" dir="auto" lang={opened.entry.title.lang}>
            {opened.entry.title.text}
          </p>
          {opened.entry.outcomes.length ? (
            <ul className="list-disc ps-5 text-sm">
              {opened.entry.outcomes.map((o, i) => (
                <li key={i} dir="auto" lang={o.lang}>
                  {o.text}
                </li>
              ))}
            </ul>
          ) : null}
          {opened.entry.evidence?.excerpt ? <ExcerptView excerpt={opened.entry.evidence.excerpt} /> : null}
          {opened.evidenceMatches !== null ? (
            <p className={`text-sm font-bold ${opened.evidenceMatches ? "" : "text-danger-ink"}`}>
              {t(opened.evidenceMatches ? "record.witness.evidenceMatches" : "record.witness.evidenceMismatch")}
            </p>
          ) : null}
          <KeyBadge publicKey={opened.entry.learner} label={t("record.verify.key")} />
          <label className="grid gap-1 text-sm">
            <span className="font-bold">{t("record.witness.role")}</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as WitnessRole)}
              className="cira-input min-h-11 px-3"
            >
              {WITNESS_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`record.role.${r}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-bold">{t("record.witness.penName")}</span>
            <input
              value={penName}
              onChange={(e) => setPenName(e.target.value)}
              maxLength={60}
              dir="auto"
              className="cira-input min-h-11 px-3"
            />
          </label>
          <Button className="min-h-11" disabled={opened.evidenceMatches === false} onClick={() => void sign()}>
            <Icon name="shield" size={18} /> {t("record.witness.sign")}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
