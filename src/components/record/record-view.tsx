/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Icon } from "@/components/art/icon";
import { handOver, readFileBytes } from "@/components/academy/files";
import { posterWordsFor } from "@/components/poster/poster-words";
import { RowChev } from "@/components/kok/row-chev";
import { EntryCard, KIND_ICON } from "@/components/record/entry-card";
import { PrintSheet, type PrintData } from "@/components/record/print-sheet";
import { WitnessPanel } from "@/components/record/witness-panel";
import { Button, Card, Spinner } from "@/components/ui/primitives";
import { getLanguage } from "@/content/registry";
import type { AcademyProgramme } from "@/content/schema/academy.schema";
import type { Curriculum } from "@/content/schema/lesson.schema";
import type { LessonInfo } from "@/engine/record/adapters";
import { byYear, type CurrentEntry } from "@/engine/record/log";
import { RECORD_KINDS, type RecordKind } from "@/engine/record/schema";
import { encodeForLink, printCode, recordVerificationUrl, sharedFile } from "@/engine/record/selection";
import { LOCALE_META } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { exportBackup, importBackup } from "@/lib/storage/backup";
import {
  RECORD_EVENT,
  collect,
  current,
  getLog,
  importWitness,
  shareSelection,
  withdraw,
  witnessRequestFile,
} from "@/lib/storage/record-store";

export interface RecordPageData {
  lessons: LessonInfo[];
  curricula: Curriculum[];
  programmes: AcademyProgramme[];
  bookTitles: Record<string, string>;
}

type Notice = { tone: "ok" | "bad"; text: string };
type LinkState = { url: string } | { tooLarge: true } | null;

/**
 * "My record": the living record of this device, newest year first, filterable by the five kinds.
 * Everything is visible to the person; nothing is chosen for sharing until they tick it. Sharing
 * makes a signed link, a signed file or a print view of exactly the ticked entries.
 */
