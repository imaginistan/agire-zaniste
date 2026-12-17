/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/art/icon";
import { LightSignature } from "@/components/art/light-signature";
import { AcademyText, useAcademyText } from "@/components/academy/academy-text";
import { EvidenceRow, type LessonChoice } from "@/components/academy/evidence-row";
import { handOver, readFileBytes } from "@/components/academy/files";
import { KeyBadge } from "@/components/academy/key-badge";
import { PaperFrame } from "@/components/academy/paper";
import { ReviewVerdictText } from "@/components/academy/verdict";
import { useAcademy } from "@/components/academy/use-academy";
import { Button, Card } from "@/components/ui/primitives";
import type { AcademyEvidence, AcademyModule, AcademyProgramme } from "@/content/schema/academy.schema";
import {
  academyVerificationUrl,
  buildAcademyCredential,
  encodeAcademyPayload,
  type AcademyPayload,
} from "@/credentials/academy";
import { prepareSubject } from "@/credentials/credential";
import { readConfirmation, type ArtefactResult } from "@/engine/academy/artefacts";
import {
  judgeReviews,
  makeEntry,
  moduleDigest,
  moduleStatus,
  readingDigest,
  type ModuleStatus,
  type ReviewVerdict,
  type SignedReview,
} from "@/engine/academy/record";
import { useI18n } from "@/i18n/provider";
import { evidencePackage, openAcademyPackage } from "@/lib/storage/academy-packages";
import {
  AcademyKeyMissing,
  addCredential,
  addEntry,
  addReviews,
  ensureLearnerKey,
  getArtefact,
  getLearnerKey,
  getRecord,
} from "@/lib/storage/academy-store";

type TextCheck = { moduleSha256: string; readingSha256: string; published: boolean; reviewers: number };

