/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useRef } from "react";
import { Icon, type IconName } from "@/components/art/icon";
import { KeyBadge } from "@/components/academy/key-badge";
import { Button } from "@/components/ui/primitives";
import type { CurrentEntry } from "@/engine/record/log";
import type { Excerpt, RecordKind } from "@/engine/record/schema";
import { formatDate } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

export const KIND_ICON: Record<RecordKind, IconName> = {
  learned: "book",
  made: "pencil",
  shared: "share",
  taught: "chat",
  developed: "network",
};

/** A record day ("2026-03-01") as the interface writes dates; noon keeps it on the same day in every time zone. */
export const dayText = (day: string, locale: Parameters<typeof formatDate>[1]) => formatDate(`${day}T12:00:00`, locale);

export function ExcerptView({ excerpt }: { excerpt: Excerpt }) {
  if (excerpt.type === "text")
    return (
      <p className="whitespace-pre-line rounded-xl border border-line p-3" dir="auto" lang={excerpt.lang}>
        {excerpt.text}
      </p>
    );
  if (excerpt.type === "image")
    // A data: URL thumbnail that travelled inside the signed entry; next/image cannot optimise it.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={excerpt.dataUrl} alt={excerpt.alt} className="max-h-40 rounded-xl border border-line" />;
  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <thead>
          <tr>
            {excerpt.columns.map((c, i) => (
              <th key={i} className="border border-line px-2 py-1 text-start" dir="auto">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {excerpt.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i} className="border border-line px-2 py-1" dir="auto">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EntryCard({
  item,
  chosen,
  onChoose,
  onAskWitness,
  onAddWitness,
  onWithdraw,
}: {
  item: CurrentEntry;
  chosen: boolean;
  onChoose: (on: boolean) => void;
  onAskWitness: () => void;
  onAddWitness: (file: File) => void;
  onWithdraw: () => void;
}) {
  const { t, locale } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const { entry, witnesses, withdrawn } = item;
  const evidence = entry.evidence;
  return (
    <li
      className={withdrawn ? "opacity-70" : undefined}
      data-record-entry={entry.source.app}
      data-record-kind={entry.kind}
    >
      <div className="flex items-start gap-3 pb-3 pt-3.5">
        {withdrawn ? (
          <span className="h-7 w-7 shrink-0" />
        ) : (
          <input
            type="checkbox"
            className="mt-1 h-7 w-7 shrink-0 accent-[var(--signal)]"
            checked={chosen}
            onChange={(e) => onChoose(e.target.checked)}
            aria-label={`${t("record.entry.choose")}: ${entry.title.text}`}
            data-record-choose
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
            <Icon name={KIND_ICON[entry.kind]} size={16} />
            <span className="font-bold">{t(`record.kind.${entry.kind}`)}</span>
            <span>·</span>
            <span>{dayText(entry.day, locale)}</span>
          </p>
          <p className="font-read text-lg font-semibold" dir="auto" lang={entry.title.lang}>
            {entry.title.text}
          </p>
          {entry.outcomes[0] ? (
            <p className="text-sm" dir="auto" lang={entry.outcomes[0].lang}>
              {entry.outcomes[0].text}
            </p>
          ) : null}
          <p className="mt-1 flex items-center gap-1 text-sm font-bold" data-witness-count={witnesses.length}>
            <Icon name={witnesses.length ? "shield" : "key"} size={16} />
            {witnesses.length ? t("record.entry.witnessed", { count: witnesses.length }) : t("record.entry.selfSigned")}
          </p>
          {withdrawn ? <p className="text-sm font-bold text-muted">{t("record.entry.withdrawn")}</p> : null}

          <details className="mt-2" data-record-details>
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-signal">
              {t("record.entry.details")}
            </summary>
            <div className="mt-2 space-y-3 text-sm">
              {entry.outcomes.length ? (
                <div>
                  <p className="font-bold">{t("record.entry.outcomes")}</p>
                  <ul className="list-disc ps-5">
                    {entry.outcomes.map((o, i) => (
                      <li key={i} dir="auto" lang={o.lang}>
                        {o.text}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {evidence ? (
                <div className="space-y-2">
                  <p className="font-bold">
                    {t("record.entry.evidence")} · {t(`record.entry.media.${evidence.media}`)}
                  </p>
                  {evidence.excerpt ? <ExcerptView excerpt={evidence.excerpt} /> : null}
                  <p className="text-muted">{t("record.entry.fingerprint")}</p>
                  <p className="break-all font-mono text-xs" dir="ltr" data-evidence-hash>
                    {evidence.sha256}
                  </p>
                  <p className="text-muted">{t("record.entry.onDevice")}</p>
                </div>
              ) : null}
              {item.history.length ? <p className="text-muted">{t("record.entry.revised")}</p> : null}
              <div className="space-y-2">
                <p className="font-bold">{t("record.entry.signatures")}</p>
                <KeyBadge
                  publicKey={entry.learner}
                  label={t("record.entry.ownSignature")}
                  name={t("record.entry.ownSignature")}
                />
                {witnesses.map((w) => (
                  <KeyBadge key={w.sig} publicKey={w.witness} label={t(`record.role.${w.role}`)} name={w.penName}>
                    <p>
                      {t(`record.role.${w.role}`)} · {dayText(w.day, locale)}
                    </p>
                  </KeyBadge>
                ))}
              </div>
              {!withdrawn ? (
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" className="min-h-11" onClick={onAskWitness}>
                    <Icon name="send" size={18} /> {t("record.entry.askWitness")}
                  </Button>
                  <Button variant="ghost" className="min-h-11" onClick={() => fileInput.current?.click()}>
                    <Icon name="upload" size={18} /> {t("record.entry.addWitness")}
                  </Button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".json,application/json"
                    className="sr-only"
                    aria-label={t("record.entry.addWitness")}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onAddWitness(file);
                      e.target.value = "";
                    }}
                  />
                  <Button variant="ghost" className="min-h-11" onClick={onWithdraw}>
                    <Icon name="trash" size={18} /> {t("record.entry.withdraw")}
                  </Button>
                </div>
              ) : null}
              {!withdrawn ? <p className="text-muted">{t("record.entry.askWitnessHint")}</p> : null}
            </div>
          </details>
        </div>
      </div>
    </li>
  );
}
