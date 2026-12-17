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
import { ExcerptView, dayText } from "@/components/record/entry-card";
import { Card, Spinner } from "@/components/ui/primitives";
import { byYear } from "@/engine/record/log";
import { decodeFromLink, parseSharedText, verifyShared, type SharedVerification } from "@/engine/record/selection";
import { useI18n } from "@/i18n/provider";

/**
 * A shared living record on /verify. Its own states and colours: "self-signed", "witnessed by N
 * keys", "tampered", "invalid", never the green "valid school diploma". Everything is checked
 * here in the browser, with no server.
 */
const STYLE: Record<SharedVerification["status"], string> = {
  "self-signed": "border-accent bg-accent/10",
  witnessed: "border-signal bg-signal/10",
  tampered: "border-danger bg-danger/10 text-danger-ink",
  invalid: "border-danger bg-danger/10 text-danger-ink",
};

export type RecordSource = { encoded: string } | { json: string };

async function verifySource(source: RecordSource): Promise<SharedVerification> {
  const raw = "encoded" in source ? await decodeFromLink(source.encoded) : parseSharedText(source.json);
  return verifyShared(raw);
}

export function RecordVerify({ source }: { source: RecordSource }) {
  const { t, locale } = useI18n();
  const [outcome, setOutcome] = useState<{ source: RecordSource; result: SharedVerification | null } | null>(null);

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
  const status = result?.status ?? "invalid";
  return (
    <div data-record-status={status}>
      <Card className={`border-2 ${STYLE[status]}`}>
        <p className="text-sm font-bold">{t("record.verify.title")}</p>
        <p className="text-lg font-bold">{t(`record.verify.${status}`, { count: result?.witnessKeys ?? 0 })}</p>
        <p className="mt-1 text-sm">{t("academy.verify.honest")}</p>
        {result && result.learner && status !== "invalid" ? (
          <dl className="mt-4 grid gap-2 text-foreground sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="text-sm text-muted">{t("record.verify.keptBy")}</dt>
            <dd dir="auto">{result.holder ?? t("record.print.noName")}</dd>
            <dt className="text-sm text-muted">{t("record.verify.key")}</dt>
            <dd>
              <KeyBadge publicKey={result.learner} label={t("record.verify.key")} />
            </dd>
            {result.day ? (
              <>
                <dt className="text-sm text-muted">{t("record.verify.shared")}</dt>
                <dd>{dayText(result.day, locale)}</dd>
              </>
            ) : null}
          </dl>
        ) : null}
      </Card>

      {result && status !== "invalid" ? (
        <div className="mt-4 space-y-4">
          <h2 className="font-bold">{t("record.verify.entries")}</h2>
          {byYear(result.entries).map((group) => (
            <section key={group.year} className="space-y-2">
              <h3 className="font-display text-xl font-extrabold">{group.year}</h3>
              <ul className="space-y-2">
                {group.items.map((v) => (
                  <li
                    key={v.hash}
                    className={`cira-card p-4 ${v.problems.length ? "border-2 border-danger" : ""}`}
                    data-verified-entry={v.problems.length ? "broken" : "holds"}
                  >
                    <p className="text-sm text-muted">
                      {t(`record.kind.${v.entry.kind}`)} · {dayText(v.entry.day, locale)}
                    </p>
                    <p className="font-read text-lg font-semibold" dir="auto" lang={v.entry.title.lang}>
                      {v.entry.title.text}
                    </p>
                    {v.entry.outcomes.length ? (
                      <ul className="list-disc ps-5 text-sm">
                        {v.entry.outcomes.map((o, i) => (
                          <li key={i} dir="auto" lang={o.lang}>
                            {o.text}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {v.entry.evidence?.excerpt ? (
                      <div className="mt-2">
                        <ExcerptView excerpt={v.entry.evidence.excerpt} />
                      </div>
                    ) : null}
                    <p className="mt-2 text-sm font-bold">
                      {v.problems.length
                        ? t("record.verify.entryBroken")
                        : v.witnesses.length
                          ? t("record.verify.entryWitnessed", { count: v.witnesses.length })
                          : t("record.verify.entrySelf")}
                    </p>
                    {v.attachment !== "absent" ? (
                      <p className="text-sm">
                        {t(
                          v.attachment === "matches"
                            ? "record.verify.attachmentMatches"
                            : "record.verify.attachmentMismatch",
                        )}
                      </p>
                    ) : null}
                    {v.entry.refers && v.entry.refers.as !== "withdraws" ? (
                      <p className="text-sm text-muted">
                        {t(v.refersShown ? "record.verify.revisesShown" : "record.verify.revises")}
                      </p>
                    ) : null}
                    {v.witnesses.length ? (
                      <ul className="mt-2 grid gap-2">
                        {v.witnesses.map((w) => (
                          <li key={w.sig}>
                            <KeyBadge publicKey={w.witness} name={w.penName} label={t(`record.role.${w.role}`)}>
                              <p>
                                {t(`record.role.${w.role}`)} · {dayText(w.day, locale)}
                              </p>
                            </KeyBadge>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
