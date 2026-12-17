/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/art/icon";
import { OrderStep } from "@/components/studio/contrib/order-step";
import { ProposalView, canKeep } from "@/components/studio/contrib/proposal-view";
import { RecordStep } from "@/components/studio/contrib/record-step";
import { StepView, answerLabel } from "@/components/studio/contrib/step-view";
import { LANGUAGES, contributionAuthor, deviceLesson, deviceOrder, lessonsFor } from "@/components/studio/contrib/use-school";
import { Button, Spinner } from "@/components/ui/primitives";
import { contentIndex, findLessonEntry } from "@/content/registry";
import { myLessonHref, myLessons } from "@/content/overlay";
import type { Lesson } from "@/content/schema/lesson.schema";
import { levelFromKey } from "@/content/schema/levels";
import { useOverlay } from "@/content/use-overlay";
import { newContributionId } from "@/engine/contrib/build";
import { GUIDED_KINDS, buildContribution, nextStep, type Answer, type GuideContext, type GuidedKind, type Step } from "@/engine/contrib/guide";
import type { Contribution, ContributionAuthor } from "@/engine/contrib/schema";
import { describe } from "@/engine/contrib/describe";
import { targetOf } from "@/engine/contrib/apply";
import { useSettings } from "@/hooks/use-settings";
import { teacherCollectiveName } from "@/i18n/project-text";
import { useLocale, useT } from "@/i18n/provider";
import { langAttrs } from "@/i18n/language-display";
import { describeErrorLine, messageForCode } from "@/lib/errors";
import { proposeWithFallback } from "@/lib/llm/contribution-chain";
import { contributionFromProposal, type CatalogueEntry } from "@/lib/llm/contribution-from-model";
import { keepContribution, undoContribution } from "@/lib/storage/contrib-store";
import type { StudioStatus } from "@/lib/studio/protocol";

type Mode =
  | { kind: "menu" }
  | { kind: "guided"; flow: GuidedKind; answers: Answer[] }
  | { kind: "proposal"; contribution: Contribution; base?: Lesson; back: { flow: GuidedKind; answers: Answer[] } | null };

interface Line {
  from: "assistant" | "teacher";
  text: string;
  icon?: IconName;
}

const KIND_ICON: Record<GuidedKind | "lesson-new", IconName> = {
  "lesson-new": "plus",
  "lesson-edit": "pencil",
  translation: "globe",
  lexicon: "book",
  recording: "mic",
  curriculum: "path",
  game: "code",
  wish: "bulb",
};

const today = () => new Date().toISOString().slice(0, 10);

/**
 * The workshop's conversation for every kind of contribution. Without a model the teacher picks a
 * kind from a short menu and answers one question at a time, by tapping; with the teacher's own AI
 * or the server's, the teacher may simply write, and the model proposes a contribution that is
 * validated like everything else. Either way the plain summary and a live preview come first,
 * then "keep", "change" or "throw away"; a kept contribution can be undone.
 */
