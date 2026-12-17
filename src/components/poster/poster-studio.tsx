/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { LightArt } from "@/components/art/light-art";
import { LightSignature } from "@/components/art/light-signature";
import { PosterArt } from "@/components/poster/poster-art";
import { posterToPng } from "@/components/poster/poster-png";
import { directionOf, posterWordsFor } from "@/components/poster/poster-words";
import { Button } from "@/components/ui/primitives";
import { LOOM_YARN } from "@/engine/lesson-loom";
import {
  GROUNDS,
  GROUND_COLOUR,
  INKS,
  MAX_ITEMS,
  MOVE_STEP,
  addItem,
  canMakePoster,
  emptyPoster,
  inkLetter,
  moveBy,
  moveTo,
  posterWords,
  repeatItem,
  resize,
  rotate,
  setGround,
  setInk,
  takeOff,
  toFront,
  type Poster,
} from "@/engine/poster";
import type { Garden } from "@/engine/garden";
import { useI18n } from "@/i18n/provider";
import { lexicon } from "@/lib/lexicon/lexicon";
import { readGarden } from "@/lib/storage/garden-store";
import { listPosters, savePoster, type SavedPoster } from "@/lib/storage/poster-store";
import { saveBlob } from "@/lib/storage/save-blob";

/**
 * The poster workshop: the child's own flowering words, laid out on an upright canvas and
 * signed with a light signature. Every action has a button as well as a gesture, and every item on
 * the canvas is also in a list, so the poster can be made without dragging and without sight.
 */
