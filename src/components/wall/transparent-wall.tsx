/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { outsidePurpose, sentPurpose, summarise, type WallLine, type WallSummary } from "@/engine/wall";
import { wallPurposeTranslated } from "@/i18n/advertised";
import { useLocale, useT } from "@/i18n/provider";
import { pruneWall, readWall } from "@/lib/storage/wall-store";

/**
 * The transparent wall, as a family sees it in Settings: where this app connected today and
 * in the last seven days. All of it is counted and kept on the device by the service worker.
 */
function Lines({ lines, label }: { lines: WallLine[]; label: (line: WallLine) => string }) {
  return (
    <ul className="mt-1 grid gap-1">
      {lines.map((line) => (
        <li key={line.name} className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 break-all" dir="ltr">
            {label(line)}
          </span>
          <span className="shrink-0 text-muted">× {line.count}</span>
        </li>
      ))}
    </ul>
  );
}

function Period({ title, summary }: { title: string; summary: WallSummary }) {
  const t = useT();
  const locale = useLocale();
  return (
    <section className="mt-4 border-t border-border pt-3" data-wall-outside={summary.outsideTotal} data-wall-blocked={summary.blockedTotal}>
      <h3 className="text-sm font-bold uppercase tracking-widest text-muted">{title}</h3>
      <p className={`mt-1 text-lg font-bold ${summary.stayedHome ? "text-success-ink" : "text-danger-ink"}`}>
        {summary.stayedHome ? t("wall.home") : t("wall.outside", { count: summary.outsideTotal })}
      </p>
      {summary.outside.length > 0 ? <Lines
          lines={summary.outside}
          label={(line) => {
            const purpose = outsidePurpose(line.name);
            // The purpose is written only where its words are translated: no English on a Kurdish wall.
            return purpose && wallPurposeTranslated(locale) ? `${line.name} — ${t(purpose)}` : line.name;
          }}
        /> : null}

      <p className="mt-3 text-sm">{t("wall.read", { count: summary.read })}</p>

      <p className="mt-3 text-sm font-bold">{summary.sentTotal === 0 ? t("wall.sentNone") : t("wall.sentSome", { count: summary.sentTotal })}</p>
      {summary.sent.length > 0 ? (
        <Lines
          lines={summary.sent}
          label={(line) => {
            const purpose = sentPurpose(line.name);
            return purpose ? t(purpose) : line.name;
          }}
        />
      ) : null}

      {summary.blocked.length > 0 ? (
        <>
          <p className="mt-3 text-sm font-bold">{t("wall.blocked", { count: summary.blockedTotal })}</p>
          <Lines lines={summary.blocked} label={(line) => line.name} />
        </>
      ) : null}
    </section>
  );
}

export function TransparentWall() {
  const t = useT();
  const [wall, setWall] = useState<{ today: WallSummary; recent: WallSummary; watched: boolean } | null>(null);

  const load = useCallback(async () => {
    const { today, recent } = await readWall();
    const watched = "serviceWorker" in navigator && !!navigator.serviceWorker.controller;
    setWall({ today: summarise(today), recent: summarise(recent), watched });
  }, []);

  useEffect(() => {
    void pruneWall().then(load);
  }, [load]);

  return (
    <Card>
      <h2 className="font-bold">{t("wall.title")}</h2>
      <p className="mt-1 text-sm text-muted">{t("wall.intro")}</p>
      {wall && !wall.watched ? <p className="mt-2 text-sm text-danger-ink">{t("wall.notWatching")}</p> : null}
      {wall ? (
        <>
          <Period title={t("wall.today")} summary={wall.today} />
          <Period title={t("wall.week")} summary={wall.recent} />
        </>
      ) : null}
      <p className="mt-4 text-sm text-muted">{t("wall.limits")}</p>
      <Button variant="ghost" className="mt-3 min-h-12" onClick={() => void load()}>
        {t("wall.refresh")}
      </Button>
    </Card>
  );
}
