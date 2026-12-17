/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/art/icon";
import { AudioButton } from "@/components/games/audio-button";
import { Button, Picture } from "@/components/ui/primitives";
import type { Lesson } from "@/content/schema/lesson.schema";
import { useRecorder } from "@/hooks/use-recorder";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";
import type { Recording } from "@/lib/audio/recorder";
import { isErrorCode, messageForCode } from "@/lib/errors";

interface Slot {
  slot: string;
  text: string;
  emoji?: string;
}

/** Every place of a lesson a voice can be recorded for, in reading order (the recorder's own addressing). */
export function recordingSlots(lesson: Lesson): Slot[] {
  const out: Slot[] = [];
  for (const card of lesson.items) {
    if (card.storyPages?.length) card.storyPages.forEach((p, i) => out.push({ slot: `${card.id}/page/${i}`, text: p.text, emoji: p.emoji }));
    else if (card.prompt.text) out.push({ slot: `${card.id}/prompt`, text: card.prompt.text, emoji: card.prompt.emoji });
    card.options?.forEach((o) => o.text && out.push({ slot: `${card.id}/option/${o.id}`, text: o.text, emoji: o.emoji }));
  }
  return out;
}

/**
 * The assistant leads the teacher word by word: the word, a record button, listen, next. The
 * voice stays on this device (and in a package the teacher hands on); it is never sent to a model.
 */
export function RecordStep({ lesson, takes, onTake, onDone }: { lesson: Lesson; takes: Record<string, string>; onTake: (slot: string, dataUri: string) => void; onDone: () => void }) {
  const t = useT();
  const slots = recordingSlots(lesson);
  const [index, setIndex] = useState(0);
  const onRecording = useCallback((slot: string, recording: Recording) => onTake(slot, recording.dataUri), [onTake]);
  const recorder = useRecorder(onRecording);
  const current = slots[Math.min(index, slots.length - 1)];
  const count = Object.keys(takes).length;
  if (!current) return <p className="text-sm text-muted">{t("contrib.record.nothing")}</p>;
  const has = takes[current.slot];
  return (
    <div data-step="record" className="space-y-3 rounded-card border border-border p-3">
      <p className="text-sm text-muted">{t("contrib.record.progress", { n: index + 1, total: slots.length, done: count })}</p>
      <div className="flex items-center gap-3">
        {current.emoji ? <Picture emoji={current.emoji} className="text-4xl" /> : null}
        <p className="text-2xl font-bold" {...langAttrs(lesson.language)}>
          {current.text}
        </p>
      </div>
      {!recorder.supported ? <p className="text-sm text-muted">{t("studio.micDenied")}</p> : null}
      {recorder.error ? <p className="text-sm text-danger-ink">{recorder.error === "mic-denied" ? t("studio.micDenied") : messageForCode(isErrorCode(recorder.error) ? recorder.error : "generic", t)}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {recorder.slot === current.slot ? (
          <Button variant="danger" onClick={() => void recorder.stop()}>
            <Icon name="stop" size={18} /> {t("studio.recording", { seconds: recorder.seconds })}
          </Button>
        ) : (
          <Button variant={has ? "ghost" : "secondary"} disabled={!recorder.supported || recorder.state !== "idle"} onClick={() => void recorder.start(current.slot)}>
            <Icon name="mic" size={20} /> {has ? t("studio.rerecord") : t("studio.record")}
          </Button>
        )}
        {has ? <AudioButton item={{ audioData: has }} /> : null}
        <Button variant="ghost" disabled={index >= slots.length - 1 || recorder.state !== "idle"} onClick={() => setIndex(index + 1)}>
          {has ? t("contrib.record.next") : t("contrib.guide.skip")} <Icon name="forward" size={18} className="flip-rtl" />
        </Button>
      </div>
      <p className="text-xs text-muted">{t("contrib.record.stays")}</p>
      <Button disabled={count === 0 || recorder.state !== "idle"} onClick={onDone}>
        <Icon name="check" size={20} /> {t("contrib.record.finish", { count })}
      </Button>
    </div>
  );
}