/** The module page of the Academy (after the prototype): reading, outcomes, evidence, reviewers, micro-credential. */
export function ModuleView({
  programme,
  module,
  publishedSha256,
  lessons,
  position,
}: {
  programme: AcademyProgramme;
  module: AcademyModule;
  publishedSha256: string;
  lessons: LessonChoice[];
  position: number;
}) {
  const { t, locale } = useI18n();
  const pick = useAcademyText();
  const academy = useAcademy();
  const [status, setStatus] = useState<ModuleStatus | null>(null);
  const [judged, setJudged] = useState<{ review: SignedReview; verdict: ReviewVerdict }[]>([]);
  const [check, setCheck] = useState<TextCheck | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<AcademyPayload | null>(null);
  const reviewInput = useRef<HTMLInputElement>(null);
  const learner = academy?.key?.publicKey ?? academy?.record.learner ?? null;

  useEffect(() => {
    if (!academy) return;
    let active = true;
    void (async () => {
      const next = await moduleStatus(programme, module, learner, academy.record.entries, academy.record.reviews);
      const mine = academy.record.reviews.filter((r) => r.programme === programme.id && r.module === module.id);
      const verdicts = learner
        ? await judgeReviews(mine, {
            learner,
            programme: programme.id,
            edition: programme.edition,
            module: module.id,
            moduleSha256: next.moduleSha256,
            entriesSha256: next.entriesSha256,
          })
        : [];
      if (active) {
        setStatus(next);
        setJudged(verdicts);
      }
    })();
    return () => {
      active = false;
    };
  }, [academy, programme, module, learner]);

  const readingText = pick(module.reading.text);
  const credential = academy?.record.credentials.find(
    (c) =>
      c.credential["ext:programme"].id === programme.id &&
      c.credential["ext:module"].id === module.id &&
      c.credential["ext:moduleSha256"] === status?.moduleSha256,
  );

  async function readingArtefact(): Promise<ArtefactResult> {
    return readConfirmation({
      moduleSha256: await moduleDigest(programme, module),
      readingSha256: await readingDigest(readingText.text),
      language: readingText.lang,
      confirmed: true,
    });
  }

  async function save(item: AcademyEvidence, result: ArtefactResult) {
    if (!result.ok) return;
    let key;
    try {
      key = await ensureLearnerKey();
    } catch (error) {
      throw error instanceof AcademyKeyMissing ? new Error("key-missing") : error;
    }
    const entry = await makeEntry({
      programme,
      module,
      evidence: item.id,
      proof: item.proof,
      artefactText: result.text,
      learner: key.publicKey,
      privateKey: key.privateKey,
    });
    await addEntry(entry, result.text);
    setNotice({ tone: "ok", text: t("academy.evidence.saved") });
  }

  async function verifyText() {
    const moduleSha256 = await moduleDigest(programme, module);
    const readingSha256 = await readingDigest(readingText.text);
    const reviewers = new Set(
      (academy?.record.reviews ?? [])
        .filter((r) => r.module === module.id && r.moduleSha256 === moduleSha256 && r.decision === "approve")
        .map((r) => r.reviewer),
    ).size;
    setCheck({ moduleSha256, readingSha256, published: moduleSha256 === publishedSha256, reviewers });
  }

  async function exportEvidence() {
    if (!status?.readyForReview || !academy) return;
    setBusy(true);
    try {
      const key = await ensureLearnerKey();
      const artefacts = new Map<string, string>();
      for (const entry of status.entries) {
        const text = await getArtefact(entry.artefactSha256);
        if (text !== undefined) artefacts.set(entry.artefactSha256, text);
      }
      const penName = academy.profile.penName?.trim() || undefined;
      const claim = {
        type: "academy-claim" as const,
        v: 1 as const,
        programme: programme.id,
        edition: programme.edition,
        module: module.id,
        moduleSha256: status.moduleSha256,
        learner: key.publicKey,
        ...(penName ? { penName } : {}),
        entries: status.entries,
      };
      const zip = await evidencePackage(
        claim,
        artefacts,
        key,
        { [locale]: pick(module.title).text },
        penName ?? key.publicKey.slice(0, 10),
      );
      const shared = await handOver(zip, `academy-evidence-${module.id}.zip`, "application/zip");
      setNotice({ tone: "ok", text: t(shared ? "academy.export.shared" : "academy.export.saved") });
    } catch {
      setNotice({ tone: "bad", text: t("academy.keyMissing") });
    } finally {
      setBusy(false);
    }
  }

  async function importReview(file: File) {
    setBusy(true);
    setNotice(null);
    try {
      const opened = await openAcademyPackage(await readFileBytes(file));
      // The record may still be loading from IndexedDB when a file is chosen right after the page
      // opens: ask the store itself rather than taking "not loaded yet" for "another learner".
      const owner = learner ?? (await getLearnerKey())?.publicKey ?? (await getRecord()).learner ?? null;
      if (opened.kind !== "review")
        setNotice({
          tone: "bad",
          text: t(opened.kind === "invalid" ? `academy.package.${opened.reason}` : "academy.package.not-review"),
        });
      else if (
        !owner ||
        opened.review.learner !== owner ||
        opened.review.module !== module.id ||
        opened.review.programme !== programme.id
      )
        setNotice({ tone: "bad", text: t("academy.package.other-learner") });
      else {
        await addReviews([opened.review]);
        setNotice({
          tone: "ok",
          text: t(
            opened.review.decision === "approve" ? "academy.reviews.imported" : "academy.reviews.importedDecline",
          ),
        });
      }
    } finally {
      setBusy(false);
      if (reviewInput.current) reviewInput.current.value = "";
    }
  }

  async function issue() {
    if (!status?.complete || !academy) return;
    setBusy(true);
    try {
      const key = await ensureLearnerKey();
      const name = academy.profile.learnerName?.trim();
      const subject = name ? await prepareSubject(name) : null;
      const built = await buildAcademyCredential({
        programme,
        module,
        entries: status.entries,
        reviews: academy.record.reviews,
        learner: { ...key, penName: academy.profile.penName },
        identityHash: subject?.subjectId,
        language: locale,
      });
      const payload: AcademyPayload = {
        v: 1,
        kind: "academy",
        credential: built,
        ...(name && subject ? { learnerName: name, salt: subject.salt } : {}),
      };
      await addCredential(payload);
      setIssued(payload);
    } catch {
      setNotice({ tone: "bad", text: t("common.error") });
    } finally {
      setBusy(false);
    }
  }

  const shown = issued ?? credential ?? null;

  async function openVerify(payload: AcademyPayload) {
    window.location.assign(academyVerificationUrl(window.location.origin, await encodeAcademyPayload(payload)));
  }
  const required = module.review.requiredSignatures;
  const approvals = status?.approvals ?? 0;

  return (
    <PaperFrame>
      <article className="space-y-5">
        <header className="space-y-2">
          <p className="text-sm font-bold text-muted">
            <AcademyText text={programme.title} /> · {t("academy.level", { level: module.level })} ·{" "}
            {t("academy.moduleOf", { n: position + 1, total: programme.modules.length })}
          </p>
          <AcademyText as="h1" text={module.title} className="font-read text-3xl font-semibold leading-tight" />
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-lg border border-line px-2.5 py-1 font-semibold text-muted">
              {t("academy.hours", { hours: module.workloadHours })}
            </span>
            {module.indicativeCredits ? (
              <span className="rounded-lg border border-signal px-2.5 py-1 font-semibold text-signal">
                {t("academy.credits", { credits: module.indicativeCredits })}
              </span>
            ) : null}
            <span className="rounded-lg border border-leaf px-2.5 py-1 font-semibold text-leaf" data-review-chip>
              {t("academy.reviews.count", { count: approvals, required })}
            </span>
            <span className="rounded-lg border border-line px-2.5 py-1 font-semibold text-muted">CC BY-SA</span>
          </div>
          <AcademyText as="p" text={module.description} className="font-read text-lg leading-relaxed" />
        </header>

        <section aria-labelledby="reading-h" className="space-y-2">
          <h2 id="reading-h" className="text-sm font-bold uppercase tracking-wider text-muted">
            {t("academy.reading")}
          </h2>
          {module.reading.placeholder ? (
            <p
              className="inline-block rounded-md border border-dashed border-sun px-2 py-0.5 text-sm font-bold text-sun"
              data-placeholder
            >
              {t("academy.placeholder")}
            </p>
          ) : null}
          <AcademyText as="p" text={module.reading.text} className="font-read text-[1.0625rem] leading-relaxed" />
        </section>

        <section aria-labelledby="outcomes-h">
          <h2 id="outcomes-h" className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">
            {t("academy.outcomes")}
          </h2>
          <ul className="font-read list-disc space-y-1 ps-6 text-[1.0625rem] leading-relaxed">
            {module.outcomes.map((o, i) => (
              <AcademyText key={i} as="li" text={o} />
            ))}
          </ul>
        </section>

        <Card className="py-1">
          <h2 className="sr-only">{t("academy.evidence")}</h2>
          <ul>
            {module.evidence.map((item) => (
              <EvidenceRow
                key={item.id}
                item={item}
                entry={status?.entries.find((e) => e.evidence === item.id)}
                approvals={approvals}
                required={required}
                lessons={lessons}
                reading={readingArtefact}
                onSave={save}
              />
            ))}
          </ul>
        </Card>

        {notice ? (
          <p className={`font-bold ${notice.tone === "ok" ? "text-leaf" : "text-danger-ink"}`} role="status">
            {notice.text}
          </p>
        ) : null}

        <Card className="space-y-3">
          <h2 className="font-bold">{t("academy.reviews.title")}</h2>
          <p className="text-sm text-muted">{t("academy.reviews.how", { required })}</p>
          {judged.length === 0 ? <p className="text-sm text-muted">{t("academy.reviews.none")}</p> : null}
          <ul className="grid gap-3">
            {judged.map(({ review, verdict }) => (
              <li key={review.sig} data-review-verdict={verdict}>
                <KeyBadge publicKey={review.reviewer} name={review.penName} label={t("academy.reviewerSignature")}>
                  <ReviewVerdictText verdict={verdict} reason={review.reason} />
                </KeyBadge>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="min-h-11"
              disabled={busy || !status?.readyForReview}
              onClick={() => void exportEvidence()}
            >
              <Icon name="share" size={18} /> {t("academy.export.evidence")}
            </Button>
            <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => reviewInput.current?.click()}>
              <Icon name="download" size={18} /> {t("academy.reviews.import")}
            </Button>
            <input
              ref={reviewInput}
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              aria-label={t("academy.reviews.import")}
              data-review-input
              onChange={(e) => (e.target.files?.[0] ? void importReview(e.target.files[0]) : undefined)}
            />
          </div>
          {!status?.readyForReview ? <p className="text-sm text-muted">{t("academy.export.notReady")}</p> : null}
        </Card>

        <Card className="space-y-3">
          {check ? (
            <div className="flex items-start gap-3" data-text-check={check.published ? "same" : "different"}>
              <LightSignature
                digest={check.moduleSha256}
                label={t("academy.text.signature")}
                className="w-32 shrink-0"
              />
              <div className="min-w-0 space-y-1 text-sm">
                <p className={`font-bold ${check.published ? "text-leaf" : "text-danger-ink"}`}>
                  {t(check.published ? "academy.text.same" : "academy.text.different")}
                </p>
                <p className="break-all font-mono text-xs text-muted" dir="ltr">
                  SHA-256: {check.moduleSha256.slice(0, 32)}…
                </p>
                <p className="text-muted">{t("academy.text.reviewers", { count: check.reviewers })}</p>
                <p className="text-muted">{t("academy.text.local")}</p>
              </div>
            </div>
          ) : (
            <Button variant="ghost" className="min-h-11 w-full" onClick={() => void verifyText()}>
              <Icon name="shield" size={18} /> {t("academy.text.verify")}
            </Button>
          )}
          <Button
            className="min-h-12 w-full"
            disabled={busy || !status?.complete}
            onClick={() => void issue()}
            data-issue
          >
            <Icon name="cap" size={20} />{" "}
            {t(
              shown
                ? "academy.credential.ready"
                : status?.complete
                  ? "academy.credential.make"
                  : "academy.credential.locked",
            )}
          </Button>
          {shown ? (
            <div className="grid gap-2 text-sm" data-credential-ready>
              <p className="text-muted">{t("academy.credential.selfIssued", { count: approvals })}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  className="min-h-11"
                  onClick={() =>
                    void handOver(
                      JSON.stringify(shown, null, 2),
                      `academy-credential-${module.id}.json`,
                      "application/json",
                    )
                  }
                >
                  <Icon name="download" size={18} /> {t("academy.credential.download")}
                </Button>
                <Button variant="ghost" className="min-h-11" onClick={() => void openVerify(shown)} data-verify-link>
                  <Icon name="shield" size={18} /> {t("academy.credential.verify")}
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      </article>
    </PaperFrame>
  );
}