export function RecordView({ data }: { data: RecordPageData }) {
  const { t, locale } = useI18n();
  const [entries, setEntries] = useState<CurrentEntry[] | null>(null);
  const [collecting, setCollecting] = useState(true);
  const [keyMissing, setKeyMissing] = useState(false);
  const [filter, setFilter] = useState<RecordKind | "all">("all");
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());
  const [holder, setHolder] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [link, setLink] = useState<LinkState>(null);
  const [print, setPrint] = useState<PrintData | null>(null);
  const [busy, setBusy] = useState(false);
  const backupInput = useRef<HTMLInputElement>(null);

  const reload = useCallback(() => {
    void current()
      .then(setEntries)
      .catch(() => setEntries([]));
  }, []);

  useEffect(() => {
    let active = true;
    const words = new Map<string, Map<string, { text: string }>>();
    const wordText = (language: string, id: string) => {
      if (!words.has(language)) words.set(language, posterWordsFor(language));
      return words.get(language)!.get(id)?.text;
    };
    void collect({
      uiLang: LOCALE_META[locale].htmlLang,
      t,
      locale,
      lessons: data.lessons,
      curricula: data.curricula,
      programmes: data.programmes,
      bookTitles: data.bookTitles,
      langOf: (code) => getLanguage(code)?.bcp47,
      languageName: (code) => getLanguage(code)?.name ?? code,
      wordText,
    })
      .then((result) => active && setKeyMissing(result.state === "key-missing"))
      .catch(() => undefined)
      .finally(() => {
        if (!active) return;
        setCollecting(false);
        reload();
      });
    window.addEventListener(RECORD_EVENT, reload);
    return () => {
      active = false;
      window.removeEventListener(RECORD_EVENT, reload);
    };
  }, [data, locale, t, reload]);

  const shown = useMemo(
    () => (entries ?? []).filter((e) => filter === "all" || e.entry.kind === filter),
    [entries, filter],
  );
  const chosenList = useMemo(
    () => (entries ?? []).filter((e) => chosen.has(e.hash) && !e.withdrawn),
    [entries, chosen],
  );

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

  const choose = (hash: string, on: boolean) => {
    setLink(null);
    setChosen((old) => {
      const next = new Set(old);
      if (on) next.add(hash);
      else next.delete(hash);
      return next;
    });
  };

  const hashes = () => chosenList.map((c) => c.hash);

  const makeLink = () =>
    run(async () => {
      const encoded = await encodeForLink(await shareSelection(hashes(), holder));
      setLink(encoded ? { url: recordVerificationUrl(window.location.origin, encoded) } : { tooLarge: true });
    });

  const saveFile = () =>
    run(async () => {
      const { text } = await sharedFile(await shareSelection(hashes(), holder));
      await handOver(text, "living-record.json", "application/json");
      setNotice({ tone: "ok", text: t("record.share.saved") });
    });

  const openPrint = () =>
    run(async () => {
      const shared = await shareSelection(hashes(), holder);
      const encoded = await encodeForLink(shared);
      const { fingerprint } = await sharedFile(shared);
      const code = printCode(encoded ? recordVerificationUrl(window.location.origin, encoded) : null, fingerprint);
      const qrDataUrl = await QRCode.toDataURL(code.text, {
        errorCorrectionLevel: "L",
        margin: 1,
        width: 320,
        color: { dark: "#000000", light: "#ffffff" },
      });
      const byHash = new Map(chosenList.map((c) => [c.hash, c]));
      const sortedHashes = shared.index.items.map((i) => i.entry);
      setPrint({
        shared,
        hashes: sortedHashes,
        witnessCount: Object.fromEntries(sortedHashes.map((h) => [h, byHash.get(h)?.witnesses.length ?? 0])),
        code,
        qrDataUrl,
        fingerprint,
      });
    });

  const askWitness = (item: CurrentEntry) =>
    run(async () => {
      await handOver(
        await witnessRequestFile(item.entry),
        `witness-request-${item.hash.slice(0, 8)}.json`,
        "application/json",
      );
    });

  const addWitness = (file: File) =>
    run(async () => {
      const result = await importWitness(await file.text());
      setNotice({
        tone: result === "added" || result === "same" ? "ok" : "bad",
        text: t(`record.witnessResult.${result}`),
      });
    });

  const withdrawEntry = (item: CurrentEntry) =>
    run(async () => {
      if (!window.confirm(t("record.entry.withdrawConfirm"))) return;
      const result = await withdraw(item.hash);
      if (result === "key-missing") setNotice({ tone: "bad", text: t("record.keyMissing") });
      choose(item.hash, false);
    });

  const saveBackup = () =>
    run(async () => {
      const zip = await exportBackup({ [locale]: t("record.title") });
      await handOver(zip, "my-record-backup.zip", "application/zip");
      setNotice({ tone: "ok", text: t("record.backup.saved") });
    });

  const restoreBackup = (file: File) =>
    run(async () => {
      const result = await importBackup(await readFileBytes(file));
      if (result.kind === "invalid")
        setNotice({
          tone: "bad",
          text: t(result.reason === "not-record" ? "academy.package.not-record" : `academy.package.${result.reason}`),
        });
      else if (result.academy === "conflict" || result.living === "conflict")
        setNotice({ tone: "bad", text: t("record.backup.conflict") });
      else setNotice({ tone: "ok", text: t("record.backup.restored") });
      reload();
    });

  if (print) return <PrintSheet data={print} onClose={() => setPrint(null)} />;

  const empty = entries !== null && entries.length === 0;

  return (
    <div
      className="kok-panels space-y-5"
      data-record-view
      data-record-state={collecting || entries === null ? "loading" : empty ? "empty" : "filled"}
    >
      <p className="flex items-start gap-2 text-sm">
        <Icon name="lock" size={20} className="shrink-0" /> {t("record.intro")}
      </p>
      <Link href={`/${locale}/diploma`} className="rowlink kok-panel-link" data-record-certificate="">
        <span>
          {t("record.certificate")}
          <small>{t("record.certificateHint")}</small>
        </span>
        <RowChev />
      </Link>

      {collecting || entries === null ? <Spinner label={t("record.collecting")} /> : null}
      {keyMissing ? (
        <p role="alert" className="font-bold text-danger-ink">
          {t("record.keyMissing")}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className={`font-bold ${notice.tone === "ok" ? "text-leaf" : "text-danger-ink"}`}>
          {notice.text}
        </p>
      ) : null}

      {empty && !collecting ? (
        <div data-record-empty className="kok bg-transparent">
          <div className="empty">
            <h2>{t("record.empty.title")}</h2>
            <p>{t("record.empty.body")}</p>
          </div>
        </div>
      ) : null}

      {entries && entries.length > 0 ? (
        <>
          <div role="group" aria-label={t("record.filter.label")} className="flex flex-wrap gap-2">
            {(["all", ...RECORD_KINDS] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
                className={`inline-flex min-h-11 items-center gap-1 rounded-full border-2 px-4 font-bold ${filter === k ? "border-ember text-ember" : "border-line bg-panel"}`}
                data-record-filter={k}
              >
                {k === "all" ? null : <Icon name={KIND_ICON[k]} size={16} />}
                {t(k === "all" ? "record.filter.all" : `record.kind.${k}`)}
              </button>
            ))}
          </div>

          {shown.length === 0 ? <p className="text-muted">{t("record.filter.none")}</p> : null}
          {byYear(shown).map((group) => (
            <section key={group.year} aria-labelledby={`year-${group.year}`} className="space-y-1">
              <h2 id={`year-${group.year}`} className="kok-sec-h">
                {group.year}
              </h2>
              <ul className="kok-rows">
                {group.items.map((item) => (
                  <EntryCard
                    key={item.hash}
                    item={item}
                    chosen={chosen.has(item.hash)}
                    onChoose={(on) => choose(item.hash, on)}
                    onAskWitness={() => void askWitness(item)}
                    onAddWitness={(file) => void addWitness(file)}
                    onWithdraw={() => void withdrawEntry(item)}
                  />
                ))}
              </ul>
            </section>
          ))}

          <section data-record-share aria-label={t("record.share.link")}>
            <Card className="space-y-3">
              <p className="font-bold" data-chosen-count={chosenList.length}>
                {chosenList.length ? t("record.select.count", { count: chosenList.length }) : t("record.select.none")}
              </p>
              <label className="grid gap-1 text-sm">
                <span className="font-bold">{t("record.select.holder")}</span>
                <input
                  value={holder}
                  onChange={(e) => setHolder(e.target.value)}
                  maxLength={120}
                  dir="auto"
                  className="cira-input min-h-11 px-3"
                />
                <span className="text-muted">{t("record.select.holderHint")}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-11" disabled={busy || chosenList.length === 0} onClick={() => void makeLink()}>
                  <Icon name="shield" size={18} /> {t("record.share.link")}
                </Button>
                <Button
                  variant="secondary"
                  className="min-h-11"
                  disabled={busy || chosenList.length === 0}
                  onClick={() => void saveFile()}
                >
                  <Icon name="download" size={18} /> {t("record.share.file")}
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-11"
                  disabled={busy || chosenList.length === 0}
                  onClick={() => void openPrint()}
                >
                  <Icon name="bookmark" size={18} /> {t("record.share.print")}
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-11"
                  disabled={chosenList.length === 0}
                  onClick={() => (setChosen(new Set()), setLink(null))}
                >
                  <Icon name="close" size={18} /> {t("record.select.clear")}
                </Button>
              </div>
              {link && "tooLarge" in link ? (
                <p role="status" className="font-bold" data-link-too-large>
                  {t("record.share.tooLarge")}
                </p>
              ) : null}
              {link && "url" in link ? (
                <div className="space-y-2" data-record-link>
                  <p className="text-sm">{t("record.share.linkReady")}</p>
                  <input
                    readOnly
                    value={link.url}
                    className="cira-input ltr-only min-h-11 w-full px-3 font-mono text-xs"
                    aria-label={t("record.share.link")}
                    onFocus={(e) => e.target.select()}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="ghost"
                      className="min-h-11"
                      onClick={() =>
                        void navigator.clipboard
                          ?.writeText(link.url)
                          .then(() => setNotice({ tone: "ok", text: t("record.share.copied") }))
                          .catch(() => undefined)
                      }
                    >
                      {t("record.share.copy")}
                    </Button>
                    <a href={link.url} className="kok-action">
                      <Icon name="shield" size={18} /> {t("record.share.open")}
                    </a>
                  </div>
                </div>
              ) : null}
            </Card>
          </section>
        </>
      ) : null}

      <WitnessPanel />

      <Card className="space-y-3">
        <h2 className="font-bold">{t("record.backup.title")}</h2>
        <p className="text-sm text-muted">{t("record.backup.hint")}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="min-h-11"
            disabled={busy || keyMissing}
            onClick={() =>
              void getLog().then((log) =>
                log.entries.length ? saveBackup() : setNotice({ tone: "bad", text: t("record.empty.title") }),
              )
            }
          >
            <Icon name="download" size={18} /> {t("record.backup.export")}
          </Button>
          <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => backupInput.current?.click()}>
            <Icon name="upload" size={18} /> {t("record.backup.import")}
          </Button>
          <input
            ref={backupInput}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            aria-label={t("record.backup.import")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void restoreBackup(file);
              e.target.value = "";
            }}
          />
          <Link
            href={`/${locale}/academy/record`}
            className="kok-action"
          >
            <Icon name="key" size={18} /> {t("record.backup.keyPage")}
          </Link>
        </div>
      </Card>
    </div>
  );
}