export function PosterStudio({ language }: { language: string }) {
  const { t, locale } = useI18n();
  const words = useMemo(() => posterWordsFor(language), [language]);
  const dir = directionOf(language);
  const svg = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const [garden, setGarden] = useState<Garden | null>(null);
  const [poster, setPoster] = useState<Poster>(() => emptyPoster(language));
  const [selected, setSelected] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sealed, setSealed] = useState<SavedPoster | null>(null);
  const [exhibit, setExhibit] = useState<SavedPoster[]>([]);
  const [full, setFull] = useState(false);

  useEffect(() => {
    void Promise.all([readGarden(language), listPosters()]).then(([g, all]) => {
      const mine = all.filter((p) => p.poster.language === language);
      setGarden(g);
      setExhibit(mine);
      const wanted = window.location.hash.startsWith("#p-") ? mine.find((p) => p.id === window.location.hash.slice(3)) : undefined;
      if (wanted) setSealed(wanted);
    });
  }, [language]);

  const rack = useMemo(() => (garden ? posterWords(garden, lexicon.concepts.map((c) => c.id)).filter((id) => words.has(id)) : []), [garden, words]);
  const label = (id: string) => words.get(id)?.text ?? id;
  const itemLabel = (kind: "word" | "picture", wordId: string) => (kind === "picture" ? t("poster.picture", { word: label(wordId) }) : label(wordId));

  if (!garden) return <p className="text-muted" aria-busy="true">{t("poster.title")}</p>;

  if (!canMakePoster(garden) && !sealed) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="text-3xl font-extrabold font-display">{t("poster.title")}</h1>
        <p className="mt-3">{t("poster.notYet")}</p>
        <Link href={`/${locale}/garden/${language}`} className="mt-4 inline-flex min-h-12 items-center rounded-card border border-border px-4 font-bold">
          {t("poster.toGarden")}
        </Link>
      </div>
    );
  }

  const selectedItem = poster.items.find((i) => i.id === selected) ?? null;
  const at = (fn: (p: Poster, id: string) => Poster) => () => selected && setPoster((p) => fn(p, selected));

  const toCanvas = (e: { clientX: number; clientY: number }) => {
    const matrix = svg.current?.getScreenCTM();
    if (!svg.current || !matrix) return null;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  };

  const grab = (e: ReactPointerEvent, id: string) => {
    const point = toCanvas(e);
    const item = poster.items.find((i) => i.id === id);
    setSelected(id);
    if (!point || !item) return;
    drag.current = { id, dx: item.x - point.x, dy: item.y - point.y };
    svg.current?.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const follow = (e: ReactPointerEvent) => {
    const point = drag.current && toCanvas(e);
    if (drag.current && point) setPoster((p) => moveTo(p, drag.current!.id, point.x + drag.current!.dx, point.y + drag.current!.dy));
  };
  const release = () => {
    drag.current = null;
  };

  const add = (kind: "word" | "picture", wordId: string) => {
    if (poster.items.length >= MAX_ITEMS) return;
    const next = addItem(poster, kind, wordId);
    setPoster(next);
    setSelected(next.items.at(-1)?.id ?? null);
  };

  const finish = async () => {
    const saved = await savePoster(editingId, poster);
    if (!saved) {
      setFull(true);
      return;
    }
    setFull(false);
    setSealed(saved);
    setEditingId(saved.id);
    setExhibit((list) => [...list.filter((p) => p.id !== saved.id), saved]);
  };

  const download = async (record: SavedPoster) => {
    const family = svg.current ? getComputedStyle(svg.current).fontFamily : getComputedStyle(document.body).fontFamily;
    saveBlob(await posterToPng(record.poster, words, dir, record.digest, family), `poster-${record.digest.slice(0, 8)}.png`);
  };

  const exhibitList = exhibit.length > 0 ? (
    <section className="mt-10">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-muted">{t("poster.exhibit")}</h2>
      <ul className="grid grid-cols-3 gap-3">
        {exhibit.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="block w-full overflow-hidden rounded-card border border-border"
              onClick={() => {
                setSealed(p);
                setEditingId(p.id);
                window.scrollTo({ top: 0 });
              }}
            >
              <PosterArt poster={p.poster} words={words} dir={dir} className="h-auto w-full" label={t("poster.open")} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

  if (sealed) {
    return (
      <div className="mx-auto max-w-md" data-poster="sealed">
        <h1 className="text-3xl font-extrabold font-display">{t("poster.title")}</h1>
        <p className="mt-1 font-bold" aria-live="polite">
          {t("poster.sealed")}
        </p>
        <div className="mt-4 overflow-hidden rounded-card border border-border">
          <PosterArt svgRef={svg} poster={sealed.poster} words={words} dir={dir} className="block h-auto w-full" label={t("poster.canvas")} />
          <div className="flex justify-center bg-[#060a12] p-3">
            <LightSignature digest={sealed.digest} className="h-28 w-auto" label={t("poster.seal")} />
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          <Button className="min-h-14" onClick={() => void download(sealed)}>
            {t("poster.download")}
          </Button>
          <Button
            variant="secondary"
            className="min-h-14"
            onClick={() => {
              setPoster(sealed.poster);
              setEditingId(sealed.id);
              setSelected(null);
              setSealed(null);
            }}
          >
            {t("poster.edit")}
          </Button>
          <Button
            variant="ghost"
            className="min-h-14"
            onClick={() => {
              setPoster(emptyPoster(language));
              setEditingId(null);
              setSelected(null);
              setSealed(null);
            }}
          >
            {t("poster.new")}
          </Button>
        </div>
        {exhibitList}
      </div>
    );
  }

  const tool = "min-h-14 min-w-14 text-lg";
  return (
    <div className="mx-auto max-w-md" data-poster="editing">
      <h1 className="text-3xl font-extrabold font-display">{t("poster.title")}</h1>
      <p className="mt-1 text-muted">{t("poster.intro")}</p>

      <div className="mt-4 overflow-hidden rounded-card border border-border">
        <PosterArt
          svgRef={svg}
          poster={poster}
          words={words}
          dir={dir}
          selectedId={selected}
          onPointerDown={grab}
          className="block h-auto w-full select-none"
          label={t("poster.canvas")}
        />
      </div>
      {/* Pointer moves are followed on the canvas wrapper so a drag is not lost at the item's edge. */}
      <div className="sr-only" aria-live="polite">
        {selectedItem ? itemLabel(selectedItem.kind, selectedItem.wordId) : ""}
      </div>
      <PointerFollower target={svg} onMove={follow} onUp={release} />

      {poster.items.length === 0 ? <p className="mt-2 text-sm text-muted">{t("poster.empty")}</p> : null}
      {full || poster.items.length >= MAX_ITEMS ? <p className="mt-2 text-sm font-bold">{full ? t("poster.exhibitFull") : t("poster.full")}</p> : null}

      <section className="mt-4" aria-label={t("poster.tools")}>
        {selectedItem ? (
          <>
            <div className="grid grid-cols-4 gap-2">
              <Button variant="ghost" className={tool} onClick={at((p, id) => moveBy(p, id, 0, -MOVE_STEP))} aria-label={t("poster.up")}>
                <Icon name="arrowUp" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => moveBy(p, id, 0, MOVE_STEP))} aria-label={t("poster.down")}>
                <Icon name="arrowDown" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => moveBy(p, id, -MOVE_STEP, 0))} aria-label={t("poster.left")}>
                <Icon name="arrowLeft" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => moveBy(p, id, MOVE_STEP, 0))} aria-label={t("poster.right")}>
                <Icon name="arrowRight" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => resize(p, id, -1))} aria-label={t("poster.smaller")}>
                <Icon name="minus" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => resize(p, id, 1))} aria-label={t("poster.bigger")}>
                <Icon name="plus" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => rotate(p, id, -1))} aria-label={t("poster.rotateLeft")}>
                <Icon name="rotateLeft" size={22} />
              </Button>
              <Button variant="ghost" className={tool} onClick={at((p, id) => rotate(p, id, 1))} aria-label={t("poster.rotateRight")}>
                <Icon name="rotateRight" size={22} />
              </Button>
            </div>
            {selectedItem.kind === "word" ? (
              <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("poster.ink")}>
                {INKS.map((ink) => (
                  <button
                    key={ink}
                    type="button"
                    aria-label={t(`poster.ink.${ink}`)}
                    aria-pressed={selectedItem.ink === ink}
                    onClick={at((p, id) => setInk(p, id, ink))}
                    className={`h-12 w-12 rounded-full border-4 ${selectedItem.ink === ink ? "border-[var(--text)]" : "border-transparent"}`}
                    style={{ background: LOOM_YARN[inkLetter(ink, poster.ground)] }}
                  />
                ))}
              </div>
            ) : null}
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Button variant="secondary" className="min-h-12" disabled={poster.items.length >= MAX_ITEMS} onClick={at(repeatItem)}>
                {t("poster.repeat")}
              </Button>
              <Button variant="secondary" className="min-h-12" onClick={at(toFront)}>
                {t("poster.front")}
              </Button>
              <Button
                variant="ghost"
                className="min-h-12"
                onClick={() => {
                  if (selected) setPoster((p) => takeOff(p, selected));
                  setSelected(null);
                }}
              >
                {t("poster.takeOff")}
              </Button>
            </div>
          </>
        ) : poster.items.length > 0 ? (
          <p className="text-sm text-muted">{t("poster.selectedNone")}</p>
        ) : null}
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label={t("poster.ground")}>
        <span className="me-1 text-sm font-bold">{t("poster.ground")}</span>
        {GROUNDS.map((ground) => (
          <button
            key={ground}
            type="button"
            aria-label={t(`poster.ground.${ground}`)}
            aria-pressed={poster.ground === ground}
            onClick={() => setPoster((p) => setGround(p, ground))}
            className={`h-12 w-12 rounded-lg border-4 ${poster.ground === ground ? "border-accent" : "border-border"}`}
            style={{ background: GROUND_COLOUR[ground] }}
          />
        ))}
      </div>

      <h2 className="mb-1 mt-6 text-sm font-bold uppercase tracking-widest text-muted">{t("poster.rack")}</h2>
      <p className="mb-2 text-sm text-muted">{t("poster.rackHint")}</p>
      <ul className="grid grid-cols-2 gap-2" data-poster-rack>
        {rack.map((id) => {
          const word = words.get(id)!;
          return (
            <li key={id} className="flex gap-2">
              <Button variant="secondary" className="min-h-14 flex-1 px-2" disabled={poster.items.length >= MAX_ITEMS} onClick={() => add("word", id)} aria-label={t("poster.addWord", { word: word.text })}>
                <span dir={dir}>{word.text}</span>
              </Button>
              <Button variant="ghost" className="min-h-14 w-14 p-1" disabled={poster.items.length >= MAX_ITEMS} onClick={() => add("picture", id)} aria-label={t("poster.addPicture", { word: word.text })}>
                <LightArt emoji={word.emoji} className="h-9 w-9" />
              </Button>
            </li>
          );
        })}
      </ul>

      {poster.items.length > 0 ? (
        <>
          <h2 className="mb-2 mt-6 text-sm font-bold uppercase tracking-widest text-muted">{t("poster.items")}</h2>
          <ol className="grid gap-1" data-poster-items>
            {poster.items.map((item, n) => (
              <li key={item.id}>
                <button type="button" aria-pressed={item.id === selected} onClick={() => setSelected(item.id)} className={`flex min-h-12 w-full items-center gap-3 rounded-card border px-3 text-start ${item.id === selected ? "border-accent" : "border-border"}`}>
                  <span className="text-muted" aria-hidden="true">
                    {n + 1}
                  </span>
                  <span className="font-bold" dir={dir}>
                    {itemLabel(item.kind, item.wordId)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : null}

      <Button className="mt-6 min-h-16 w-full text-lg" disabled={poster.items.length === 0} onClick={() => void finish()}>
        {t("poster.finish")}
      </Button>
      {exhibitList}
    </div>
  );
}

/** Follows a captured pointer on the canvas for the length of a drag. */
function PointerFollower({ target, onMove, onUp }: { target: React.RefObject<SVGSVGElement | null>; onMove: (e: ReactPointerEvent) => void; onUp: () => void }) {
  const move = useRef(onMove);
  const up = useRef(onUp);
  useEffect(() => {
    move.current = onMove;
    up.current = onUp;
  });
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const handleMove = (e: PointerEvent) => move.current(e as unknown as ReactPointerEvent);
    const handleUp = () => up.current();
    element.addEventListener("pointermove", handleMove);
    element.addEventListener("pointerup", handleUp);
    element.addEventListener("pointercancel", handleUp);
    return () => {
      element.removeEventListener("pointermove", handleMove);
      element.removeEventListener("pointerup", handleUp);
      element.removeEventListener("pointercancel", handleUp);
    };
  }, [target]);
  return null;
}
