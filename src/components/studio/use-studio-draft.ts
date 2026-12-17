/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { Lesson, LessonType, Subject } from "@/content/schema/lesson.schema";
import type { Level } from "@/content/schema/levels";
import { languages } from "@/content/registry";
import { clearDraft, loadDraft, saveDraft, type ChatMessage } from "@/lib/storage/draft-store";

export interface StudioSetup {
  language: string;
  level: Level;
  type: LessonType;
  subject: Subject;
}

/**
 * The workshop's working state: the lesson draft, the chat and the lesson setup. Restored from
 * IndexedDB when the workshop opens and saved after every change, so a closed tab loses nothing.
 */
export function useStudioDraft() {
  const [setup, setSetupState] = useState<StudioSetup>({ language: languages[0]?.code ?? "", level: 1, type: "vocabulary", subject: "language" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    loadDraft()
      .then((draft) => {
        if (!draft) return;
        setMessages(draft.messages);
        setLesson(draft.lesson);
        if (draft.lesson) {
          const { language, level, type, subject } = draft.lesson;
          setSetupState({ language, level, type, subject });
        }
        setSavedAt(draft.updatedAt);
      })
      .finally(() => {
        loaded.current = true;
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    saveDraft({ lesson, messages })
      .then((d) => setSavedAt(d.updatedAt))
      .catch(() => undefined);
  }, [lesson, messages]);

  const setSetup = (patch: Partial<StudioSetup>) => setSetupState((prev) => ({ ...prev, ...patch }));

  async function discard() {
    await clearDraft();
    setLesson(null);
    setMessages([]);
  }

  return { setup, setSetup, messages, setMessages, lesson, setLesson, savedAt, discard };
}

/** One chat line, stamped now. */
export function line(role: ChatMessage["role"], content: string, mark?: ChatMessage["mark"]): ChatMessage {
  return { role, content, at: new Date().toISOString(), ...(mark ? { mark } : {}) };
}
