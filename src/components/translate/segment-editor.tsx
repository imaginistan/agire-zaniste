/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The current segment, large: the source, the translator's text, its flags (checked as they type),
 * matches from the project's memory, glossary terms of the sentence, and the actions. Typing is
 * kept in this component and handed to the project in steps (a pause, leaving the field, approving):
 * each step is one undo step. In second-reader mode the text is read only; the reader agrees or
 * comments.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/art/icon";
import { FlagList } from "@/components/translate/flag-list";
import { sourceAttrs } from "@/components/translate/lang";
import { Button } from "@/components/ui/primitives";
import { checkSegment, activeFlags, type CheckContext, type DoubtFlag } from "@/engine/translation/checks";
import { termsIn } from "@/engine/translation/glossary";
import type { MemoryMatch } from "@/engine/translation/memory";
import type { TranslationProject } from "@/engine/translation/project";
import type { Segment } from "@/engine/translation/segment";
import { reduceSegment, type SegmentEvent, type SegmentWork } from "@/engine/translation/state";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";

const COMMIT_AFTER_MS = 700;

export type EditorAction = "approve-next" | "next" | "previous" | "next-doubtful";

export interface SegmentEditorProps {
  project: TranslationProject;
  segment: Segment;
  index: number;
  work: SegmentWork;
  ctx: CheckContext;
  memory: MemoryMatch[];
  /** Applies events to this segment, in order, as one change. */
  onEvents: (events: SegmentEvent[]) => void;
  onAction: (action: EditorAction) => void;
  /** "This word is right": adds words to the project's own list. */
  onUseWords: (words: string[]) => void;
}

