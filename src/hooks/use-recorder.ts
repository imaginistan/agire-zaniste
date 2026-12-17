/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { isRecordingSupported, startRecording, type Recording, type RecorderHandle } from "@/lib/audio/recorder";
import { codeOf } from "@/lib/errors";

export type RecorderState = "idle" | "recording" | "processing";

/** One recorder shared by all card buttons; only one slot records at a time. */
export function useRecorder(onRecording: (slotId: string, recording: Recording) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const [slot, setSlot] = useState<string | null>(null);
  const [ticks, setTicks] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const handle = useRef<RecorderHandle | null>(null);
  const slotRef = useRef<string | null>(null);
  const callbackRef = useRef(onRecording);
  const supported = typeof window !== "undefined" && isRecordingSupported();

  useEffect(() => {
    callbackRef.current = onRecording;
  }, [onRecording]);

  async function stop() {
    const current = handle.current;
    const currentSlot = slotRef.current;
    if (!current || !currentSlot) return;
    handle.current = null;
    setState("processing");
    try {
      const recording = await current.stop();
      callbackRef.current(currentSlot, recording);
    } catch (e) {
      setError(codeOf(e));
    } finally {
      slotRef.current = null;
      setSlot(null);
      setState("idle");
      setTicks(0);
      setLevel(0);
    }
  }

  async function start(slotId: string) {
    if (state !== "idle") return;
    setError(null);
    try {
      slotRef.current = slotId;
      setSlot(slotId);
      setState("recording");
      handle.current = await startRecording(() => void stop());
    } catch (e) {
      slotRef.current = null;
      setSlot(null);
      setState("idle");
      setError(e instanceof DOMException && e.name === "NotAllowedError" ? "mic-denied" : codeOf(e));
    }
  }

  useEffect(() => {
    if (state !== "recording") return;
    const timer = window.setInterval(() => {
      setTicks((n) => n + 1);
      setLevel(handle.current?.level() ?? 0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [state]);

  return { supported, state, slot, seconds: Math.floor(ticks / 4), level, error, start, stop };
}