export function ContribChat({ status, language, onNewLesson }: { status: StudioStatus | null; language: string; onNewLesson: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { settings } = useSettings();
  const overlay = useOverlay();
  const [mode, setMode] = useState<Mode>({ kind: "menu" });
  const [lines, setLines] = useState<Line[]>([]);
  const [lesson, setLesson] = useState<Lesson | undefined>();
  const [order, setOrder] = useState<string[] | undefined>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [takes, setTakes] = useState<Record<string, string>>({});
  const [author, setAuthor] = useState<ContributionAuthor | null>(null);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[] | null>(null);
  const [kept, setKept] = useState<{ id: string; headline: string; href?: string; undone?: boolean } | null>(null);
  const [input, setInput] = useState("");
  const [pendingText, setPendingText] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const keptRef = useRef<HTMLDivElement>(null);

  const collective = teacherCollectiveName(t);
  const fallbackName = t("studio.defaultTeacher");
  useEffect(() => {
    contributionAuthor(fallbackName, collective)
      .then(setAuthor)
      .catch(() => setAuthor({ penName: fallbackName }));
  }, [settings?.contributorName, settings?.contribCollective, fallbackName, collective]);

  const guided = mode.kind === "guided" ? mode : null;
  const answerOf = (step: string) => guided?.answers.find((a) => a.step === step)?.choice;
  const wantLanguage = answerOf("language");
  const wantLevel = levelFromKey(answerOf("level") ?? "");
  const wantLesson = answerOf("lesson");
  const flow = guided?.flow;

  // Load the chosen lesson (with this device's changes) and, for an order, the level's order.
  useEffect(() => {
    if (!wantLanguage || !wantLesson || flow === "curriculum" || flow === "lexicon") return;
    let alive = true;
    deviceLesson(wantLanguage, wantLesson, overlay.kept).then((l) => {
      if (!alive) return;
      setLoadFailed(!l);
      setLesson(l ?? undefined);
    });
    return () => {
      alive = false;
    };
  }, [wantLanguage, wantLesson, flow, overlay.kept]);
  useEffect(() => {
    if (flow !== "curriculum" || !wantLanguage || !wantLevel) return;
    let alive = true;
    deviceOrder(wantLanguage, wantLevel, overlay.kept).then((o) => alive && setOrder(o));
    return () => {
      alive = false;
    };
  }, [flow, wantLanguage, wantLevel, overlay.kept]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [lines, mode, busy]);

  const ctx: GuideContext = {
    locale,
    languages: LANGUAGES,
    lessonsFor: (l, a) => lessonsFor(l, a, overlay.kept),
    lesson: lesson && (!wantLesson || lesson.id === wantLesson) ? lesson : undefined,
    order: flow === "curriculum" ? order : undefined,
  };
  const titles = Object.fromEntries([
    ...contentIndex.lessons.filter((e) => e.language === wantLanguage).map((e) => [e.id, e.title]),
    ...myLessons(overlay.kept).map((l) => [l.id, l.title]),
  ]);

  function reset(next: Mode = { kind: "menu" }) {
    setMode(next);
    setLesson(undefined);
    setOrder(undefined);
    setTakes({});
    setLoadFailed(false);
    setProblems(null);
  }

  function start(kind: GuidedKind | "lesson-new") {
    setKept(null);
    if (kind === "lesson-new") {
      onNewLesson();
      return;
    }
    const answers: Answer[] = kind === "wish" && pendingText ? [{ step: "what", text: pendingText }] : [];
    setPendingText(null);
    reset({ kind: "guided", flow: kind, answers });
  }

  function finish(flowKind: GuidedKind, answers: Answer[], extraTakes = takes) {
    if (!author) return;
    const built = buildContribution(flowKind, answers, ctx, { id: newContributionId(), createdAt: today(), author, t, takes: Object.entries(extraTakes).map(([slot, audioData]) => ({ slot, audioData })) });
    if (built.ok) {
      setProblems(null);
      setMode({ kind: "proposal", contribution: built.contribution, base: ctx.lesson, back: { flow: flowKind, answers } });
    } else {
      setProblems(built.errors);
      setMode({ kind: "guided", flow: flowKind, answers: answers.slice(0, -1) });
    }
  }

  function answer(a: Answer) {
    if (!guided) return;
    const answers = [...guided.answers.filter((x) => x.step !== a.step), a];
    if (nextStep(guided.flow, answers, ctx) === null) finish(guided.flow, answers);
    else setMode({ ...guided, answers });
  }

  async function keep(c: Contribution) {
    await keepContribution(c);
    const target = targetOf(c);
    const href =
      c.kind === "lesson-new"
        ? myLessonHref(locale, c.lesson)
        : target
          ? findLessonEntry(target.language, target.lessonId)
            ? `/${locale}/learn/${target.language}/${target.lessonId}`
            : myLessonHref(locale, { language: target.language, id: target.lessonId })
          : c.kind === "curriculum"
            ? `/${locale}/learn/${c.language}`
            : c.kind === "game"
              ? `/${locale}/game-maker`
              : undefined;
    setKept({ id: c.id, headline: describe(c, locale, mode.kind === "proposal" ? mode.base : undefined).headline, href });
    reset();
    requestAnimationFrame(() => keptRef.current?.focus());
  }

  async function send(text: string) {
    setLines((l) => [...l, { from: "teacher", text }]);
    setKept(null);
    const modelOn = (settings?.localAi && settings.localAi.mode !== "off") || (status?.studio === "open" && status.llm);
    if (!modelOn) {
      setPendingText(text);
      setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.noModel"), icon: "info" }]);
      reset();
      return;
    }
    setBusy(true);
    const catalogue: CatalogueEntry[] = [
      ...contentIndex.lessons.filter((e) => e.language === language).map((e) => ({ language: e.language, level: e.level, id: e.id, title: e.title.slice(0, 120) })),
      ...myLessons(overlay.kept).map((l) => ({ language: l.language, level: l.level, id: l.id, title: l.title.slice(0, 120) })),
    ];
    const messages = [...lines, { from: "teacher" as const, text }].map((l) => ({ role: l.from === "teacher" ? ("user" as const) : ("assistant" as const), content: l.text }));
    const deps = { local: settings?.localAi, serverLlm: status?.studio === "open" && !!status.llm, studioCode: settings?.studioCode };
    try {
      let focus = ctx.lesson;
      for (let round = 0; round < 2; round++) {
        const { result, notes } = await proposeWithFallback({ messages, uiLocale: locale, lesson: focus ?? null, catalogue }, deps);
        const noteLines = notes.map((n) => ({ from: "assistant" as const, text: t(n.key, n.reason ? { ...n.vars, message: messageForCode(n.reason.code, t, n.reason.vars) } : n.vars), icon: "info" as const }));
        setLines((l) => [...l, ...noteLines]);
        if (result.kind === "none") {
          setPendingText(text);
          setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.noModel"), icon: "info" }]);
          reset();
          return;
        }
        if (result.kind === "question") {
          setLines((l) => [...l, { from: "assistant", text: result.question }]);
          return;
        }
        if (result.kind === "error") {
          setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.modelFailed", { message: messageForCode(result.code, t) }), icon: "info" }]);
          reset();
          return;
        }
        if (!author) return;
        const knownLevel = result.proposal.kind === "curriculum" ? result.proposal : null;
        const from = contributionFromProposal(result.proposal, {
          lesson: focus,
          order: knownLevel ? await deviceOrder(knownLevel.language, knownLevel.level, overlay.kept) : undefined,
          known: knownLevel ? lessonsFor(knownLevel.language, knownLevel.level, overlay.kept).map((x) => x.id) : undefined,
          locale,
          id: newContributionId(),
          createdAt: today(),
          author,
          madeWith: result.provider === "server" ? "server-ai" : "local-ai",
        });
        if (from.kind === "need-lesson" || (from.kind === "intent" && from.intent === "recording" && from.target)) {
          const target = from.kind === "need-lesson" ? from.target : from.target!;
          const entry = findLessonEntry(target.language, target.lessonId) ?? myLessons(overlay.kept).find((l) => l.language === target.language && l.id === target.lessonId);
          const loaded = entry ? await deviceLesson(target.language, target.lessonId, overlay.kept) : null;
          if (!loaded) {
            setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.lessonMissing"), icon: "info" }]);
            return;
          }
          if (from.kind === "intent") {
            reset({ kind: "guided", flow: "recording", answers: [{ step: "language", choice: loaded.language }, { step: "lesson", choice: loaded.id }] });
            setLesson(loaded);
            return;
          }
          focus = loaded;
          continue;
        }
        if (from.kind === "intent") {
          setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.useBuilder"), icon: "plus" }]);
          onNewLesson();
          return;
        }
        if (from.kind === "error") {
          setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.modelInvalid"), icon: "info" }]);
          setProblems(from.errors);
          reset();
          return;
        }
        setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.proposed") }]);
        setMode({ kind: "proposal", contribution: from.contribution, base: focus, back: null });
        return;
      }
    } finally {
      setBusy(false);
    }
  }

  // The conversation so far in a guided flow: each question with the teacher's answer.
  const transcript: { question: string; answer: { text: string; lang?: string } }[] = [];
  let step: Step | null = null;
  if (guided) {
    for (let i = 0; i < guided.answers.length; i++) {
      const s = nextStep(guided.flow, guided.answers.slice(0, i), ctx);
      if (s && !s.wait) transcript.push({ question: t(s.questionKey, s.vars), answer: answerLabel(s, guided.answers[i], t) });
    }
    step = nextStep(guided.flow, guided.answers, ctx);
  }

  return (
    <section data-contrib-chat aria-labelledby="contrib-chat-title" className="cira-card space-y-3 rounded-card p-3">
      <h3 id="contrib-chat-title" className="flex items-center gap-2 font-bold">
        <Icon name="chat" size={22} /> {t("contrib.chat.title")}
      </h3>
      <div ref={listRef} className="max-h-[32rem] space-y-2 overflow-y-auto" aria-live="polite">
        <p className="chat-line-assistant flex items-start gap-2 rounded-xl px-3 py-2 text-sm">
          <Icon name="flame" className="h-6 w-6 shrink-0" /> <span>{t("contrib.chat.intro")}</span>
        </p>
        {lines.map((line, i) => (
          <p key={i} dir="auto" className={`flex max-w-[90%] items-start gap-2 whitespace-pre-wrap rounded-xl px-3 py-2 text-start text-sm ${line.from === "teacher" ? "chat-line-user ms-auto" : "chat-line-assistant"}`}>
            {line.icon ? <Icon name={line.icon} size={18} className="shrink-0" /> : null}
            <span>{line.text}</span>
          </p>
        ))}
        {guided ? (
          <>
            <p className="chat-line-assistant rounded-xl px-3 py-2 text-sm font-bold">{t(`contrib.start.${guided.flow}`)}</p>
            {transcript.map((x, i) => (
              <div key={i} className="space-y-1">
                <p className="chat-line-assistant max-w-[90%] rounded-xl px-3 py-2 text-sm">{x.question}</p>
                <p className="chat-line-user ms-auto w-fit max-w-[90%] rounded-xl px-3 py-2 text-sm" {...(x.answer.lang ? langAttrs(x.answer.lang) : { dir: "auto" as const })}>
                  {x.answer.text}
                </p>
              </div>
            ))}
            {step && !step.wait ? <p className="chat-line-assistant max-w-[90%] rounded-xl px-3 py-2 text-sm" data-question={step.id}>{t(step.questionKey, step.vars)}</p> : null}
          </>
        ) : null}
        {busy ? <Spinner label={t("studio.generating")} /> : null}
      </div>

      {problems ? (
        <ul className="rounded-xl bg-danger/10 p-3 text-sm text-danger-ink">
          {problems.slice(0, 6).map((p, i) => (
            <li key={i}>{describeErrorLine(p, t)}</li>
          ))}
        </ul>
      ) : null}

      {kept ? (
        <div ref={keptRef} tabIndex={-1} data-kept={kept.undone ? "undone" : "kept"} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--leaf)] p-3 text-sm">
          <Icon name={kept.undone ? "again" : "check"} size={20} />
          <span className="flex-1" dir="auto">
            {kept.undone ? t("contrib.kept.undone") : t("contrib.kept.done", { headline: kept.headline })}
          </span>
          {!kept.undone && kept.href ? (
            <a href={kept.href} className="font-bold underline">
              {t("contrib.kept.see")}
            </a>
          ) : null}
          {!kept.undone ? (
            <Button variant="ghost" onClick={() => void undoContribution(kept.id).then(() => setKept({ ...kept, undone: true }))}>
              <Icon name="again" size={18} /> {t("contrib.undo")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {mode.kind === "menu" ? (
        <div className="space-y-2">
          <p className="text-sm font-bold">{t("contrib.menu.question")}</p>
          <div role="group" aria-label={t("contrib.menu.question")} className="grid gap-2 sm:grid-cols-2">
            {(["lesson-new", ...GUIDED_KINDS] as const).map((kind) => (
              <button key={kind} type="button" data-kind={kind} onClick={() => start(kind)} className="cira-tile flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-start text-sm font-bold">
                <Icon name={KIND_ICON[kind]} size={22} className="shrink-0" /> {t(`contrib.menu.${kind}`)}
              </button>
            ))}
          </div>
          <p className="flex items-start gap-2 text-xs text-muted">
            <Icon name="info" size={16} className="shrink-0" /> {t("contrib.menu.honest")}
          </p>
        </div>
      ) : null}

      {guided && step ? (
        step.wait ? (
          loadFailed ? (
            <p className="text-sm text-danger-ink">{t("contrib.guide.loadFailed")}</p>
          ) : (
            <Spinner label={t("contrib.guide.loading")} />
          )
        ) : step.special === "order" && ctx.order ? (
          <OrderStep initial={ctx.order} titles={titles} language={wantLanguage ?? language} onDone={(o) => answer({ step: "order", text: JSON.stringify(o) })} />
        ) : step.special === "record" && ctx.lesson ? (
          <RecordStep lesson={ctx.lesson} takes={takes} onTake={(slot, data) => setTakes((x) => ({ ...x, [slot]: data }))} onDone={() => answer({ step: "record", choice: "done" })} />
        ) : (
          <StepView key={`${guided.flow}:${step.id}`} step={step} onAnswer={answer} />
        )
      ) : null}

      {guided ? (
        <div className="flex flex-wrap gap-2">
          {guided.answers.length > 0 ? (
            <Button variant="ghost" onClick={() => setMode({ ...guided, answers: guided.answers.slice(0, -1) })}>
              <Icon name="back" size={18} className="flip-rtl" /> {t("contrib.guide.back")}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => reset()}>
            <Icon name="close" size={18} /> {t("contrib.guide.cancel")}
          </Button>
        </div>
      ) : null}

      {mode.kind === "proposal" ? (
        <ProposalView
          contribution={mode.contribution}
          base={mode.base}
          titles={titles}
          actions={
            <>
              <Button data-action="keep" disabled={!canKeep(mode.contribution, mode.base)} onClick={() => void keep(mode.contribution)}>
                <Icon name="check" size={20} /> {t("contrib.keep")}
              </Button>
              <Button
                data-action="change"
                variant="ghost"
                onClick={() => {
                  if (mode.back) setMode({ kind: "guided", flow: mode.back.flow, answers: mode.back.answers.slice(0, -1) });
                  else {
                    setLines((l) => [...l, { from: "assistant", text: t("contrib.chat.sayChange") }]);
                    reset();
                  }
                }}
              >
                <Icon name="pencil" size={20} /> {t("contrib.change")}
              </Button>
              <Button data-action="discard" variant="ghost" onClick={() => reset()}>
                <Icon name="trash" size={20} /> {t("contrib.discard")}
              </Button>
            </>
          }
        />
      ) : null}

      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const text = input.trim();
          if (!text || busy) return;
          setInput("");
          void send(text);
        }}
      >
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={2} maxLength={4000} placeholder={t("contrib.chat.placeholder")} aria-label={t("contrib.chat.placeholder")} dir="auto" className="cira-input flex-1 px-3 py-2" />
        <Button type="submit" variant="secondary" disabled={busy || !input.trim()} aria-label={t("contrib.chat.send")}>
          <Icon name="send" size={20} className="flip-rtl" />
        </Button>
      </form>
    </section>
  );
}
