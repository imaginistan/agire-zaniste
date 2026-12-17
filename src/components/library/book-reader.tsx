/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon, type IconName } from "@/components/art/icon";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Book, BookPanel } from "@/content/schema/book.schema";
import type { Language } from "@/content/schema/lesson.schema";
import { Button, Picture } from "@/components/ui/primitives";
import { WordCard } from "@/components/library/word-card";
import { WordText, type SelectedWord } from "@/components/library/word-text";
import { NarrationRecorder } from "@/components/audio/narration-recorder";
import { useSettings } from "@/hooks/use-settings";
import { getNarration, narrationKey, type Narration } from "@/lib/storage/narration-store";
import { keyMove, swipeMove, turn, type PageMove } from "@/engine/reader";
import { useOnline } from "@/hooks/use-online";
import { useT } from "@/i18n/provider";
import { isCacheSupported, isPageSaved, saveBookOffline } from "@/lib/storage/offline-store";
import type { ItemProvenance } from "@/content/schema/provenance.schema";
import { AttributionPanel } from "@/components/attribution/attribution";

type Selected = SelectedWord;

function Scene({ scene, big }: { scene: string[]; big: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2" aria-hidden="true">
      {scene.map((emoji, i) => (
        <Picture key={i} emoji={emoji} className={big ? "text-7xl" : scene.length > 2 ? "text-4xl" : "text-5xl"} />
      ))}
    </div>
  );
}

function Panel({ panel, kind, language, onWord }: { panel: BookPanel; kind: Book["kind"]; language: Language; onWord: (s: Selected) => void }) {
  const text = <WordText text={panel.text} language={language} onWord={onWord} />;
  if (kind === "tale") {
    return (
      <figure className="flex flex-col items-center gap-6 py-4">
        <Scene scene={panel.scene} big />
        <figcaption className="text-center text-2xl leading-relaxed sm:text-3xl" lang={language.bcp47} dir={language.dir}>
          {text}
        </figcaption>
      </figure>
    );
  }
  return (
    <figure className="cira-card flex flex-col gap-3 rounded-card p-3">
      <Scene scene={panel.scene} big={false} />
      {panel.speaker ? (
        <figcaption className="relative rounded-2xl bg-panel border border-line px-3 py-2 text-lg text-foreground" lang={language.bcp47} dir={language.dir}>
          <span className="block text-xs font-extrabold uppercase opacity-70">{panel.speaker}</span>
          {text}
        </figcaption>
      ) : (
        <figcaption className="console rounded-lg px-3 py-2 text-lg italic" lang={language.bcp47} dir={language.dir}>
          {text}
        </figcaption>
      )}
    </figure>
  );
}

/**
 * The living library's reader: one page at a time, turned by buttons, swipes or arrow keys in
 * the reading direction of the book (right-to-left books turn the other way). Every word opens
 * the offline dictionary. Everything the reader needs is in the page, so a saved book reads offline.
 * A book with work from elsewhere ends with "Where this comes from" (its credits, also on paper).
 */
