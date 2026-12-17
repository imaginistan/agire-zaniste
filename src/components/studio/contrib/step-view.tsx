/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useState } from "react";
import { Icon } from "@/components/art/icon";
import { Button, Picture } from "@/components/ui/primitives";
import { SKIP, type Answer, type Choice, type Step } from "@/engine/contrib/guide";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";

/** The words of a choice: its own text (with its language) or a message. */
export function ChoiceLabel({ choice }: { choice: Choice }) {
  const t = useT();
  if (choice.label !== undefined) return <span {...(choice.lang ? langAttrs(choice.lang) : { dir: "auto" as const })}>{choice.label}</span>;
  return <span>{choice.labelKey ? t(choice.labelKey, choice.vars) : choice.id}</span>;
}

/** The label a past answer is shown with in the conversation. */
export function answerLabel(step: Step | null, answer: Answer, t: (key: string, vars?: Record<string, string | number>) => string): { text: string; lang?: string } {
  if (answer.text?.trim()) return { text: answer.text.trim(), lang: step?.text?.lang };
  if (answer.choice === SKIP) return { text: t("contrib.guide.skip") };
  const choice = step?.choices.find((c) => c.id === answer.choice);
  if (!choice) return { text: answer.choice ?? "" };
  if (choice.label !== undefined) return { text: choice.label, lang: choice.lang };
  return { text: choice.labelKey ? t(choice.labelKey, choice.vars) : choice.id };
}

/** One question: choices to tap, and a text box where the teacher's own words are wanted. */
export function StepView({ step, onAnswer }: { step: Step; onAnswer: (answer: Answer) => void }) {
  const t = useT();
  const [text, setText] = useState(step.text?.initial ?? "");
  const pictureOnly = step.choices.length > 6 && step.choices.every((c) => c.picture && c.labelKey === "contrib.guide.pictureChoice");
  const send = () => text.trim() && onAnswer({ step: step.id, text: text.trim() });
  return (
    <div data-step={step.id} className="space-y-2">
      {step.choices.length > 0 ? (
        <div role="group" aria-label={t(step.questionKey, step.vars)} className={pictureOnly ? "grid grid-cols-6 gap-2" : "flex flex-wrap gap-2"}>
          {step.choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              data-choice={choice.id}
              onClick={() => onAnswer({ step: step.id, choice: choice.id })}
              aria-label={pictureOnly ? t("contrib.guide.pictureChoice") + " " + (choice.picture ?? "") : undefined}
              className={`cira-tile flex min-h-12 items-center gap-2 rounded-xl px-3 py-1 text-start text-sm font-bold ${pictureOnly ? "justify-center" : ""}`}
            >
              {choice.picture ? <Picture emoji={choice.picture} className="text-2xl" /> : null}
              {pictureOnly ? null : <ChoiceLabel choice={choice} />}
            </button>
          ))}
        </div>
      ) : null}
      {step.text ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {step.text.multiline ? (
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} aria-label={t("contrib.guide.ownWords")} placeholder={t("contrib.guide.ownWords")} {...(step.text.lang ? langAttrs(step.text.lang) : {})} className="cira-input flex-1 px-3 py-2" />
          ) : (
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label={t("contrib.guide.ownWords")} placeholder={t("contrib.guide.ownWords")} {...(step.text.lang ? langAttrs(step.text.lang) : {})} className="cira-input min-w-0 flex-1 px-3 py-2" />
          )}
          <Button type="submit" variant="secondary" disabled={!text.trim()} aria-label={t("contrib.guide.answer")}>
            <Icon name="send" size={20} className="flip-rtl" />
          </Button>
        </form>
      ) : null}
      {step.text?.optional ? (
        <button type="button" data-choice={SKIP} className="text-sm underline" onClick={() => onAnswer({ step: step.id, choice: SKIP })}>
          {t("contrib.guide.skip")}
        </button>
      ) : null}
    </div>
  );
}
