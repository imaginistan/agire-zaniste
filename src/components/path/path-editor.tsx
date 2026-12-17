/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/art/icon";
import { StepPicture, stepTextAttrs } from "@/components/path/step-visual";
import { Picture, Button } from "@/components/ui/primitives";
import { getLanguage, languages } from "@/content/registry";
import {
  PATH_LIMITS,
  addStep,
  removeStep,
  shiftStep,
  stepResolver,
  toPathFile,
  updatePath,
  type GuidedPath,
  type PathCatalogue,
  type PathProblem,
  type PathResult,
  type StepInput,
} from "@/engine/guided-path";
import { useGuidedPaths } from "@/hooks/use-guided-paths";
import { pathLink } from "@/engine/path-link";
import { useLocale, useT } from "@/i18n/provider";
import { asciiFileName, saveBlob } from "@/lib/storage/save-blob";

const PROBLEM_KEY: Record<PathProblem, string> = {
  empty: "path.problem.empty",
  "too-long": "path.problem.tooLong",
  full: "path.problem.full",
  "unknown-step": "path.problem.invalid",
  invalid: "path.problem.invalid",
};

type Source = "lesson" | "book" | "video" | "task";
const SOURCES: Source[] = ["lesson", "book", "video", "task"];

/**
 * /path/<id>/edit: the adult's builder. The details of the path, its steps in order (move up,
 * move down, remove), and the lessons, books and films of the chosen language to add, or a task
 * of the adult's own. Everything is stored on this device as it is done.
 */
export function PathEditor({ id, catalogue }: { id: string; catalogue: PathCatalogue }) {
  const { paths, change, remove } = useGuidedPaths();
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
  return <Editor path={path} catalogue={catalogue} change={change} remove={remove} />;
}