export function SegmentEditor({ project, segment, index, work, ctx, memory, onEvents, onAction, onUseWords }: SegmentEditorProps) {
  const t = useT();
  const reading = !!project.reader;
  /** What was typed and not yet handed to the project; null when the project has it all. */
  const [draft, setDraft] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const draftRef = useRef<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEventsRef = useRef(onEvents);
  const shown = draft ?? work.target;

  useEffect(() => {
    onEventsRef.current = onEvents;
  }, [onEvents]);

  // Leaving the segment hands over what was typed.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (draftRef.current !== null) onEventsRef.current([{ type: "type", text: draftRef.current }]);
    },
    [],
  );

  useEffect(() => {
    if (!reading) area.current?.focus({ preventScroll: true });
  }, [reading]);

  const commit = (extra: SegmentEvent[] = []) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const typed = draftRef.current;
    const events: SegmentEvent[] = typed !== null ? [{ type: "type", text: typed }] : [];
    draftRef.current = null;
    setDraft(null);
    if (events.length || extra.length) onEvents([...events, ...extra]);
  };

  const type = (text: string) => {
    draftRef.current = text;
    setDraft(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(), COMMIT_AFTER_MS);
  };

  const insert = (text: string) => {
    const el = area.current;
    const at = el ? el.selectionStart : shown.length;
    const end = el ? el.selectionEnd : at;
    const before = shown.slice(0, at);
    const space = before && !/\s$/.test(before) ? " " : "";
    type(before + space + text + shown.slice(end));
    el?.focus();
  };

  // Flags of the text as it is typed (the live text, the project's other work).
  const live = draft === null ? work : reduceSegment(work, { type: "type", text: draft });
  const flags = activeFlags(checkSegment(segment, live, ctx), live);
  const terms = termsIn(segment.source, project.glossary, project.sourceLanguage);

  const fix = (flag: DoubtFlag) => (flag.suggest ? insert(flag.suggest) : area.current?.focus());
  const dismiss = (flag: DoubtFlag) => commit([{ type: "dismiss", key: flag.key }]);

  const undo = () => {
    if (draftRef.current !== null) {
      if (timer.current) clearTimeout(timer.current);
      draftRef.current = null;
      setDraft(null);
      return;
    }
    onEvents([{ type: "undo" }]);
  };

  const keys = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      commit([{ type: "approve" }]);
      onAction("approve-next");
    } else if (e.altKey && e.shiftKey && e.code === "ArrowDown") {
      e.preventDefault();
      commit();
      onAction("next-doubtful");
    } else if (e.altKey && e.code === "ArrowDown") {
      e.preventDefault();
      commit();
      onAction("next");
    } else if (e.altKey && e.code === "ArrowUp") {
      e.preventDefault();
      commit();
      onAction("previous");
    }
  };

  const done = work.status === "approved" || work.status === "reviewed";
  return (
    <div className="cira-card space-y-3 rounded-card p-4" data-current-segment={segment.id} onKeyDown={keys}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>{t("translate.segment.number", { n: index + 1, total: project.segments.length })}</span>
        <span data-status={work.status}>{t(`translate.status.${(draft === null ? work : reduceSegment(work, { type: "type", text: draft })).status}`)}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <p className="whitespace-pre-wrap rounded-xl bg-surface p-3 text-lg text-start" {...sourceAttrs(project)} data-source>
          {segment.source}
        </p>
        {reading ? (
          <p className="whitespace-pre-wrap rounded-xl border border-border p-3 text-lg text-start" {...langAttrs(project.targetLanguage)} data-target-read>
            {work.target || t("translate.segment.empty")}
          </p>
        ) : (
          <textarea
            ref={area}
            value={shown}
            onChange={(e) => type(e.target.value)}
            onBlur={() => commit()}
            className="min-h-32 w-full rounded-xl border border-border bg-surface p-3 text-lg text-start"
            aria-label={t("translate.segment.yourText")}
            {...langAttrs(project.targetLanguage)}
            data-target
          />
        )}
      </div>

      <FlagList flags={flags} onFix={fix} onDismiss={dismiss} onUseWords={onUseWords} readOnly={reading} />

      {!reading && memory.length > 0 ? (
        <div className="space-y-1 text-sm" data-memory>
          <p className="font-bold">{t("translate.memory.title")}</p>
          {memory.map((m) => (
            <div key={m.entry.segmentId} className="flex flex-wrap items-center gap-2">
              <span className="text-muted">{m.exact ? t("translate.memory.exact") : t("translate.memory.close", { percent: m.score })}</span>
              <span {...langAttrs(project.targetLanguage)}>{m.entry.target}</span>
              <Button
                variant="ghost"
                className="px-3 py-1 text-sm"
                onClick={() => type(m.entry.target)}
              >
                {t("translate.memory.use")}
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      {!reading && terms.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-sm" data-glossary-suggestions>
          <span className="font-bold">{t("translate.glossary.inSentence")}</span>
          {terms.map((e) => (
            <Button key={e.source} variant="ghost" className="px-3 py-1 text-sm" onClick={() => insert(e.target)} data-term={e.target} title={e.note}>
              <span {...sourceAttrs(project)}>{e.source}</span> → <span {...langAttrs(project.targetLanguage)}>{e.target}</span>
            </Button>
          ))}
        </div>
      ) : null}

      {work.comments.length > 0 ? (
        <ul className="space-y-1 text-sm" data-comments>
          {work.comments.map((c, i) => (
            <li key={i} className="rounded-xl bg-surface px-3 py-2">
              <strong>{c.by || t("translate.reader.anonymous")}:</strong> <span dir="auto">{c.text}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {reading ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="success" disabled={work.status !== "approved"} onClick={() => onEvents([{ type: "review" }])} data-agree>
              <Icon name="check" size={18} /> {t("translate.reader.agree")}
            </Button>
            <Button variant="ghost" onClick={() => onAction("next")}>
              <Icon name="arrowDown" size={18} /> {t("translate.nav.next")}
            </Button>
          </div>
          {work.status === "reviewed" ? <p className="text-sm text-muted">{t("translate.reader.agreed")}</p> : null}
          {work.status !== "approved" && work.status !== "reviewed" ? <p className="text-sm text-muted">{t("translate.reader.notApproved")}</p> : null}
          <label className="block space-y-1 text-sm font-bold">
            <span>{t("translate.reader.comment")}</span>
            <textarea className="w-full rounded-xl border border-border bg-surface p-2" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} dir="auto" data-comment />
          </label>
          <Button
            variant="secondary"
            disabled={!comment.trim()}
            onClick={() => {
              onEvents([{ type: "comment", by: project.reader?.penName ?? "", text: comment.trim(), at: new Date().toISOString() }]);
              setComment("");
            }}
            data-add-comment
          >
            <Icon name="chat" size={18} /> {t("translate.reader.addComment")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {done ? (
            <Button variant="ghost" onClick={() => commit([{ type: "unapprove" }])} data-unapprove>
              <Icon name="edit" size={18} /> {t("translate.segment.unapprove")}
            </Button>
          ) : (
            <Button
              variant="success"
              disabled={!shown.trim()}
              onClick={() => {
                commit([{ type: "approve" }]);
                onAction("approve-next");
              }}
              data-approve
            >
              <Icon name="check" size={18} /> {t("translate.segment.approve")}
            </Button>
          )}
          <Button variant="ghost" onClick={undo} disabled={work.history.length === 0 && draft === null} data-undo>
            <Icon name="rotateLeft" size={18} /> {t("translate.segment.undo")}
          </Button>
        </div>
      )}
    </div>
  );
}
