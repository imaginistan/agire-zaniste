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
import { ArtefactView } from "@/components/academy/artefact-view";
import { handOver, readFileBytes } from "@/components/academy/files";
import { KeyBadge } from "@/components/academy/key-badge";
import { useAcademy } from "@/components/academy/use-academy";
import { Button, Card } from "@/components/ui/primitives";
import type { AcademyProgramme } from "@/content/schema/academy.schema";
import { REASON_MIN, checkClaim, makeReview, type ClaimProblem, type EvidenceClaim } from "@/engine/academy/record";
import { textLength } from "@/engine/academy/artefacts";
import { useI18n } from "@/i18n/provider";
import { openAcademyPackage, reviewPackage } from "@/lib/storage/academy-packages";
import { ensureLearnerKey, updateProfile } from "@/lib/storage/academy-store";

type Opened = { claim: EvidenceClaim; artefacts: Map<string, string>; problems: ClaimProblem[] };

/**
 * The reviewer's screen: import someone's evidence package, read it, then sign or decline with a
 * reason and hand the signature file back. Everything happens on the reviewer's own device with
 * the reviewer's own key; a person can never sign their own evidence.
 */
export function ReviewView({ programmes }: { programmes: AcademyProgramme[] }) {
  const { t, locale } = useI18n();
  const academy = useAcademy();
  const input = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [penDraft, setPenDraft] = useState<string | null>(null);
  const penName = penDraft ?? academy?.profile.penName ?? "";

  const local = opened
    ? (() => {
        const programme = programmes.find((p) => p.id === opened.claim.programme);
        const mod = programme?.modules.find((m) => m.id === opened.claim.module);
        return programme && mod ? { programme, module: mod } : null;
      })()
    : null;
  const own = !!opened && academy?.key?.publicKey === opened.claim.learner;

  async function take(file: File) {
    setBusy(true);
    setNotice(null);
    setOpened(null);
    try {
      const result = await openAcademyPackage(await readFileBytes(file));
      if (result.kind !== "claim") {
        setNotice({
          tone: "bad",
          text: t(result.kind === "invalid" ? `academy.package.${result.reason}` : "academy.package.not-evidence"),
        });
        return;
      }
      const programme = programmes.find((p) => p.id === result.claim.programme);
      const mod = programme?.modules.find((m) => m.id === result.claim.module);
      const problems = await checkClaim(
        result.claim,
        result.artefacts,
        programme && mod ? { programme, module: mod } : null,
      );
      setOpened({ claim: result.claim, artefacts: result.artefacts, problems });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function answer(approve: boolean) {
    if (!opened || !local) return;
    setBusy(true);
    try {
      const key = await ensureLearnerKey();
      const name = penName.trim() || undefined;
      await updateProfile({ penName: name });
      const review = await makeReview(opened.claim, approve ? { approve: true } : { approve: false, reason }, {
        ...key,
        penName: name,
      });
      const zip = await reviewPackage(
        review,
        key,
        { [locale]: local.module.title.en },
        name ?? key.publicKey.slice(0, 10),
      );
      const shared = await handOver(
        zip,
        `academy-review-${opened.claim.module}-${key.publicKey.slice(0, 6).replace(/[^A-Za-z0-9]/g, "x")}.zip`,
        "application/zip",
      );
      setNotice({
        tone: "ok",
        text: t(
          approve ? (shared ? "academy.review.signedShared" : "academy.review.signedSaved") : "academy.review.declined",
        ),
      });
    } catch {
      setNotice({ tone: "bad", text: t("academy.keyMissing") });
    } finally {
      setBusy(false);
    }
  }

  const canSign = !!opened && !!local && opened.problems.length === 0 && !own;

  return (
    <div className="space-y-5">
      <p className="font-read text-lg leading-relaxed">{t("academy.review.intro")}</p>
      <Card className="space-y-3">
        <Button className="min-h-12" disabled={busy} onClick={() => input.current?.click()}>
          <Icon name="download" size={20} /> {t("academy.review.import")}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".zip,application/zip"
          className="sr-only"
          aria-label={t("academy.review.import")}
          data-evidence-input
          onChange={(e) => (e.target.files?.[0] ? void take(e.target.files[0]) : undefined)}
        />
        {academy?.key ? (
          <KeyBadge publicKey={academy.key.publicKey} label={t("academy.myKey")} name={t("academy.review.youSign")} />
        ) : (
          <p className="text-sm text-muted">{t("academy.review.keyCreated")}</p>
        )}
        <label className="grid min-w-0 grid-cols-1 gap-1 text-sm">
          <span className="font-bold">{t("academy.penName")}</span>
          <input
            value={penName}
            onChange={(e) => setPenDraft(e.target.value)}
            maxLength={60}
            dir="auto"
            className="min-h-11 rounded-xl border border-line bg-panel px-3"
          />
          <span className="text-muted">{t("academy.penNameHint")}</span>
        </label>
      </Card>

      {notice ? (
        <p className={`font-bold ${notice.tone === "ok" ? "text-leaf" : "text-danger-ink"}`} role="status">
          {notice.text}
        </p>
      ) : null}

      {opened ? (
        <div data-claim>
          <Card className="space-y-4">
            <div>
              <p className="text-sm font-bold text-muted">
                {local ? <AcademyText text={local.programme.title} /> : opened.claim.programme}
              </p>
              <h2 className="font-read text-2xl font-semibold">
                {local ? <AcademyText text={local.module.title} /> : opened.claim.module}
              </h2>
            </div>
            <KeyBadge
              publicKey={opened.claim.learner}
              label={t("academy.learnerKey")}
              name={opened.claim.penName ?? t("academy.review.noPenName")}
            />
            {opened.problems.length > 0 ? (
              <ul
                className="grid gap-1 rounded-lg border border-danger p-3 text-sm font-bold text-danger-ink"
                role="alert"
                data-claim-problems
              >
                {opened.problems.map((p) => (
                  <li key={p}>{t(`academy.claim.${p}`)}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm font-bold text-leaf">{t("academy.claim.sound")}</p>
            )}
            {local ? (
              <section>
                <h3 className="mb-1 text-sm font-bold uppercase tracking-wider text-muted">{t("academy.outcomes")}</h3>
                <ul className="font-read list-disc space-y-1 ps-6">
                  {local.module.outcomes.map((o, i) => (
                    <AcademyText key={i} as="li" text={o} />
                  ))}
                </ul>
              </section>
            ) : null}
            <ul className="grid gap-4">
              {opened.claim.entries.map((entry) => {
                const item = local?.module.evidence.find((e) => e.id === entry.evidence);
                const text = opened.artefacts.get(entry.artefactSha256);
                return (
                  <li key={entry.sig} className="rounded-xl border border-line p-3">
                    <h3 className="mb-2 font-bold">{item ? <AcademyText text={item.title} /> : entry.evidence}</h3>
                    {text !== undefined ? (
                      <ArtefactView text={text} />
                    ) : (
                      <p className="text-sm text-danger-ink">{t("academy.claim.artefact-missing")}</p>
                    )}
                  </li>
                );
              })}
            </ul>
            {own ? (
              <p className="font-bold text-danger-ink" role="alert">
                {t("academy.review.own")}
              </p>
            ) : null}
            <div className="grid gap-3 border-t border-line pt-3">
              <Button
                variant="success"
                className="min-h-12"
                disabled={busy || !canSign}
                onClick={() => void answer(true)}
                data-sign
              >
                <Icon name="check" size={20} /> {t("academy.review.sign")}
              </Button>
              <label className="grid min-w-0 grid-cols-1 gap-1 text-sm">
                <span className="font-bold">{t("academy.review.reason")}</span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  dir="auto"
                  className="font-read rounded-xl border border-line bg-panel p-3 text-base"
                />
              </label>
              <Button
                variant="ghost"
                className="min-h-11 justify-self-start"
                disabled={busy || !local || own || textLength(reason) < REASON_MIN}
                onClick={() => void answer(false)}
              >
                <Icon name="close" size={18} /> {t("academy.review.decline")}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
