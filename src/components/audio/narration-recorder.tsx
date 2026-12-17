/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon } from "@/components/art/icon";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import { extensionFor, isRecordingSupported, startRecording, type RecorderHandle } from "@/lib/audio/recorder";
import { deleteNarration, getNarration, narrationFileName, saveNarration, type Narration } from "@/lib/storage/narration-store";
import { saveBlob } from "@/lib/storage/save-blob";

/**
 * Record, listen to, replace, delete and download one narration (a book page, a video's language
 * track, a character's line). The recording stays on this device until the teacher downloads it.
 */
export function NarrationRecorder({
  storeKey,
  maxMs,
  onChange,
  onStart,
  onStop,
  compact = false,
}: {
  storeKey: string;
  maxMs: number;
  onChange?: (narration: Narration | undefined) => void;
  /** Called the moment recording starts (e.g. to start the silent video). */
  onStart?: () => void;
  onStop?: () => void;
  compact?: boolean;
}) {
  const t = useT();
  const [narration, setNarration] = useState<Narration | undefined>(undefined);
  const [handle, setHandle] = useState<RecorderHandle | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const changed = useRef(onChange);
  const stopRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let alive = true;
    getNarration(storeKey)
      .then((n) => {
        if (!alive) return;
        setNarration(n);
        changed.current?.(n);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [storeKey]);

  useEffect(() => {
    if (!handle) return;
    const started = Date.now();
    const id = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - started) / 1000));
      setLevel(handle.level());
    }, 120);
    return () => window.clearInterval(id);
  }, [handle]);

  async function stop() {
    if (!handle) return;
    const recording = await handle.stop();
    setHandle(null);
    onStop?.();
    const saved: Narration = { blob: recording.blob, mimeType: recording.mimeType, durationMs: recording.durationMs, recordedAt: new Date().toISOString() };
    await saveNarration(storeKey, saved);
    setNarration(saved);
    changed.current?.(saved);
  }
  useEffect(() => {
    stopRef.current = stop;
  });

  async function record() {
    setError(null);
    try {
      const h = await startRecording(() => void stopRef.current(), maxMs);
      setSeconds(0);
      setHandle(h);
      onStart?.();
    } catch {
      setError(t("studio.micDenied"));
    }
  }

  function listen() {
    if (!narration) return;
    audio.current?.pause();
    const url = URL.createObjectURL(narration.blob);
    const a = new Audio(url);
    a.onended = () => URL.revokeObjectURL(url);
    audio.current = a;
    void a.play().catch(() => undefined);
  }

  async function remove() {
    await deleteNarration(storeKey);
    setNarration(undefined);
    changed.current?.(undefined);
  }

  function download() {
    if (!narration) return;
    const url = saveBlob(narration.blob, narrationFileName(storeKey, extensionFor(narration.mimeType)));
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!isRecordingSupported()) return <p className="text-sm text-muted">{t("narration.unsupported")}</p>;

  const size = compact ? "px-3 py-2 text-sm" : "";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {handle ? (
        <>
          <Button variant="danger" className={size} onClick={() => void stop()}>
            ■ {t("narration.stop")}
          </Button>
          <span className="text-sm text-muted" aria-live="polite">
            {t("studio.recording", { seconds })}
          </span>
          <span className="progress-track h-2 w-24" aria-hidden="true">
            <span className="progress-fill block h-full" style={{ width: `${Math.round(level * 100)}%` }} />
          </span>
        </>
      ) : narration ? (
        <>
          <Button variant="secondary" className={size} onClick={listen}>
            <Icon name="play" size={16} className="me-2 inline-block align-middle" />{t("narration.listen")}
          </Button>
          <Button variant="ghost" className={size} onClick={() => void record()}>
            <Icon name="mic" size={16} className="me-2 inline-block align-middle" />{t("studio.rerecord")}
          </Button>
          <Button variant="ghost" className={size} onClick={download} aria-label={t("narration.download")}>
            <Icon name="download" size={18} />
          </Button>
          <Button variant="ghost" className={size} onClick={() => void remove()} aria-label={t("narration.delete")}>
            <Icon name="close" size={18} />
          </Button>
          <span className="text-xs text-success-ink"><Icon name="check" size={14} className="me-2 inline-block align-middle" />{t("narration.saved")}</span>
        </>
      ) : (
        <Button variant="ghost" className={size} onClick={() => void record()}>
          <Icon name="mic" size={16} className="me-2 inline-block align-middle" />{t("studio.record")}
        </Button>
      )}
      {error ? <p className="w-full text-sm text-danger-ink">{error}</p> : null}
    </div>
  );
}
