/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import { getLanguage } from "@/content/registry";
import { Icon } from "@/components/art/icon";
import type { StudioSetup } from "@/components/studio/use-studio-draft";
import { Button, Spinner } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import { describeError, describeErrorLine } from "@/lib/errors";
import type { ChatMessage } from "@/lib/storage/draft-store";

/** The conversation with the assistant, the text box, and the draft tools (JSON edit, discard). */
export function StudioChat({
  setup,
  messages,
  lesson,
  busy,
  progress,
  errors,
  savedAt,
  compact,
  onSend,
  onApplyLesson,
  onErrors,
  onDiscard,
}: {
  setup: StudioSetup;
  messages: ChatMessage[];
  lesson: Lesson | null;
  busy: boolean;
  progress: string | null;
  errors: string[] | null;
  savedAt: string | null;
  compact: boolean;
  onSend: (text: string) => void;
  onApplyLesson: (lesson: Lesson) => void;
  onErrors: (errors: string[] | null) => void;
  onDiscard: () => void;
}) {
  const t = useT();
  const [input, setInput] = useState("");
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const language = getLanguage(setup.language);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy]);

  function submit() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    onSend(text);
  }

  function applyJson() {
    try {
      const parsed = parseLesson(JSON.parse(jsonText));
      if (!parsed.ok) return onErrors(parsed.errors.map((l) => describeErrorLine(l, t)));
      onApplyLesson(parsed.lesson);
      onErrors(null);
      setJsonMode(false);
    } catch (e) {
      onErrors([e instanceof SyntaxError ? t("error.jsonSyntax") : describeError(e, t)]);
    }
  }

  return (
    <>
      <div ref={listRef} className={`cira-card space-y-2 overflow-y-auto rounded-card p-3 ${compact ? "max-h-60" : "max-h-96 min-h-40"}`}>
        <p className="chat-line-assistant flex items-start gap-2 rounded-xl px-3 py-2 text-sm">
          <Icon name="flame" className="h-6 w-6 shrink-0" /> <span>{t("studio.assistantIntro")}</span>
        </p>
        {messages.map((m, i) => (
          <p key={i} dir="auto" data-mark={m.mark} className={`flex max-w-[90%] items-start gap-2 whitespace-pre-wrap rounded-xl px-3 py-2 text-start text-sm ${m.role === "user" ? "chat-line-user ms-auto" : "chat-line-assistant"}`}>
            {m.mark ? <Icon name={m.mark === "done" ? "check" : "info"} size={18} className="shrink-0" /> : null}
            <span>{m.content}</span>
          </p>
        ))}
        {busy ? <Spinner label={progress ?? t("studio.generating")} /> : null}
      </div>
      {errors ? (
        <ul className="rounded-xl bg-danger/10 p-3 text-sm text-danger-ink">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-end gap-2"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
          }}
          placeholder={t("studio.placeholder")}
          aria-label={t("studio.placeholder")}
          dir={language?.dir ?? "ltr"}
          lang={language?.bcp47 ?? setup.language}
          rows={compact ? 3 : 4}
          className="cira-input flex-1 px-3 py-2"
        />
        <Button type="submit" disabled={busy || !input.trim()}>
          {t("studio.send")}
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        {savedAt ? <span>{t("studio.draftSaved")}</span> : null}
        {lesson ? (
          <>
            <button
              type="button"
              className="underline"
              onClick={() => {
                setJsonText(JSON.stringify(lesson, null, 2));
                setJsonMode((m) => !m);
              }}
            >
              {t("studio.editJson")}
            </button>
            <button type="button" className="underline" onClick={onDiscard}>
              {t("studio.clearDraft")}
            </button>
          </>
        ) : null}
      </div>
      {jsonMode ? (
        <div className="space-y-2">
          <textarea value={jsonText} onChange={(e) => setJsonText(e.target.value)} rows={14} aria-label={t("studio.editJson")} className="console ltr-only w-full rounded-xl p-2 text-xs" />
          <Button variant="secondary" onClick={applyJson}>
            {t("studio.applyJson")}
          </Button>
        </div>
      ) : null}
    </>
  );
}