function Editor({
  path,
  catalogue,
  change,
  remove,
}: {
  path: GuidedPath;
  catalogue: PathCatalogue;
  change: (id: string, edit: (path: GuidedPath) => GuidedPath | undefined) => Promise<GuidedPath | undefined>;
  remove: (id: string) => Promise<void>;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const resolve = useMemo(() => stepResolver(catalogue), [catalogue]);
  const [name, setName] = useState(path.title);
  const [learner, setLearner] = useState(path.learner ?? "");
  const [language, setLanguage] = useState(path.language);
  const [source, setSource] = useState<Source>("lesson");
  const [task, setTask] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [link, setLink] = useState("");
  const [linkNote, setLinkNote] = useState("");
  const linkField = useRef<HTMLInputElement>(null);
  const full = path.steps.length >= PATH_LIMITS.steps;
  const content = getLanguage(path.language);

  /** Runs an edit, stores it, and says what went wrong in words when it did not work. */
  async function apply(edit: (current: GuidedPath) => PathResult, done?: string): Promise<boolean> {
    let problem: PathProblem | undefined;
    const next = await change(path.id, (current) => {
      const result = edit(current);
      if (!result.ok) {
        problem = result.reason;
        return undefined;
      }
      return result.path;
    });
    setNotice(problem ? t(PROBLEM_KEY[problem], { max: PATH_LIMITS.steps }) : (done ?? ""));
    return Boolean(next);
  }

  const add = (input: StepInput, title: string) => apply((p) => addStep(p, input, Date.now()), t("path.added", { title }));

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    const saved = await apply((p) => updatePath(p, { title: name, learner, language }, Date.now()), t("path.saved"));
    if (saved) setName((n) => n.trim() || path.title);
  }

  async function addTask(event: FormEvent) {
    event.preventDefault();
    if (await add({ kind: "task", text: task }, task)) setTask("");
  }

  function exportFile() {
    const blob = new Blob([JSON.stringify(toPathFile(path), null, 2)], { type: "application/json" });
    saveBlob(blob, `${asciiFileName(path.title, "path")}.agir-path.json`);
    setNotice(t("path.exported"));
  }

  /** Puts the link on the clipboard; where that is not possible, shows it in a field to copy by hand. */
  async function copyLink() {
    const made = pathLink(toPathFile(path), window.location.origin, locale);
    if (!made.ok) {
      setLink("");
      setLinkNote(t("path.link.tooLong"));
      return;
    }
    try {
      await navigator.clipboard.writeText(made.url);
      setLink("");
      setLinkNote(t("path.link.copied"));
    } catch {
      setLink(made.url);
      setLinkNote(t("path.link.manual"));
      window.setTimeout(() => linkField.current?.select(), 0);
    }
  }

  async function deletePath() {
    await remove(path.id);
    router.push(`/${locale}/path`);
  }

  const lessons = catalogue.lessons.filter((l) => l.language === path.language);
  const books = catalogue.books.filter((b) => b.language === path.language);
  const attrs = content ? { lang: content.bcp47, dir: content.dir } : { dir: "auto" as const };

  return (
    <div className="kok-path mx-auto max-w-xl" data-path-editor={path.id}>
      <p>
        <Link href={`/${locale}/path`} className="kok-path-back">
          <Icon name="back" size={20} /> {t("path.all")}
        </Link>
      </p>
      <h1 className="kok-path-h1" dir="auto">
        {path.title}
      </h1>
      <p className="mt-3 flex flex-wrap gap-2">
        <Link href={`/${locale}/path/${path.id}`} className="kok-action" data-path-follow-link>
          <Icon name="play" size={20} /> {t("path.open")}
        </Link>
      </p>

      <h2 className="kok-sec-h mt-6">{t("path.steps")}</h2>
      {path.steps.length === 0 ? (
        <p className="text-muted" data-path-nosteps>
          {t("path.noSteps")}
        </p>
      ) : (
        <ol className="kok-rows" aria-label={t("path.steps")} data-path-steps>
          {path.steps.map((step, index) => {
            const view = resolve(step);
            const label = view.title;
            return (
              <li key={step.id} data-step={step.kind}>
                <div className="kok-step-row">
                  <span className="kok-step-pic">
                    <StepPicture step={step} view={view} size="small" />
                  </span>
                  <span className="kok-row-t">
                    <span className="kok-row-sub">
                      {index + 1}. {t(`path.kind.${step.kind}`)}
                      {step.doneAt !== undefined ? ` · ${t("path.doneMark")}` : ""}
                    </span>
                    <span className="kok-row-h" {...stepTextAttrs(step)}>
                      {label}
                    </span>
                    {view.found ? null : <span className="kok-row-note">{t("path.missing")}</span>}
                  </span>
                  <span className="kok-step-tools">
                    <button type="button" className="kok-icon-btn" disabled={index === 0} aria-label={t("path.moveUpFor", { title: label })} onClick={() => void apply((p) => shiftStep(p, step.id, -1, Date.now()))} data-step-up>
                      <Icon name="up" size={22} />
                    </button>
                    <button type="button" className="kok-icon-btn" disabled={index === path.steps.length - 1} aria-label={t("path.moveDownFor", { title: label })} onClick={() => void apply((p) => shiftStep(p, step.id, 1, Date.now()))} data-step-down>
                      <Icon name="down" size={22} />
                    </button>
                    <button type="button" className="kok-icon-btn" aria-label={t("path.removeFor", { title: label })} onClick={() => void apply((p) => removeStep(p, step.id, Date.now()), t("path.removed"))} data-step-remove>
                      <Icon name="trash" size={22} />
                    </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <h2 className="kok-sec-h mt-8">{t("path.add")}</h2>
      <div role="group" aria-label={t("path.add")} className="kok-path-tabs">
        {SOURCES.map((kind) => (
          <button key={kind} type="button" className="kok-tab" aria-pressed={source === kind} onClick={() => setSource(kind)} data-source={kind}>
            {t(`path.source.${kind}`)}
          </button>
        ))}
      </div>
      {full ? (
        <p className="mt-3 text-sm" data-path-full>
          {t("path.problem.full", { max: PATH_LIMITS.steps })}
        </p>
      ) : null}

      {source === "task" ? (
        <form onSubmit={addTask} className="kok-path-form mt-3" data-path-task-form>
          <label className="kok-path-field">
            <span>{t("path.taskLabel")}</span>
            <textarea className="cira-input min-h-24 px-3 py-2" rows={3} value={task} maxLength={PATH_LIMITS.task} onChange={(e) => setTask(e.target.value)} placeholder={t("path.taskHint")} dir="auto" data-path-task-text />
          </label>
          <div>
            <Button type="submit" className="min-h-12" disabled={full || task.trim() === ""} data-path-task-add>
              <Icon name="plus" size={20} /> {t("path.addButton")}
            </Button>
          </div>
        </form>
      ) : (
        <>
          {source !== "video" && content ? (
            <p className="mt-3 text-sm text-muted">
              {t("path.contentIn")} <span {...attrs}>{content.name}</span>
            </p>
          ) : null}
          <ul className="kok-rows mt-1" data-path-choices={source}>
            {source === "lesson"
              ? lessons.map((l) => (
                  <Choice key={l.id} title={l.title} attrs={attrs} disabled={full} onAdd={() => add({ kind: "lesson", language: l.language, ref: l.id }, l.title)} addLabel={t("path.addFor", { title: l.title })} addText={t("path.addButton")} testId={`lesson:${l.language}/${l.id}`} />
                ))
              : source === "book"
                ? books.map((b) => (
                    <Choice key={b.id} title={b.title} emoji={b.cover} attrs={attrs} disabled={full} onAdd={() => add({ kind: "book", language: b.language, ref: b.id }, b.title)} addLabel={t("path.addFor", { title: b.title })} addText={t("path.addButton")} testId={`book:${b.language}/${b.id}`} />
                  ))
                : catalogue.videos.map((v) => (
                    <Choice key={v.id} title={v.title} emoji={v.poster} attrs={{ dir: "auto" }} disabled={full} onAdd={() => add({ kind: "video", ref: v.id }, v.title)} addLabel={t("path.addFor", { title: v.title })} addText={t("path.addButton")} testId={`video:${v.id}`} />
                  ))}
          </ul>
          {(source === "lesson" && lessons.length === 0) || (source === "book" && books.length === 0) || (source === "video" && catalogue.videos.length === 0) ? (
            <p className="mt-2 text-muted" data-path-nochoice>
              {t("path.noContent")}
            </p>
          ) : null}
        </>
      )}
      <p className="mt-3 min-h-6 text-sm" role="status" aria-live="polite" data-path-status>
        {notice}
      </p>

      <h2 className="kok-sec-h mt-8">{t("path.details")}</h2>
      <form onSubmit={saveDetails} className="kok-path-form" data-path-details>
        <label className="kok-path-field">
          <span>{t("path.name")}</span>
          <input className="cira-input min-h-11 px-3" value={name} maxLength={PATH_LIMITS.title} onChange={(e) => setName(e.target.value)} dir="auto" data-path-name />
        </label>
        <label className="kok-path-field">
          <span>{t("path.forLabel")}</span>
          <input className="cira-input min-h-11 px-3" value={learner} maxLength={PATH_LIMITS.learner} onChange={(e) => setLearner(e.target.value)} aria-describedby="path-for-help" dir="auto" data-path-learner />
          <small id="path-for-help">{t("path.forHelp")}</small>
        </label>
        <label className="kok-path-field">
          <span>{t("path.language")}</span>
          <select className="cira-input min-h-11 px-3" value={language} onChange={(e) => setLanguage(e.target.value)} data-path-language>
            {languages.map((l) => (
              <option key={l.code} value={l.code} lang={l.bcp47} dir={l.dir}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <Button type="submit" className="min-h-12" data-path-save>
            <Icon name="check" size={20} /> {t("common.save")}
          </Button>
        </div>
      </form>

      <h2 className="kok-sec-h mt-8">{t("path.more")}</h2>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" className="min-h-12" onClick={exportFile} data-path-export>
          <Icon name="download" size={20} /> {t("path.export")}
        </Button>
        <Button variant="ghost" className="min-h-12" onClick={() => void copyLink()} data-path-copy-link>
          <Icon name="share" size={20} /> {t("path.link.copy")}
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted">{t("path.exportHelp")}</p>
      <p className="mt-1 text-sm text-muted">{t("path.link.help")}</p>
      {link ? (
        <input ref={linkField} readOnly value={link} className="cira-input ltr-only mt-2 min-h-11 w-full px-3 font-mono text-xs" aria-label={t("path.link.field")} onFocus={(e) => e.target.select()} data-path-link-field />
      ) : null}
      <p className="mt-2 min-h-6 text-sm" role="status" aria-live="polite" data-path-link-status>
        {linkNote}
      </p>

      <div className="mt-6">
        {confirmDelete ? (
          <div role="alertdialog" aria-labelledby="path-del-q" className="kok-inset" data-path-delete-confirm>
            <p id="path-del-q" dir="auto">
              {t("path.deleteConfirm", { title: path.title })}
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button variant="danger" className="min-h-12" onClick={() => void deletePath()} data-path-delete-yes>
                <Icon name="trash" size={20} /> {t("path.deleteYes")}
              </Button>
              <Button variant="ghost" className="min-h-12" onClick={() => setConfirmDelete(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" className="min-h-12" onClick={() => setConfirmDelete(true)} data-path-delete>
            <Icon name="trash" size={20} /> {t("path.delete")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Choice({
  title,
  emoji,
  attrs,
  disabled,
  onAdd,
  addLabel,
  addText,
  testId,
}: {
  title: string;
  emoji?: string;
  attrs: { lang?: string; dir: "ltr" | "rtl" | "auto" };
  disabled: boolean;
  onAdd: () => void;
  addLabel: string;
  addText: string;
  testId: string;
}) {
  return (
    <li data-choice={testId}>
      <div className="kok-step-row">
        <span className="kok-step-pic">{emoji ? <Picture emoji={emoji} className="text-3xl" /> : <Icon name="cap" size={28} />}</span>
        <span className="kok-row-t">
          <span className="kok-row-h" {...attrs}>
            {title}
          </span>
        </span>
        <button type="button" className="kok-action" disabled={disabled} aria-label={addLabel} onClick={onAdd} data-choice-add>
          <Icon name="plus" size={20} /> {addText}
        </button>
      </div>
    </li>
  );
}
