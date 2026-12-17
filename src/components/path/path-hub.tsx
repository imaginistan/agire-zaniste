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
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Icon } from "@/components/art/icon";
import { Button } from "@/components/ui/primitives";
import { languages } from "@/content/registry";
import { PATH_LIMITS, createPath, pathFromFile, pathProgress, type PathProblem } from "@/engine/guided-path";
import { useGuidedPaths } from "@/hooks/use-guided-paths";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { useLocale, useT } from "@/i18n/provider";

const PROBLEM_KEY: Record<PathProblem, string> = {
  empty: "path.problem.empty",
  "too-long": "path.problem.tooLong",
  full: "path.problem.full",
  "unknown-step": "path.problem.invalid",
  invalid: "path.problem.invalid",
};

/**
 * /path: the adult's list of learning paths on this device, a form to make a new one, and a way
 * to open a path file made on another device. Nothing here is sent anywhere.
 */
export function PathHub() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { paths, save } = useGuidedPaths();
  const { language: learned } = useLearnLanguage();
  const [title, setTitle] = useState("");
  const [learner, setLearner] = useState("");
  const [chosen, setChosen] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const language = chosen ?? learned ?? languages.find((l) => l.code === locale)?.code ?? languages[0].code;

  async function create(event: FormEvent) {
    event.preventDefault();
    const made = createPath({ title: title || t("path.defaultTitle"), learner, language }, Date.now());
    if (!made.ok) {
      setMessage(t(PROBLEM_KEY[made.reason], { max: PATH_LIMITS.title }));
      return;
    }
    await save(made.path);
    router.push(`/${locale}/path/${made.path.id}/edit`);
  }

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    let value: unknown;
    try {
      value = JSON.parse(await picked.text());
    } catch {
      value = undefined;
    }
    const path = pathFromFile(value, Date.now());
    if (!path) {
      setMessage(t("path.import.bad"));
      return;
    }
    await save(path);
    router.push(`/${locale}/path/${path.id}/edit`);
  }

  return (
    <div className="kok-path mx-auto max-w-xl" data-path-hub>
      <h1 className="kok-path-h1">
        <Icon name="path" size={32} /> {t("path.title")}
      </h1>
      <p className="text-muted mt-1">{t("path.lead")}</p>

      <h2 className="kok-sec-h mt-6">{t("path.yours")}</h2>
      {paths === null ? (
        <p className="text-muted" aria-busy="true">
          {t("common.loading")}
        </p>
      ) : paths.length === 0 ? (
        <p className="text-muted" data-path-empty>
          {t("path.none")}
        </p>
      ) : (
        <ul className="kok-rows">
          {paths.map((path) => {
            const progress = pathProgress(path);
            return (
              <li key={path.id} data-path={path.id}>
                <div className="kok-path-item">
                  <div className="kok-row-t">
                    <span className="kok-row-h" dir="auto">
                      {path.title}
                    </span>
                    <span className="kok-row-sub" dir="auto">
                      {path.learner ? `${t("path.for", { name: path.learner })} · ` : ""}
                      {t("path.progress", { done: progress.done, total: progress.total })}
                    </span>
                  </div>
                  <div className="kok-path-actions">
                    <Link href={`/${locale}/path/${path.id}`} className="kok-action" data-path-open>
                      <Icon name="play" size={20} /> {t("path.open")}
                    </Link>
                    <Link href={`/${locale}/path/${path.id}/edit`} className="kok-action" data-path-edit>
                      <Icon name="pencil" size={20} /> {t("path.edit")}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="kok-sec-h mt-8">{t("path.new")}</h2>
      <form onSubmit={create} className="kok-path-form" data-path-new>
        <label className="kok-path-field">
          <span>{t("path.name")}</span>
          <input className="cira-input min-h-11 px-3" value={title} maxLength={PATH_LIMITS.title} onChange={(e) => setTitle(e.target.value)} placeholder={t("path.defaultTitle")} data-path-name />
        </label>
        <label className="kok-path-field">
          <span>{t("path.forLabel")}</span>
          <input className="cira-input min-h-11 px-3" value={learner} maxLength={PATH_LIMITS.learner} onChange={(e) => setLearner(e.target.value)} aria-describedby="path-for-help" data-path-learner />
          <small id="path-for-help">{t("path.forHelp")}</small>
        </label>
        <label className="kok-path-field">
          <span>{t("path.language")}</span>
          <select className="cira-input min-h-11 px-3" value={language} onChange={(e) => setChosen(e.target.value)} data-path-language>
            {languages.map((l) => (
              <option key={l.code} value={l.code} lang={l.bcp47} dir={l.dir}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <div className="btn-row-plain">
          <Button type="submit" className="min-h-12" data-path-create>
            <Icon name="plus" size={20} /> {t("path.create")}
          </Button>
        </div>
      </form>

      <div className="mt-6">
        <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={openFile} aria-label={t("path.import")} data-path-import />
        <Button variant="ghost" className="min-h-12" onClick={() => file.current?.click()}>
          <Icon name="upload" size={20} /> {t("path.import")}
        </Button>
      </div>
      <p className="mt-3 min-h-6 text-sm" role="status" aria-live="polite" data-path-status>
        {message}
      </p>
    </div>
  );
}
