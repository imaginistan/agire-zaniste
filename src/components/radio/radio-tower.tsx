/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { NarrationRecorder } from "@/components/audio/narration-recorder";
import { Icon } from "@/components/art/icon";
import { Button, Card } from "@/components/ui/primitives";
import { addToBox, boxKey, buildProgramme, nextTrack, previousTrack, removeFromBox, renameInBox, type BoxEntry, type Track } from "@/engine/radio";
import { useT } from "@/i18n/provider";
import { deleteNarration, getNarration } from "@/lib/storage/narration-store";
import { newEntryId, readBox, recordedKeys, writeBox } from "@/lib/storage/radio-store";

/**
 * The radio tower: plays the voices recorded on this device one after another, so a child can
 * listen with the screen dark. The elders' box is where a grandmother, a grandfather or any
 * grown-up keeps a tale, a word or a lullaby; it never leaves the device unless that person
 * downloads the file themselves.
 */
export function RadioTower({ bookTitles }: { bookTitles: Record<string, string> }) {
  const t = useT();
  const audio = useRef<HTMLAudioElement | null>(null);
  const objectUrl = useRef<string | null>(null);
  const [box, setBox] = useState<BoxEntry[] | null>(null);
  const [programme, setProgramme] = useState<Track[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const titleOf = useCallback(
    (track: Track, index: number) =>
      track.kind === "book" ? t("radio.bookPage", { title: bookTitles[`${track.language}/${track.title}`] ?? track.title, page: track.page ?? 1 }) : track.title || t("radio.untitled", { count: index + 1 }),
    [bookTitles, t],
  );

  const refresh = useCallback(async (nextBox?: BoxEntry[]) => {
    const entries = nextBox ?? (await readBox());
    setBox(entries);
    setProgramme(buildProgramme(entries, await recordedKeys()));
  }, []);

  useEffect(() => {
    void readBox().then((entries) => refresh(entries));
    const element = audio.current;
    return () => {
      element?.pause();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
  }, [refresh]);

  const stop = useCallback(() => {
    audio.current?.pause();
    setPlaying(false);
    setCurrent(null);
  }, []);

  const playAt = useCallback(
    async (start: number): Promise<void> => {
      const element = audio.current;
      if (!element) return;
      // Skip entries whose recording was deleted since the programme was built.
      let index: number | null = start;
      let narration = index < programme.length ? await getNarration(programme[index].key) : undefined;
      while (index !== null && !narration) {
        index = nextTrack(index, programme.length);
        narration = index === null ? undefined : await getNarration(programme[index].key);
      }
      if (index === null || !narration) return stop();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(narration.blob);
      element.src = objectUrl.current;
      setCurrent(index);
      if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: titleOf(programme[index], index), artist: t("radio.title") });
      try {
        await element.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    },
    [programme, stop, t, titleOf],
  );

  const next = useCallback(() => {
    if (current === null) return;
    const after = nextTrack(current, programme.length);
    if (after === null) stop();
    else void playAt(after);
  }, [current, playAt, programme.length, stop]);

  const previous = useCallback(() => {
    if (current !== null) void playAt(previousTrack(current));
  }, [current, playAt]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.setActionHandler("nexttrack", next);
    navigator.mediaSession.setActionHandler("previoustrack", previous);
    return () => {
      navigator.mediaSession.setActionHandler("nexttrack", null);
      navigator.mediaSession.setActionHandler("previoustrack", null);
    };
  }, [next, previous]);

  const toggle = () => {
    const element = audio.current;
    if (!element) return;
    if (current === null) void playAt(0);
    else if (playing) {
      element.pause();
      setPlaying(false);
    } else void element.play().then(() => setPlaying(true), () => setPlaying(false));
  };

  const save = async (nextBox: BoxEntry[]) => {
    await writeBox(nextBox);
    await refresh(nextBox);
  };

  if (!box) return <p className="text-muted" aria-busy="true">{t("radio.title")}</p>;

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-extrabold font-display">{t("radio.title")}</h1>
      <p className="mt-1 text-muted">{t("radio.intro")}</p>
      <audio ref={audio} onEnded={next} className="hidden" />

      <div className="my-5 flex flex-col items-center gap-3" data-radio={playing ? "playing" : current === null ? "off" : "paused"}>
        <Icon name="sound" className={`h-28 w-28 ${playing ? "animate-breathe" : "opacity-60"}`} />
        <p className="min-h-7 text-center font-bold" aria-live="polite" dir="auto">
          {current !== null && programme[current] ? t("radio.nowPlaying", { title: titleOf(programme[current], current) }) : ""}
        </p>
        {programme.length === 0 ? (
          <p className="text-center text-muted">{t("radio.empty")}</p>
        ) : (
          <div className="flex w-full gap-2">
            <Button variant="ghost" className="min-h-16" disabled={current === null} onClick={previous} aria-label={t("radio.previous")}>
              <Icon name="skipBack" size={24} />
            </Button>
            <Button className="min-h-16 flex-1 text-lg" onClick={toggle}>
              {playing ? t("radio.pause") : t("radio.play")}
            </Button>
            <Button variant="ghost" className="min-h-16" disabled={current === null} onClick={next} aria-label={t("radio.next")}>
              <Icon name="skipForward" size={24} />
            </Button>
          </div>
        )}
      </div>

      {programme.length > 0 ? (
        <>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-muted">{t("radio.programme")}</h2>
          <ol className="kok-rows" data-radio-programme>
            {programme.map((track, index) => (
              <li key={track.key}>
                <button type="button" onClick={() => void playAt(index)} aria-current={index === current ? "true" : undefined} className="kok-row kok-row-radio w-full text-start">
                  <span aria-hidden="true" className="kok-row-meta">
                    {index + 1}
                  </span>
                  <span className="kok-row-h min-w-0 truncate" dir="auto">
                    {titleOf(track, index)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : null}

      <h2 className="mb-2 mt-8 text-sm font-bold uppercase tracking-widest text-muted">{t("radio.box")}</h2>
      <p className="mb-3 text-sm text-muted">{t("radio.boxHint")}</p>
      <ul className="grid gap-3">
        {box.map((entry, index) => (
          <li key={entry.id}>
            <Card>
              <label className="block">
                <span className="text-sm font-semibold">{t("radio.name")}</span>
                <input
                  type="text"
                  dir="auto"
                  maxLength={80}
                  defaultValue={entry.title}
                  placeholder={t("radio.untitled", { count: index + 1 })}
                  onBlur={(e) => (e.target.value !== entry.title ? void save(renameInBox(box, entry.id, e.target.value)) : undefined)}
                  className="mt-1 min-h-12 w-full rounded-xl border border-border bg-surface px-3"
                />
              </label>
              <div className="mt-3">
                <NarrationRecorder storeKey={boxKey(entry.id)} maxMs={180_000} onChange={() => void refresh()} />
              </div>
              <Button
                variant="ghost"
                className="mt-2 min-h-12"
                onClick={() => {
                  stop();
                  void deleteNarration(boxKey(entry.id)).then(() => save(removeFromBox(box, entry.id)));
                }}
              >
                {t("radio.remove")}
              </Button>
            </Card>
          </li>
        ))}
      </ul>
      <Button variant="secondary" className="mt-3 min-h-14 w-full" onClick={() => void save(addToBox(box, newEntryId(), ""))}>
        {t("radio.add")}
      </Button>
    </div>
  );
}
