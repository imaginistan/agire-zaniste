/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import { AudioButton } from "@/components/games/audio-button";
import { Button } from "@/components/ui/primitives";
import { useRecorder } from "@/hooks/use-recorder";
import { isErrorCode, messageForCode } from "@/lib/errors";
import { useT } from "@/i18n/provider";
import type { Recording } from "@/lib/audio/recorder";
import { Icon } from "@/components/art/icon";

/** Every recordable slot in a lesson: prompt, each option and each story page. */
interface Slot {
  id: string;
  label: string;
  audioUrl?: string | null;
  audioData?: string | null;
  /** An answer option under its card (indented, after the card's own text). */
  option?: boolean;
}

function slotsOf(lesson: Lesson): Slot[] {
  const slots: Slot[] = [];
  lesson.items.forEach((card, i) => {
    const pages = card.storyPages ?? [];
    if (pages.length) {
      pages.forEach((p, j) => slots.push({ id: `${card.id}/page/${j}`, label: `${i + 1}. ${p.text}`, audioUrl: p.audioUrl, audioData: p.audioData }));
    } else {
      slots.push({ id: `${card.id}/prompt`, label: `${i + 1}. ${card.prompt.text ?? card.prompt.emoji ?? card.id}`, audioUrl: card.prompt.audioUrl, audioData: card.prompt.audioData });
    }
    card.options?.forEach((o) =>
      slots.push({ id: `${card.id}/option/${o.id}`, label: `${o.text ?? o.emoji ?? o.id}`, option: true, audioUrl: o.audioUrl, audioData: o.audioData }),
    );
  });
  return slots;
}

/** Writes a recording (or null to delete) into the right place of the lesson. */
export function withSlotAudio(lesson: Lesson, slotId: string, dataUri: string | null): Lesson {
  const [cardId, kind, ref] = slotId.split("/");
  return {
    ...lesson,
    items: lesson.items.map((card) => {
      if (card.id !== cardId) return card;
      if (kind === "prompt") return { ...card, prompt: { ...card.prompt, audioData: dataUri, audioUrl: dataUri ? null : card.prompt.audioUrl } };
      if (kind === "option") return { ...card, options: card.options?.map((o) => (o.id === ref ? { ...o, audioData: dataUri, audioUrl: dataUri ? null : o.audioUrl } : o)) };
      if (kind === "page") return { ...card, storyPages: card.storyPages?.map((p, j) => (String(j) === ref ? { ...p, audioData: dataUri, audioUrl: dataUri ? null : p.audioUrl } : p)) };
      return card;
    }),
  };
}

export function CardRecorderList({ lesson, onChange, dir, lang }: { lesson: Lesson; onChange: (next: Lesson) => void; dir: "ltr" | "rtl"; lang: string }) {
  const t = useT();
  const onRecording = useCallback(
    (slotId: string, recording: Recording) => onChange(withSlotAudio(lesson, slotId, recording.dataUri)),
    [lesson, onChange],
  );
  const recorder = useRecorder(onRecording);
  const slots = slotsOf(lesson);

  return (
    <div className="space-y-2">
      {!recorder.supported ? <p className="text-sm text-muted">{t("studio.micDenied")}</p> : null}
      {recorder.error ? <p className="text-sm text-danger-ink">{recorder.error === "mic-denied" ? t("studio.micDenied") : messageForCode(isErrorCode(recorder.error) ? recorder.error : "generic", t)}</p> : null}
      <ul className="cira-card divide-y divide-border overflow-hidden rounded-card">
        {slots.map((slot) => {
          const active = recorder.slot === slot.id;
          const has = !!(slot.audioData || slot.audioUrl);
          return (
            <li key={slot.id} className={`flex flex-wrap items-center gap-2 px-3 py-2 ${has ? "bg-[var(--panel-2)]" : ""}`}>
              <span className={`min-w-[10rem] flex-1 whitespace-pre-wrap break-words ${slot.option ? "ps-6" : ""}`} dir={dir} lang={lang}>
                {slot.label}
              </span>
              {has ? <AudioButton item={slot} /> : null}
              {active ? (
                <Button variant="danger" onClick={() => void recorder.stop()} className="rec-pulse min-w-36">
                  <Icon name="stop" size={16} /> {t("studio.recording", { seconds: recorder.seconds })}
                  <span className="ms-1 inline-block h-3 w-3 rounded-full bg-[var(--neon-red)]" style={{ transform: `scale(${0.6 + recorder.level})` }} aria-hidden="true" />
                </Button>
              ) : (
                <Button variant={has ? "ghost" : "secondary"} disabled={!recorder.supported || recorder.state !== "idle"} onClick={() => void recorder.start(slot.id)} aria-label={`${t("studio.record")}: ${slot.label}`}>
                  <Icon name="mic" className="h-5 w-5" /> {has ? t("studio.rerecord") : t("studio.record")}
                </Button>
              )}
              {slot.audioData ? (
                <Button variant="ghost" onClick={() => onChange(withSlotAudio(lesson, slot.id, null))} aria-label={t("studio.deleteRecording")}>
                  <Icon name="close" size={18} />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
