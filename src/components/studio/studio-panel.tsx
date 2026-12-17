/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { useEffect, useState } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import { getLanguage } from "@/content/registry";
import { CardRecorderList } from "@/components/studio/card-recorder-list";
import { LessonLoom } from "@/components/studio/lesson-loom";
import { LessonPreview } from "@/components/studio/lesson-preview";
import { LexiconPanel } from "@/components/studio/lexicon-panel";
import { PublishSection } from "@/components/studio/publish-section";
import { StudioChat } from "@/components/studio/studio-chat";
import { StudioSetupForm } from "@/components/studio/studio-setup";
import { StudioStepper } from "@/components/studio/studio-stepper";
import { line, useStudioDraft } from "@/components/studio/use-studio-draft";
import { weaveLesson } from "@/engine/lesson-loom";
import { useSettings } from "@/hooks/use-settings";
import { useLocale, useT } from "@/i18n/provider";
import { describeError, describeErrorLine, messageForCode } from "@/lib/errors";
import { generateWithFallback } from "@/lib/llm/fallback-chain";
import { Icon } from "@/components/art/icon";
import { StudioAccess } from "@/components/studio/studio-access";
import { studioHeaders, type StudioStatus } from "@/lib/studio/protocol";
import { ContribChat } from "@/components/studio/contrib/contrib-chat";
import { KeepLesson } from "@/components/studio/contrib/keep-lesson";
import { MyChanges } from "@/components/studio/contrib/my-changes";

const OFFLINE_STATUS: StudioStatus = { studio: "not-configured", wrongCode: false, llm: false, github: false };

/**
 * The teachers' workshop (Kargeha Mamosteyan): setup, the offline lexicon, the chat with the
 * assistant, the lesson loom, a live preview, per-card recording and publishing. Used both in
 * the floating bubble (compact) and on the /studio page. State lives in useStudioDraft; lesson
 * generation goes through the fallback chain in lib/llm/fallback-chain.ts.
 */
