/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/art/icon";
import { StepPicture, stepTextAttrs } from "@/components/path/step-visual";
import { Button } from "@/components/ui/primitives";
import { markStep, nextOpenStep, pathProgress, resetPath, stepHref, stepResolver, type GuidedPath, type PathCatalogue } from "@/engine/guided-path";
import { useGuidedPaths } from "@/hooks/use-guided-paths";
import { useLocale, useT } from "@/i18n/provider";

/**
 * /path/<id>: the learner's screen. One calm page: the step to do now, large, with one control to
 * open it and one to say it is done, and under it the steps with a mark on those that are done.
 * When every step is done the page says so quietly: no sound, no points, nothing moves.
 */
export function PathFollow({ id, catalogue }: { id: string; catalogue: PathCatalogue }) {
  const { paths, change } = useGuidedPaths();
  const t = useT();
  const locale = useLocale();
  const path = paths === null ? null : (paths.find((p) => p.id === id) ?? undefined);
  if (path === null) {
    return (
      <p className="text-muted" aria-busy="true">
        {t("common.loading")}
      </p>
    );
  }
  if (path === undefined) {
    return (
      <div className="kok-path mx-auto max-w-xl" data-path-missing>
        <h1 className="kok-path-h1">{t("path.notFound")}</h1>
        <p className="text-muted mt-2">{t("path.notFoundSub")}</p>
        <p className="mt-4">
          <Link href={`/${locale}/path`} className="kok-action">
            <Icon name="back" size={20} /> {t("path.all")}
          </Link>
        </p>
      </div>
    );
  }
  return <Follow path={path} catalogue={catalogue} change={change} />;
}

function Follow({
  path,
  catalogue,
  change,
}: {
  path: GuidedPath;
  catalogue: PathCatalogue;
  change: (id: string, edit: (path: GuidedPath) => GuidedPath | undefined) => Promise<GuidedPath | undefined>;
}) {
  const t = useT();
  const locale = useLocale();
  const resolve = useMemo(() => stepResolver(catalogue), [catalogue]);
  const current = nextOpenStep(path);
  const progress = pathProgress(path);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const [announce, setAnnounce] = useState("");

  // After a step is marked, the screen moves on and focus goes to the new step, so a keyboard or a
  // screen reader follows the change instead of being left on a control that has gone.
  const currentId = current?.id;
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [currentId]);

  const mark = async (stepId: string, done: boolean) => {
    moved.current = true;
    const next = await change(path.id, (p) => {
      const result = markStep(p, stepId, done, Date.now());
      return result.ok ? result.path : undefined;
    });
    if (next) {
      const upcoming = nextOpenStep(next);
      setAnnounce(upcoming ? t("path.nowStep", { title: resolve(upcoming).title }) : t("path.end"));
    }
  };

  const restart = async () => {
    moved.current = true;
    await change(path.id, (p) => resetPath(p, Date.now()));
    setAnnounce("");
  };

  const view = current ? resolve(current) : undefined;
  const href = current && view?.found ? stepHref(current, locale) : undefined;

  return (
    <div className="kok-path kok-follow mx-auto max-w-xl" data-path-follow={path.id}>
      <p className="kok-follow-for" dir="auto">
        {path.learner ? t("path.for", { name: path.learner }) : t("path.title")}
      </p>
      <h1 className="kok-path-h1" dir="auto">
        {path.title}
      </h1>

      {path.steps.length === 0 ? (
        <div className="kok-follow-card" data-path-nosteps>
          <p>{t("path.noSteps")}</p>
          <p className="mt-4">
            <Link href={`/${locale}/path/${path.id}/edit`} className="kok-action">
              <Icon name="pencil" size={20} /> {t("path.edit")}
            </Link>
          </p>
        </div>
      ) : current && view ? (
        <section className="kok-follow-card" aria-labelledby="path-now" data-path-current={current.kind}>
          <p className="kok-follow-kind">
            {t("path.now")} · {t(`path.kind.${current.kind}`)}
          </p>
          <div className="kok-follow-pic">
            <StepPicture step={current} view={view} size="large" />
          </div>
          <h2 id="path-now" ref={heading} tabIndex={-1} className="kok-follow-title" {...stepTextAttrs(current)}>
            {view.title}
          </h2>
          {view.found ? null : <p className="kok-row-note">{t("path.missing")}</p>}
          <div className="kok-follow-controls">
            {href ? (
              <Link href={href} className="kok-big kok-big-primary" data-path-open-step>
                <Icon name="play" size={26} /> {t("path.openStep")}
              </Link>
            ) : null}
            <button type="button" className={`kok-big${href ? "" : " kok-big-primary"}`} onClick={() => void mark(current.id, true)} data-path-done>
              <Icon name="check" size={26} /> {t("path.done")}
            </button>
          </div>
        </section>
      ) : (
        <section className="kok-follow-card kok-follow-end" aria-labelledby="path-end" data-path-complete>
          <div className="kok-follow-pic">
            <Icon name="tree" size={56} />
          </div>
          <h2 id="path-end" ref={heading} tabIndex={-1} className="kok-follow-title">
            {t("path.end")}
          </h2>
          <p className="text-muted">{t("path.endSub")}</p>
          <div className="kok-follow-controls">
            <Button variant="ghost" className="min-h-12" onClick={() => void restart()} data-path-restart>
              <Icon name="again" size={20} /> {t("path.again")}
            </Button>
          </div>
        </section>
      )}

      <p className="sr-only" role="status" aria-live="polite" data-path-announce>
        {announce}
      </p>

      {path.steps.length > 0 ? (
        <>
          <h2 className="kok-sec-h mt-8">
            {t("path.steps")} <span className="kok-follow-count">{t("path.progress", { done: progress.done, total: progress.total })}</span>
          </h2>
          <ol className="kok-rows" aria-label={t("path.steps")} data-path-steps>
            {path.steps.map((step) => {
              const v = resolve(step);
              const done = step.doneAt !== undefined;
              const isCurrent = step.id === current?.id;
              const link = v.found ? stepHref(step, locale) : undefined;
              return (
                <li key={step.id} data-step={step.kind} data-done={done ? "true" : "false"} aria-current={isCurrent ? "step" : undefined}>
                  <div className="kok-step-row">
                    <span className={`kok-step-mark${done ? " is-done" : ""}`} aria-hidden="true">
                      {done ? <Icon name="check" size={22} /> : null}
                    </span>
                    <span className="kok-row-t">
                      <span className={`kok-row-h${isCurrent ? " is-now" : ""}`} {...stepTextAttrs(step)}>
                        {link ? (
                          <Link href={link} className="kok-plain-link">
                            {v.title}
                          </Link>
                        ) : (
                          v.title
                        )}
                      </span>
                      <span className="kok-row-sub">
                        {t(`path.kind.${step.kind}`)}
                        {done ? ` · ${t("path.doneMark")}` : ""}
                      </span>
                    </span>
                    {done ? (
                      <button type="button" className="kok-icon-btn" aria-label={t("path.undoFor", { title: v.title })} onClick={() => void mark(step.id, false)} data-step-undo>
                        <Icon name="again" size={22} />
                      </button>
                    ) : (
                      <span aria-hidden="true" />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      ) : null}

      <p className="mt-8">
        <Link href={`/${locale}/path/${path.id}/edit`} className="kok-path-back" data-path-edit-link>
          <Icon name="pencil" size={18} /> {t("path.edit")}
        </Link>
      </p>
    </div>
  );
}
