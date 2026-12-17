/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The helper, as everywhere in the school: the teacher's own AI (Settings → teacher mode → "Your
 * own AI": an endpoint on their machine or a model in the browser), never required. Here it drafts
 * empty sentences and checks written ones (a back-translation and its own list of doubts), in small
 * batches shown as a queue that can be paused, survives a reload, and shows which batch failed.
 * Everything works with the helper off. The hook `useHelperRunner` sends one batch at a time.
 */
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { Icon } from "@/components/art/icon";
import type { Change } from "@/components/translate/use-project";
import { Button } from "@/components/ui/primitives";
import { applyHelperReply, failHelperBatch, planHelper, type TranslationProject } from "@/engine/translation/project";
import { clearQueue, nextBatch, pauseQueue, queueProgress, resumeQueue, retryBatch, retryFailed, startBatch, type Batch } from "@/engine/translation/queue";
import type { LocalAiConfig } from "@/lib/llm/local-ai";
import { helperFor, runBatch, type Complete } from "@/lib/llm/translation-helper";
import { codeOf, isErrorCode, messageForCode } from "@/lib/errors";
import { useLocale, useT } from "@/i18n/provider";

type ChangeFn = (fn: Change, chapters: number[] | "all") => void;

const chaptersOf = (project: TranslationProject, batch: Batch) => [...new Set(batch.segmentIds.map((id) => project.segments.find((s) => s.id === id)?.chapter ?? 0))];

/** The model call, or null when the translator has not set up their own AI. */
export function useHelper(config: LocalAiConfig | undefined): Complete | null {
  return useMemo(() => helperFor(config), [config]);
}

/** Sends the next waiting batch whenever the helper is on, the queue is not paused and nothing is running. */
export function useHelperRunner(project: TranslationProject | null, on: boolean, complete: Complete | null, change: ChangeFn) {
  const locale = useLocale();
  const running = useRef<string | null>(null);
  const queue = project?.queue;
  useEffect(() => {
    if (!project || !queue || !on || !complete || running.current) return;
    const batch = nextBatch(queue);
    if (!batch) return;
    running.current = batch.id;
    const sent = new Map(batch.segmentIds.map((id) => [id, project.work[id]?.target ?? ""]));
    const chapters = chaptersOf(project, batch);
    void Promise.resolve()
      .then(() => {
        change((p) => ({ ...p, queue: startBatch(p.queue, batch.id) }), []);
        return runBatch(project, batch, complete, locale);
      })
      .then(
        (reply) => change((p) => applyHelperReply(p, batch, reply, new Date().toISOString(), sent), chapters),
        (error: unknown) => change((p) => failHelperBatch(p, batch, codeOf(error), new Date().toISOString()), []),
      )
      .finally(() => {
        running.current = null;
      });
    // The project is read when a batch starts; only the queue decides when that is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue, on, complete, change, locale]);
}

export function HelperPanel({ project, on, setOn, complete, change }: { project: TranslationProject; on: boolean; setOn: (on: boolean) => void; complete: Complete | null; change: ChangeFn }) {
  const t = useT();
  const locale = useLocale();
  const progress = queueProgress(project.queue);
  const failed = project.queue.batches.filter((b) => b.state === "failed");
  const reading = !!project.reader;
  const plan = (job: "draft" | "check") => change((p) => planHelper(p, job, new Date().toISOString()), "all");

  return (
    <section className="cira-card space-y-3 rounded-card p-4" data-helper-panel>
      <h2 className="text-xl font-bold">{t("translate.helper.title")}</h2>
      <p className="rounded-xl border border-sun/60 p-3 text-sm" data-helper-warning>
        {t("translate.helper.warning")}
      </p>
      {!complete ? (
        <p className="text-sm" data-helper-none>
          {t("translate.helper.none")}{" "}
          <Link href={`/${locale}/settings`} className="font-bold underline">
            {t("translate.helper.settings")}
          </Link>
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} data-helper-on /> {t("translate.helper.switch")}
          </label>
          {on && !reading ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => plan("draft")}>
                <Icon name="sparkle" size={18} /> {t("translate.helper.draft")}
              </Button>
              <Button variant="secondary" onClick={() => plan("check")}>
                <Icon name="search" size={18} /> {t("translate.helper.check")}
              </Button>
            </div>
          ) : null}
        </>
      )}
      {progress.total > 0 ? (
        <div className="space-y-2" data-queue>
          <p className="text-sm">{t("translate.helper.queue", { done: progress.done, total: progress.total, waiting: progress.pending + progress.running, failed: progress.failed })}</p>
          {project.queue.paused ? <p className="text-sm font-bold">{t("translate.helper.paused")}</p> : null}
          <div className="flex flex-wrap gap-2">
            {project.queue.paused ? (
              <Button variant="ghost" onClick={() => change((p) => ({ ...p, queue: resumeQueue(p.queue) }), [])}>
                <Icon name="play" size={18} /> {t("translate.helper.resume")}
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => change((p) => ({ ...p, queue: pauseQueue(p.queue) }), [])} data-pause>
                <Icon name="pause" size={18} /> {t("translate.helper.pause")}
              </Button>
            )}
            {failed.length > 1 ? (
              <Button variant="ghost" onClick={() => change((p) => ({ ...p, queue: retryFailed(p.queue) }), [])}>
                <Icon name="again" size={18} /> {t("translate.helper.retryAll")}
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => change((p) => ({ ...p, queue: clearQueue() }), [])}>
              <Icon name="close" size={18} /> {t("translate.helper.clear")}
            </Button>
          </div>
          {failed.length ? (
            <ul className="space-y-1 text-sm">
              {failed.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2" data-failed-batch={b.id}>
                  <span>{t("translate.helper.failed", { count: b.segmentIds.length, reason: messageForCode(isErrorCode(b.error) ? b.error : undefined, t) })}</span>
                  <Button variant="ghost" className="px-3 py-1 text-sm" onClick={() => change((p) => ({ ...p, queue: retryBatch(p.queue, b.id) }), [])}>
                    {t("translate.helper.retry")}
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          {project.queue.batches.some((b) => (b.dropped ?? 0) > 0) ? <p className="text-sm text-muted">{t("translate.helper.dropped", { count: project.queue.batches.reduce((n, b) => n + (b.dropped ?? 0), 0) })}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