export function StudioPanel({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const { settings, update } = useSettings();
  const { setup, setSetup, messages, setMessages, lesson, setLesson, savedAt, discard } = useStudioDraft();
  const [status, setStatus] = useState<StudioStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);

  const studioCode = settings?.studioCode;
  useEffect(() => {
    let active = true;
    fetch("/api/studio/status", { headers: studioHeaders(studioCode), cache: "no-store" })
      .then((r) => (r.ok ? r.json() : OFFLINE_STATUS))
      .then((s: StudioStatus) => active && setStatus(s))
      .catch(() => active && setStatus(OFFLINE_STATUS));
    return () => {
      active = false;
    };
  }, [studioCode]);

  const lang = getLanguage(setup.language);
  const dir = lang?.dir ?? "ltr";

  async function send(text: string) {
    const nextMessages = [...messages, line("user", text)];
    setMessages(nextMessages);
    setBusy(true);
    setErrors(null);
    try {
      const { result, notes } = await generateWithFallback(
        {
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          ...setup,
          contributorName: settings?.contributorName?.trim() || t("studio.defaultTeacher"),
          currentLesson: lesson,
          today: new Date().toISOString().slice(0, 10),
          uiLocale: locale,
        },
        text,
        { local: settings?.localAi, onProgress: setProgress, serverOpen: status?.studio === "open", studioCode, online: navigator.onLine },
      );
      const noteLines = notes.map((n) => line("assistant", t(n.key, n.reason ? { ...n.vars, message: messageForCode(n.reason.code, t, n.reason.vars) } : n.vars)));
      if (result.kind === "lesson") {
        setLesson(result.lesson);
        setMessages([...nextMessages, ...noteLines, line("assistant", `${result.lesson.title} — ${t("lessons.cards", { count: result.lesson.items.length })}`, "done")]);
      } else if (result.kind === "question") {
        setMessages([...nextMessages, ...noteLines, line("assistant", result.question)]);
      } else {
        const message =
          result.code === "structuredUnparsed"
            ? t(result.message === "device-unparsed" ? "studio.ai.hereUnparsed" : "studio.ai.offlineUnparsed")
            : messageForCode(result.code, t, result.vars);
        setErrors((result.errors ?? [message]).map((l) => describeErrorLine(l, t)));
        setMessages([...nextMessages, ...noteLines, line("assistant", message, "problem")]);
      }
    } catch (e) {
      setErrors([describeError(e, t)]);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function builtFromLexicon(built: Lesson) {
    setLesson(built);
    setSetup({ type: built.type, subject: built.subject });
    setMessages([...messages, line("assistant", t("studio.lexicon.built", { title: built.title }), "done")]);
    setErrors(null);
  }

  const loom = weaveLesson(lesson);
  const local = settings?.localAi;
  const aiLine =
    local?.mode === "endpoint"
      ? t("studio.ai.usingEndpoint", { model: local.model ?? "?" })
      : local?.mode === "webllm"
        ? t("studio.ai.usingWebllm", { model: local.webllmModel ?? "" })
        : status?.llm
          ? t("studio.ai.usingServer")
          : t("studio.ai.usingNone");
  const step = !lesson ? 0 : loom.recorded === 0 ? 1 : loom.recorded < loom.woven ? 2 : 3;

  const focusBuilder = () => {
    const box = document.getElementById("lesson-builder");
    box?.scrollIntoView({ behavior: "smooth", block: "start" });
    box?.querySelector("textarea")?.focus();
  };

  const chat = (
    <section id="lesson-builder" aria-label={t("contrib.builder.label")} className="flex scroll-mt-20 flex-col gap-3">
      <StudioStepper current={step} />
      <StudioSetupForm setup={setup} onChange={setSetup} />
      <LexiconPanel setup={setup} open={!lesson} contributorName={settings?.contributorName?.trim() || t("studio.defaultTeacher")} onBuilt={builtFromLexicon} onError={(lines) => setErrors(lines.map((l) => describeErrorLine(l, t)))} />
      <p className="console rounded-lg px-3 py-1.5 text-xs" aria-live="polite">
        {aiLine}
      </p>
      <StudioAccess status={status} onCode={(code) => void update({ studioCode: code })} />
      {status && !status.llm ? (
        <div className="console rounded-xl px-3 py-2 text-sm">
          <p className="font-sans text-foreground">{t("studio.offlineMode")}</p>
          <p className="mt-1 whitespace-pre-wrap text-xs" dir="ltr">
            {t(`studio.help.${setup.type}`)}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted">{t("studio.creativeNudge")}</p>
      )}
      <StudioChat
        setup={setup}
        messages={messages}
        lesson={lesson}
        busy={busy}
        progress={progress === null ? null : t("settings.ai.downloadProgress", { percent: Math.round(progress * 100) })}
        errors={errors}
        savedAt={savedAt}
        compact={compact}
        onSend={(text) => void send(text)}
        onApplyLesson={setLesson}
        onErrors={setErrors}
        onDiscard={() => {
          void discard();
          setErrors(null);
        }}
      />
    </section>
  );

  const preview = (
    <section className="space-y-4">
      <LessonLoom lesson={lesson} />
      <h3 className="font-bold">{t("studio.preview")}</h3>
      <LessonPreview lesson={lesson} />
      {lesson ? (
        <>
          <h3 className="font-bold">{t("studio.cards")}</h3>
          <CardRecorderList lesson={lesson} onChange={setLesson} dir={dir} lang={lang?.bcp47 ?? setup.language} />
          <KeepLesson lesson={lesson} />
          <PublishSection
            lesson={lesson}
            contributorName={settings?.contributorName ?? ""}
            onContributorName={(name) => void update({ contributorName: name })}
            githubConfigured={!!status?.github}
            studioCode={studioCode}
          />
        </>
      ) : null}
    </section>
  );

  const contributions = (
    <div className="space-y-4">
      <ContribChat status={status} language={setup.language} onNewLesson={focusBuilder} />
      <MyChanges status={status} studioCode={studioCode} />
    </div>
  );

  if (compact) {
    return (
      <div className="space-y-6">
        {contributions}
        {chat}
        {preview}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">{contributions}</div>
      <h3 className="flex items-center gap-2 text-xl font-bold">
        <Icon name="plus" size={24} /> {t("contrib.builder.title")}
      </h3>
      <div className="grid gap-6 lg:grid-cols-2">
        {chat}
        {preview}
      </div>
    </div>
  );
}
