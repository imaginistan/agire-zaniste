/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon } from "@/components/art/icon";
import { useCallback, useEffect, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import { Button, Picture } from "@/components/ui/primitives";
import { ACTOR_SIZE, drawScene } from "@/components/media-studio/render";
import { canExportFilm, exportFilm } from "@/components/media-studio/export-film";
import {
  BACKGROUNDS,
  MAX_DURATION,
  MIN_DURATION,
  MOVES,
  applyMove,
  filmLength,
  hitTest,
  newScene,
  poseAt,
  removeKeyframe,
  sceneSchema,
  setKeyframe,
  type Actor,
  type Scene,
} from "@/engine/animation";
import { formatNumber } from "@/i18n/format";
import { useLocale, useT } from "@/i18n/provider";
import { isRecordingSupported, startRecording, type RecorderHandle } from "@/lib/audio/recorder";
import { deleteNarration, getNarration, narrationKey, saveNarration } from "@/lib/storage/narration-store";
import { asciiFileName, saveBlob } from "@/lib/storage/save-blob";

const DRAFT_KEY = "media-studio:draft";
const CAST = ["👦", "👧", "👩", "👨", "🐱", "🐶", "🐴", "🐦", "🐟", "🐑", "🐄", "🦋", "🐝", "🤖", "🌳", "🌞", "🌙", "⭐", "🏠", "🚗", "⚽", "🍎", "🎈", "🌱"];
const MOVE_ICON: Record<(typeof MOVES)[number], string> = { walk: "🚶", jump: "⤴", enter: "⇥", exit: "⇤", spin: "↻", grow: "⤢" };

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Stûdyoya Medyayê: place characters on a stage, give them movements on a timeline, record their
 * voices with the microphone and download the film as WebM. Everything stays on this device; the
 * project is saved automatically in the browser.
 */
export function MediaStudio() {
  const t = useT();
  const locale = useLocale();
  const fmt = (n: number, digits = 1) => formatNumber(n, locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const [scene, setScene] = useState<Scene | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [recording, setRecording] = useState<{ handle: RecorderHandle; clipId: string; start: number } | null>(null);
  const [caption, setCaption] = useState("");
  const [exportState, setExportState] = useState<{ progress: number } | null>(null);
  const [exported, setExported] = useState<{ url: string; name: string; size: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const playback = useRef<{ raf: number; timers: number[]; audios: HTMLAudioElement[] } | null>(null);

  // Load the saved project (or start a new one), then save every change.
  useEffect(() => {
    get(DRAFT_KEY)
      .then((raw) => {
        const parsed = sceneSchema.safeParse(raw);
        setScene(parsed.success ? parsed.data : newScene(uid("film")));
      })
      .catch(() => setScene(newScene(uid("film"))));
  }, []);
  useEffect(() => {
    if (scene) void set(DRAFT_KEY, scene).catch(() => undefined);
  }, [scene]);

  // Draw the stage whenever anything changes.
  useEffect(() => {
    const c = canvas.current;
    if (!c || !scene) return;
    const ctx = c.getContext("2d");
    if (ctx) drawScene(ctx, scene, time, c.width, c.height, playing ? null : selectedId);
  }, [scene, time, selectedId, playing]);

  const update = useCallback((fn: (s: Scene) => Scene) => setScene((s) => (s ? fn(s) : s)), []);
  const updateActor = (id: string, fn: (a: Actor) => Actor) => update((s) => ({ ...s, actors: s.actors.map((a) => (a.id === id ? fn(a) : a)) }));

  const stopPlayback = useCallback(() => {
    const p = playback.current;
    if (!p) return;
    cancelAnimationFrame(p.raf);
    p.timers.forEach((id) => window.clearTimeout(id));
    p.audios.forEach((a) => a.pause());
    playback.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => stopPlayback, [stopPlayback]);

  async function play() {
    if (!scene) return;
    stopPlayback();
    const length = filmLength(scene);
    const from = time >= length ? 0 : time;
    const state = { raf: 0, timers: [] as number[], audios: [] as HTMLAudioElement[] };
    playback.current = state;
    setPlaying(true);
    for (const clip of scene.clips) {
      const end = clip.start + clip.durationMs / 1000;
      if (end <= from) continue;
      const voice = await getNarration(narrationKey.animClip(scene.id, clip.id));
      if (!voice || playback.current !== state) continue;
      const audio = new Audio(URL.createObjectURL(voice.blob));
      state.audios.push(audio);
      state.timers.push(
        window.setTimeout(() => {
          audio.currentTime = Math.max(0, from - clip.start);
          void audio.play().catch(() => undefined);
        }, Math.max(0, (clip.start - from) * 1000)),
      );
    }
    const started = performance.now();
    const frame = () => {
      const now = from + (performance.now() - started) / 1000;
      setTime(Math.min(now, length));
      if (now >= length) stopPlayback();
      else state.raf = requestAnimationFrame(frame);
    };
    state.raf = requestAnimationFrame(frame);
  }

  function addActor(art: string) {
    const id = uid("actor");
    update((s) => ({ ...s, actors: [...s.actors, { id, art, name: art, flip: false, keyframes: [{ t: Math.round(time * 100) / 100, x: 0.5, y: 0.62, scale: 1, rotate: 0 }] }] }));
    setSelectedId(id);
  }

  // Dragging a character sets its position at the current moment (a keyframe).
  function stagePoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!scene || playing) return;
    const p = stagePoint(e);
    const hit = hitTest(scene, time, p.x, p.y, ACTOR_SIZE);
    setSelectedId(hit?.id ?? null);
    if (!hit) return;
    const pose = poseAt(hit, time);
    drag.current = { id: hit.id, dx: p.x - pose.x, dy: p.y - pose.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || !scene) return;
    const p = stagePoint(e);
    updateActor(d.id, (a) => setKeyframe(a, { t: time, ...poseAt(a, time), x: p.x - d.dx, y: p.y - d.dy }));
  }
  function onPointerUp() {
    drag.current = null;
  }

  async function recordVoice(actor: Actor) {
    if (!scene) return;
    setError(null);
    try {
      const clipId = uid("clip");
      const start = Math.round(time * 100) / 100;
      const handle = await startRecording(() => void finishRef.current(), (MAX_DURATION - start) * 1000);
      setRecording({ handle, clipId, start });
      // The film plays silently while the voice is recorded, so the actor can be watched while speaking.
      void play();
      recordingActor.current = actor.id;
    } catch {
      setError(t("studio.micDenied"));
    }
  }
  const recordingActor = useRef<string | null>(null);
  const finishRef = useRef<() => Promise<void>>(async () => undefined);
  async function finishVoice() {
    const r = recording;
    if (!r || !scene) return;
    setRecording(null);
    stopPlayback();
    const result = await r.handle.stop();
    await saveNarration(narrationKey.animClip(scene.id, r.clipId), { blob: result.blob, mimeType: result.mimeType, durationMs: result.durationMs, recordedAt: new Date().toISOString() });
    const actorId = recordingActor.current ?? selectedId ?? "";
    update((s) => ({ ...s, clips: [...s.clips, { id: r.clipId, actorId, start: r.start, durationMs: result.durationMs, caption: caption.trim() }] }));
    setCaption("");
  }
  useEffect(() => {
    finishRef.current = finishVoice;
  });

  async function removeClip(id: string) {
    if (!scene) return;
    await deleteNarration(narrationKey.animClip(scene.id, id));
    update((s) => ({ ...s, clips: s.clips.filter((c) => c.id !== id) }));
  }

  async function download() {
    if (!scene) return;
    stopPlayback();
    setError(null);
    setExportState({ progress: 0 });
    try {
      const voices = new Map<string, Blob>();
      for (const clip of scene.clips) {
        const n = await getNarration(narrationKey.animClip(scene.id, clip.id));
        if (n) voices.set(clip.id, n.blob);
      }
      const { blob, type } = await exportFilm(scene, voices, (progress) => setExportState({ progress }));
      const ext = type.startsWith("video/mp4") ? "mp4" : "webm";
      const name = `${asciiFileName(scene.title, "agire-film")}.${ext}`;
      if (exported) URL.revokeObjectURL(exported.url);
      setExported({ url: saveBlob(blob, name), name, size: blob.size });
    } catch {
      setError(t("media.exportFailed"));
    } finally {
      setExportState(null);
    }
  }

  async function startOver() {
    if (!scene) return;
    stopPlayback();
    for (const clip of scene.clips) await deleteNarration(narrationKey.animClip(scene.id, clip.id));
    setScene(newScene(uid("film")));
    setSelectedId(null);
    setTime(0);
  }

  if (!scene) return null;
  const selected = scene.actors.find((a) => a.id === selectedId) ?? null;
  const length = filmLength(scene);
  const keyframeHere = selected?.keyframes.some((k) => Math.abs(k.t - time) < 0.05);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-bold text-muted">
          {t("media.titleLabel")}
          <input
            className="cira-input rounded-xl px-3 py-2 text-base text-foreground"
            value={scene.title}
            maxLength={80}
            onChange={(e) => update((s) => ({ ...s, title: e.target.value }))}
            dir="auto"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-muted">
          {t("media.duration")}
          <input
            type="number"
            className="cira-input w-24 rounded-xl px-3 py-2 text-base text-foreground"
            min={MIN_DURATION}
            max={MAX_DURATION}
            value={scene.duration}
            onChange={(e) => update((s) => ({ ...s, duration: Math.min(MAX_DURATION, Math.max(MIN_DURATION, Number(e.target.value) || MIN_DURATION)) }))}
          />
        </label>
      </div>

      <canvas
        ref={canvas}
        width={960}
        height={540}
        className="aspect-video w-full touch-none rounded-card border border-border bg-black"
        aria-label={t("media.stage")}
        role="img"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => (playing ? stopPlayback() : void play())} aria-label={playing ? t("media.pause") : t("media.play")}>
          <Icon name={playing ? "pause" : "play"} size={22} />
        </Button>
        <input
          type="range"
          className="min-w-40 flex-1"
          min={0}
          max={length}
          step={0.05}
          value={time}
          aria-label={t("media.timeline")}
          onChange={(e) => {
            stopPlayback();
            setTime(Number(e.target.value));
          }}
        />
        <span className="font-mono text-sm text-muted" dir="ltr">
          {fmt(time)} / {t("unit.seconds", { value: fmt(length) })}
        </span>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-bold text-muted">{t("media.background")}</legend>
        <div className="flex flex-wrap gap-2">
          {BACKGROUNDS.map((b) => (
            <button key={b} type="button" aria-pressed={scene.background === b} onClick={() => update((s) => ({ ...s, background: b }))} className={`cira-tile rounded-xl px-3 py-2 text-sm font-bold ${scene.background === b ? "is-selected" : ""}`}>
              {t(`media.bg.${b}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-bold text-muted">{t("media.addCharacter")}</legend>
        <div className="flex flex-wrap gap-2">
          {CAST.map((art) => (
            <button key={art} type="button" onClick={() => addActor(art)} className="cira-tile rounded-xl p-1" aria-label={`${t("media.addCharacter")} ${art}`}>
              <Picture emoji={art} className="text-3xl" />
            </button>
          ))}
        </div>
      </fieldset>

      {selected ? (
        <section className="cira-card space-y-3 rounded-card p-3" aria-label={t("media.character")}>
          <div className="flex flex-wrap items-center gap-3">
            <Picture emoji={selected.art} className="text-4xl" />
            <label className="flex flex-1 flex-col gap-1 text-sm font-bold text-muted">
              {t("media.characterName")}
              <input className="cira-input rounded-xl px-3 py-2 text-base text-foreground" value={selected.name} maxLength={40} dir="auto" onChange={(e) => updateActor(selected.id, (a) => ({ ...a, name: e.target.value }))} />
            </label>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold text-muted">{t("media.moves", { seconds: fmt(time) })}</p>
            <div className="flex flex-wrap gap-2">
              {MOVES.map((m) => (
                <Button key={m} variant="ghost" className="px-3 py-2 text-sm" onClick={() => updateActor(selected.id, (a) => applyMove(a, m, time, MAX_DURATION))}>
                  {MOVE_ICON[m]} {t(`media.move.${m}`)}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm font-bold text-muted">
              {t("media.size")}
              <input
                type="range"
                min={0.4}
                max={2.5}
                step={0.1}
                value={poseAt(selected, time).scale}
                onChange={(e) => updateActor(selected.id, (a) => setKeyframe(a, { t: time, ...poseAt(a, time), scale: Number(e.target.value) }))}
              />
            </label>
            <Button variant="ghost" className="px-3 py-2 text-sm" onClick={() => updateActor(selected.id, (a) => ({ ...a, flip: !a.flip }))}>
              ⇆ {t("media.flip")}
            </Button>
            <Button variant="ghost" className="px-3 py-2 text-sm" disabled={!keyframeHere || selected.keyframes.length < 2} onClick={() => updateActor(selected.id, (a) => removeKeyframe(a, time))}>
              {t("media.removeKeyframe")}
            </Button>
            <Button
              variant="danger"
              className="px-3 py-2 text-sm"
              onClick={() => {
                update((s) => ({ ...s, actors: s.actors.filter((a) => a.id !== selected.id), clips: s.clips.filter((c) => c.actorId !== selected.id) }));
                setSelectedId(null);
              }}
            >
              {t("media.removeCharacter")}
            </Button>
          </div>
          <p className="text-xs text-muted">
            {t("media.keyframes", { count: selected.keyframes.length })} · {t("media.dragHint")}
          </p>

          <div className="console space-y-2 rounded-xl p-3">
            <p className="font-sans text-sm font-bold text-foreground"><Icon name="mic" size={18} className="inline align-text-bottom" /> {t("media.voiceTitle", { name: selected.name || selected.art, seconds: fmt(time) })}</p>
            {isRecordingSupported() ? (
              <>
                <label className="flex flex-col gap-1 font-sans text-xs">
                  {t("media.caption")}
                  <input className="cira-input rounded-lg px-2 py-1 text-sm text-foreground" value={caption} maxLength={200} dir="auto" onChange={(e) => setCaption(e.target.value)} />
                </label>
                {recording ? (
                  <Button variant="danger" className="px-3 py-2 text-sm" onClick={() => void finishRef.current()}>
                    ■ {t("narration.stop")}
                  </Button>
                ) : (
                  <Button variant="secondary" className="px-3 py-2 text-sm" onClick={() => void recordVoice(selected)}>
                    ● {t("studio.record")}
                  </Button>
                )}
              </>
            ) : (
              <p className="font-sans text-sm">{t("narration.unsupported")}</p>
            )}
          </div>
        </section>
      ) : (
        <p className="text-sm text-muted">{t("media.selectHint")}</p>
      )}

      {scene.clips.length > 0 ? (
        <section aria-label={t("media.voices")}>
          <h2 className="mb-2 text-lg font-bold">{t("media.voices")}</h2>
          <ul className="space-y-2">
            {scene.clips.map((clip) => {
              const actor = scene.actors.find((a) => a.id === clip.actorId);
              return (
                <li key={clip.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
                  {actor ? <Picture emoji={actor.art} className="text-2xl" /> : null}
                  <span className="font-mono" dir="ltr">
                    {t("unit.seconds", { value: fmt(clip.start) })} · {t("unit.seconds", { value: fmt(clip.durationMs / 1000) })}
                  </span>
                  <span className="min-w-0 flex-1 truncate" dir="auto">
                    {clip.caption}
                  </span>
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => setTime(clip.start)} aria-label={t("media.goToClip")}>
                    <Icon name="timer" size={18} />
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => void removeClip(clip.id)} aria-label={t("narration.delete")}>
                    <Icon name="close" size={18} />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="cira-card space-y-2 rounded-card p-3">
        {canExportFilm() ? (
          <Button variant="secondary" disabled={!!exportState || scene.actors.length === 0} onClick={() => void download()}>
            {exportState ? t("media.exporting", { percent: Math.round(exportState.progress * 100) }) : <><Icon name="download" size={18} className="me-2 inline-block align-middle" />{t("media.export")}</>}
          </Button>
        ) : (
          <p className="text-sm text-muted">{t("media.exportUnsupported")}</p>
        )}
        <p className="text-xs text-muted">{t("media.exportHint")}</p>
        {exported ? (
          <p className="text-sm text-success-ink">
            <Icon name="check" size={18} className="me-1 inline-block align-middle" /> {t("media.exported", { size: fmt(exported.size / 1_000_000, 2) })}{" "}
            <a href={exported.url} download={exported.name} className="underline">
              {exported.name}
            </a>
          </p>
        ) : null}
        {error ? <p className="text-sm text-danger-ink">{error}</p> : null}
        <Button variant="ghost" className="px-3 py-2 text-sm" onClick={() => void startOver()}>
          {t("media.new")}
        </Button>
      </section>
    </div>
  );
}