export function BookReader({ book, language, backHref, pageUrl, credits }: { book: Book; language: Language; backHref: string; pageUrl: string; credits?: ItemProvenance }) {
  const t = useT();
  const online = useOnline();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { settings } = useSettings();
  const [localVoice, setLocalVoice] = useState<Narration | undefined>(undefined);
  const voice = useRef<HTMLAudioElement | null>(null);
  const total = book.pages.length;
  const dir = language.dir;
  const last = page === total - 1;

  useEffect(() => {
    isPageSaved(pageUrl).then(setSaved).catch(() => undefined);
  }, [pageUrl]);

  const go = useCallback((move: PageMove) => {
    setSelected(null);
    voice.current?.pause();
    setPage((p) => turn(p, total, move));
  }, [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("[role=dialog]")) return;
      const move = keyMove(e.key, dir);
      if (move) {
        e.preventDefault();
        go(move);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dir, go]);

  async function save() {
    setSaving(true);
    setSaveError(false);
    try {
      await saveBookOffline(pageUrl);
      setSaved(true);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  const close = useCallback(() => setSelected(null), []);
  const pageKey = narrationKey.bookPage(book.language, book.id, page);

  // A recording made on this device (by the teacher) is heard by every child who reads here.
  useEffect(() => {
    let alive = true;
    getNarration(pageKey)
      .then((n) => {
        if (alive) setLocalVoice(n);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pageKey]);

  function listenToPage() {
    voice.current?.pause();
    const published = book.pages[page].audioUrl;
    const url = localVoice ? URL.createObjectURL(localVoice.blob) : published;
    if (!url) return;
    const a = new Audio(url);
    if (localVoice) a.onended = () => URL.revokeObjectURL(url);
    voice.current = a;
    void a.play().catch(() => undefined);
  }
  const current = book.pages[page];
  const forward: IconName = dir === "rtl" ? "arrowLeft" : "arrowRight";
  const back: IconName = dir === "rtl" ? "arrowRight" : "arrowLeft";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={backHref} className="cira-tile rounded-xl px-3 py-2 font-bold" aria-label={t("library.title")}>
          <Icon name="arrowLeft" size={22} className="rtl:-scale-x-100" />
        </Link>
        <h1 className="min-w-0 flex-1 text-2xl font-extrabold sm:text-3xl" lang={language.bcp47} dir={dir}>
          {book.title}
        </h1>
        {isCacheSupported() ? (
          saved ? (
            <span className="text-sm text-success-ink"><Icon name="check" size={18} className="me-2 inline-block align-middle" />{t("lessons.downloaded")}</span>
          ) : (
            <Button variant="ghost" disabled={!online || saving} onClick={() => void save()}>
              {saving ? t("lessons.downloading") : <><Icon name="download" size={18} className="me-2 inline-block align-middle" />{t("lessons.download")}</>}
            </Button>
          )
        ) : null}
      </div>
      {saveError ? <p className="text-danger-ink">{t("lessons.downloadFailed")}</p> : null}

      <div className="progress-track h-2" role="progressbar" aria-label={t("library.page", { current: page + 1, total })} aria-valuemin={1} aria-valuemax={total} aria-valuenow={page + 1}>
        <div className="progress-fill h-full" style={{ width: `${((page + 1) / total) * 100}%`, marginInlineStart: dir === "rtl" ? "auto" : undefined }} />
      </div>

      <section
        aria-roledescription="page"
        aria-label={t("library.page", { current: page + 1, total })}
        dir={dir}
        className="cira-card min-h-[22rem] touch-pan-y rounded-card p-4 sm:p-6"
        onTouchStart={(e) => {
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const move = swipeMove(e.changedTouches[0].clientX - start.x, e.changedTouches[0].clientY - start.y, dir);
          if (move) go(move);
        }}
      >
        <div className={book.kind === "comic" ? "grid gap-3 sm:grid-cols-2" : ""}>
          {current.panels.map((panel, i) => (
            <Panel key={`${page}-${i}`} panel={panel} kind={book.kind} language={language} onWord={setSelected} />
          ))}
        </div>
        {last ? <p className="mt-6 text-center text-3xl font-extrabold text-success-ink">{t("library.end")}</p> : null}
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {localVoice || current.audioUrl ? (
          <Button variant="secondary" onClick={listenToPage}>
            <Icon name="sound" size={20} /> {t("narration.pageListen")}
          </Button>
        ) : null}
        <p className="text-center text-sm text-muted">{t("library.tapHint")}</p>
      </div>
      {settings?.teacherMode ? (
        <section className="console space-y-2 rounded-xl p-3" aria-label={t("narration.bookTitle")}>
          <p className="font-sans text-sm font-bold text-foreground"><Icon name="mic" size={16} className="inline align-text-bottom" /> {t("narration.bookTitle")}</p>
          <NarrationRecorder key={pageKey} storeKey={pageKey} maxMs={120_000} onChange={setLocalVoice} compact />
        </section>
      ) : null}

      <nav dir={dir} className="flex items-center justify-between gap-3" aria-label={t("library.page", { current: page + 1, total })}>
        <Button variant="ghost" disabled={page === 0} onClick={() => go("previous")} aria-label={t("library.previous")}>
          <Icon name={back} size={22} />
        </Button>
        <span className="font-mono text-sm text-muted" dir="ltr">
          {page + 1} / {total}
        </span>
        {last ? (
          <Button variant="secondary" onClick={() => setPage(0)}>
            {t("library.again")}
          </Button>
        ) : (
          <Button onClick={() => go("next")} aria-label={t("library.next")}>
            <Icon name={forward} size={22} />
          </Button>
        )}
      </nav>

      <AttributionPanel record={credits} own={{ licence: book.license, name: book.contributor.name }} />

      {selected ? <WordCard word={selected.word} concept={selected.concept} language={language} onClose={close} /> : null}
    </div>
  );
}
