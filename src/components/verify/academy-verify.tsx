/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useEffect, useState } from "react";
import { KeyBadge } from "@/components/academy/key-badge";
import { ReviewVerdictText } from "@/components/academy/verdict";
import { Card, Spinner } from "@/components/ui/primitives";
import {
  decodeAcademyPayload,
  parseAcademyPayload,
  verifyAcademyCredential,
  type AcademyVerification,
} from "@/credentials/academy";
import { formatDate } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

/**
 * An Academy micro-credential on /verify. It has its own states and its own colours, never the
 * green "valid school diploma" state: at best it is "signed by the learner and N reviewers; not
 * issued by a school". Everything is checked here, in the browser, with no server.
 */
const STYLE: Record<AcademyVerification["status"], string> = {
  "self-issued": "border-signal bg-signal/10",
  incomplete: "border-accent bg-accent/10",
  tampered: "border-danger bg-danger/10 text-danger-ink",
  "invalid-signature": "border-danger bg-danger/10 text-danger-ink",
};

export type AcademySource = { encoded: string } | { json: string };

async function verifySource(source: AcademySource): Promise<AcademyVerification> {
  const payload =
    "encoded" in source ? await decodeAcademyPayload(source.encoded) : parseAcademyPayload(JSON.parse(source.json));
  return verifyAcademyCredential(payload.credential, { learnerName: payload.learnerName, salt: payload.salt });
}

export function AcademyVerify({ source }: { source: AcademySource }) {
  const { t, locale } = useI18n();
  const [outcome, setOutcome] = useState<{ source: AcademySource; result: AcademyVerification | null } | null>(null);

  useEffect(() => {
    let active = true;
    verifySource(source)
      .then((result) => active && setOutcome({ source, result }))
      .catch(() => active && setOutcome({ source, result: null }));
    return () => {
      active = false;
    };
  }, [source]);

  if (!outcome || outcome.source !== source) return <Spinner label={t("verify.checking")} />;
  const result = outcome.result;
  if (!result || !result.credential) {
    return (
      <div data-academy-status="invalid-signature">
        <Card className="border-2 border-danger bg-danger/10 text-danger-ink">
          <p className="text-lg font-bold">{t("academy.verify.invalid-signature")}</p>
        </Card>
      </div>
    );
  }
  const c = result.credential;
  const mc = c["ext:microCredential"];
  const honest = result.status === "self-issued" || result.status === "incomplete";
  return (
    <div data-academy-status={result.status}>
      <Card className={`border-2 ${STYLE[result.status]}`}>
        <p className="text-lg font-bold">
          {t(`academy.verify.${result.status}`, { count: result.counted, required: result.required })}
        </p>
        <p className="mt-1 text-sm">{t("academy.verify.honest")}</p>
        {honest ? (
          <dl className="mt-4 grid gap-2 text-foreground sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="text-sm text-muted">{t("academy.verify.title")}</dt>
            <dd className="font-semibold" dir="auto">
              {mc.title}
            </dd>
            <dt className="text-sm text-muted">{t("verify.learner")}</dt>
            <dd>
              {result.learnerName ? <p className="font-semibold">{result.learnerName}</p> : null}
              <KeyBadge publicKey={result.learnerKey!} label={t("academy.learnerKey")} name={c.issuer.name} />
            </dd>
            <dt className="text-sm text-muted">{t("academy.verify.issuer")}</dt>
            <dd>{t("academy.verify.selfIssued")}</dd>
            <dt className="text-sm text-muted">{t("verify.issued")}</dt>
            <dd>{formatDate(mc.dateOfIssue, locale)}</dd>
            <dt className="text-sm text-muted">{t("academy.outcomes")}</dt>
            <dd>
              <ul className="list-disc ps-5" dir="auto">
                {mc.learningOutcomes.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </dd>
            <dt className="text-sm text-muted">{t("academy.verify.workload")}</dt>
            <dd>
              {t("academy.hours", { hours: mc.notionalWorkloadHours })}
              {mc.indicativeCredits ? ` · ${t("academy.credits", { credits: mc.indicativeCredits.value })}` : ""}
            </dd>
            <dt className="text-sm text-muted">{t("academy.verify.level")}</dt>
            <dd>
              {t("academy.level", { level: mc.level.academyLevel })} · {t("academy.verify.noFramework")}
            </dd>
            <dt className="text-sm text-muted">{t("academy.verify.assessment")}</dt>
            <dd>{t("academy.verify.peerReview", { required: result.required })}</dd>
            <dt className="text-sm text-muted">{t("academy.participation")}</dt>
            <dd dir="auto">{mc.participation}</dd>
            <dt className="text-sm text-muted">{t("academy.qualityAssurance")}</dt>
            <dd dir="auto">{mc.qualityAssurance}</dd>
            <dt className="text-sm text-muted">{t("academy.verify.reviewers")}</dt>
            <dd>
              <ul className="grid gap-3">
                {result.reviewers.map((r, i) => (
                  <li key={`${r.publicKey}-${i}`} data-review-verdict={r.verdict}>
                    <KeyBadge publicKey={r.publicKey} name={r.penName} label={t("academy.reviewerSignature")}>
                      <ReviewVerdictText verdict={r.verdict} />
                    </KeyBadge>
                  </li>
                ))}
              </ul>
            </dd>
            <dt className="text-sm text-muted">{t("verify.id")}</dt>
            <dd className="ltr-only break-all font-mono text-sm">{c.id}</dd>
          </dl>
        ) : null}
      </Card>
    </div>
  );
}
