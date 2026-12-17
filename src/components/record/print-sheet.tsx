/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import { project } from "@config/project";
import { Icon } from "@/components/art/icon";
import { Button } from "@/components/ui/primitives";
import { dayText } from "@/components/record/entry-card";
import { keyFingerprint, shortFingerprint } from "@/engine/academy/signing";
import { byYear } from "@/engine/record/log";
import type { SharedRecord } from "@/engine/record/schema";
import { yearSpan } from "@/engine/record/selection";
import { useI18n } from "@/i18n/provider";

export interface PrintData {
  shared: SharedRecord;
  /** Witness count per entry hash (distinct keys, never the person's own). */
  witnessCount: Record<string, number>;
  hashes: string[];
  code: { kind: "link" | "fingerprint"; text: string };
  qrDataUrl: string;
  fingerprint: string;
}

/**
 * A selection printed like a CV of works: who keeps it (name or pen-name, or none), the years,
 * every work with its plain outcomes and how many witnesses co-signed it, and a code to check it.
 * Black on white, no colour carries meaning, and the page box suits A4 and Letter alike
 * (app/globals.css, "Living record print").
 */
export function PrintSheet({ data, onClose }: { data: PrintData; onClose: () => void }) {
  const { t, locale } = useI18n();
  const { shared } = data;
  const [keyPrint, setKeyPrint] = useState("");
  useEffect(() => {
    let active = true;
    void keyFingerprint(shared.index.learner).then((f) => active && setKeyPrint(shortFingerprint(f)));
    document.documentElement.dataset.print = "record";
    return () => {
      active = false;
      delete document.documentElement.dataset.print;
    };
  }, [shared.index.learner]);
  const span = yearSpan(shared.entries);
  const items = shared.entries.map((entry, i) => ({ entry, hash: data.hashes[i] }));

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap gap-2">
        <Button onClick={() => window.print()}>
          <Icon name="download" size={18} /> {t("record.print.print")}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          <Icon name="close" size={18} /> {t("record.print.close")}
        </Button>
      </div>
      <article className="record-sheet mx-auto max-w-[180mm] bg-white p-6 text-black" data-record-print>
        <header className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
          <div className="min-w-0">
            <p className="text-sm">{project.name}</p>
            <h2 className="text-2xl font-extrabold">{t("record.print.title")}</h2>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
              <dt className="font-bold">{t("record.print.keptBy")}</dt>
              <dd dir="auto">{shared.index.holder ?? t("record.print.noName")}</dd>
              {span ? (
                <>
                  <dt className="font-bold">{t("record.print.years")}</dt>
                  <dd>{span.from === span.to ? span.from : `${span.from}–${span.to}`}</dd>
                </>
              ) : null}
              <dt className="font-bold">{t("record.print.key")}</dt>
              <dd className="font-mono" dir="ltr">
                {keyPrint}
              </dd>
            </dl>
          </div>
          <figure className="w-[45mm] shrink-0 text-center text-[10px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.qrDataUrl}
              alt={t(data.code.kind === "link" ? "record.print.scan" : "record.print.fingerprint")}
              className="w-[45mm]"
            />
            <figcaption>{t(data.code.kind === "link" ? "record.print.scan" : "record.print.fingerprint")}</figcaption>
          </figure>
        </header>

        {byYear(items).map((group) => (
          <section key={group.year} className="mt-4 break-inside-avoid-page">
            <h3 className="border-b border-black text-lg font-bold">{group.year}</h3>
            <ul className="mt-2 space-y-3">
              {group.items.map(({ entry, hash }) => (
                <li key={hash} className="break-inside-avoid">
                  <p className="font-bold" dir="auto" lang={entry.title.lang}>
                    {entry.title.text}
                  </p>
                  <p className="text-xs">
                    {t(`record.kind.${entry.kind}`)} · {dayText(entry.day, locale)} ·{" "}
                    {data.witnessCount[hash]
                      ? t("record.print.witnessed", { count: data.witnessCount[hash] })
                      : t("record.print.selfSigned")}
                  </p>
                  {entry.outcomes.length ? (
                    <ul className="list-disc ps-5 text-sm">
                      {entry.outcomes.map((o, i) => (
                        <li key={i} dir="auto" lang={o.lang}>
                          {o.text}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <footer className="mt-6 space-y-1 border-t border-black pt-3 text-xs">
          {data.code.kind === "fingerprint" ? (
            <>
              <p className="font-bold">{t("record.print.fingerprint")}</p>
              <p className="break-all font-mono" dir="ltr">
                {data.fingerprint}
              </p>
              <p>{t("record.print.fileOnly")}</p>
            </>
          ) : null}
          <p>{t("academy.verify.honest")}</p>
          <p>{t("record.print.notCredential")}</p>
        </footer>
      </article>
    </div>
  );
}
