/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { parseLesson } from "@/content/schema/lesson.schema";
import { parseArtefact } from "@/engine/academy/artefacts";
import { languageDisplay } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";

/**
 * A learner's artefact as a reviewer reads it. The text came from another device, so it is parsed
 * with the artefact schema (and a lesson with the lesson schema) before anything is shown, and
 * shown as text only: nothing in it is ever run or rendered as HTML.
 */
export function ArtefactView({ text }: { text: string }) {
  const t = useT();
  const artefact = parseArtefact(text);
  if (!artefact) return <p className="text-sm text-danger-ink">{t("academy.artefact.unreadable")}</p>;

  switch (artefact.type) {
    case "read-confirmation":
      return (
        <p className="text-sm">
          {t("academy.artefact.read", { language: languageDisplay(artefact.language).name })}{" "}
          <code className="font-mono text-xs" dir="ltr">
            {artefact.readingSha256.slice(0, 16)}
          </code>
        </p>
      );
    case "studio-lesson": {
      const parsed = parseLesson(artefact.lesson);
      if (!parsed.ok) return <p className="text-sm text-danger-ink">{t("academy.artefact.unreadable")}</p>;
      const lesson = parsed.lesson;
      return (
        <div className="text-sm">
          <p className="font-bold" dir="auto">
            {lesson.title}
          </p>
          <p className="text-muted">
            {languageDisplay(lesson.language).name} · {t(`level.${lesson.level}`)} ·{" "}
            {t("academy.artefact.cards", { count: lesson.items.length })}
          </p>
          <ol className="mt-2 list-decimal space-y-1 ps-6" dir="auto">
            {lesson.items.map((card) => (
              <li key={card.id}>{card.prompt.text ?? card.storyPages?.[0]?.text ?? card.id}</li>
            ))}
          </ol>
        </div>
      );
    }
    case "translation":
      return (
        <div className="text-sm">
          <p className="font-bold">
            {t("academy.artefact.translation", {
              language: languageDisplay(artefact.locale).name,
              lesson: artefact.lessonId,
            })}
          </p>
          <pre
            className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-line p-2 font-mono text-xs"
            dir="auto"
          >
            {JSON.stringify(artefact.layer, null, 2)}
          </pre>
        </div>
      );
    case "recording":
      return (
        <div className="text-sm">
          <p className="font-bold">
            {t("academy.artefact.recordings", { count: artefact.recordings.length, lesson: artefact.lessonId })}
          </p>
          <ul className="mt-2 grid gap-2">
            {artefact.recordings.map((r) => (
              <li key={r.slot} className="grid gap-1">
                <span dir="auto">{r.label}</span>
                <audio controls preload="none" src={r.audioData} className="w-full" aria-label={r.label} />
              </li>
            ))}
          </ul>
        </div>
      );
    case "lesson-review":
      return (
        <div className="text-sm">
          <p className="font-bold" dir="auto">
            {t("academy.artefact.reviewOf", { lesson: artefact.lesson.title })}
          </p>
          <p className="font-read mt-1 whitespace-pre-wrap text-base" dir="auto">
            {artefact.text}
          </p>
        </div>
      );
    case "sequence":
      return (
        <div className="text-sm">
          <ol className="list-decimal space-y-1 ps-6" dir="auto">
            {artefact.lessons.map((l) => (
              <li key={`${l.language}/${l.id}`}>
                {l.title} <span className="text-muted">· {languageDisplay(l.language).name}</span>
              </li>
            ))}
          </ol>
          <p className="font-read mt-2 whitespace-pre-wrap text-base" dir="auto">
            {artefact.rationale}
          </p>
        </div>
      );
    case "reflection":
      return (
        <p className="font-read whitespace-pre-wrap text-base" dir="auto">
          {artefact.text}
        </p>
      );
  }
}
