/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { project } from "@config/project";
import { INK } from "@/engine/kok/ink";
import { useSettings } from "@/hooks/use-settings";
import { LanguageSelect, LearnLanguageSelect } from "@/components/ui/language-select";
import { ScriptSelect } from "@/components/ui/script-select";
import { creditsAdvertised } from "@/i18n/advertised";
import type { UiLocale } from "@/i18n/config";
import { isTranslated } from "@/i18n/messages";
import { useT } from "@/i18n/provider";

const CHEV = '<path d="M9 5.5 15.5 12 9 18.5"/>';

function Ink({ svg }: { svg: string }) {
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/**
 * The one Menu of the shell (docs/DECISIONS.md #74). It is the single button in the top bar next to
 * the school's mark, and it holds what the top bar and the footer used to hold: the screen language
 * and the language being learned (one select each), the script choice where a language has two, the
 * pen name and the ways to the learning record, the settings, the charter and the credits, and the
 * founders' attribution line, so the attribution is one tap from every page.
 *
 * A modal dialog: the button carries aria-expanded and aria-controls, the focus moves into the panel,
 * Escape and a tap on the dim area close it and give the focus back to the button. Nothing moves in it,
 * so there is no motion to reduce. No account, nothing sent.
 */
export function ShellMenu({ locale }: { locale: UiLocale }) {
  const t = useT();
  const { settings, update } = useSettings();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const penName = draft ?? settings?.contributorName ?? "";
  // The learning record is named only where its words are translated; the level certificate otherwise.
  const record = isTranslated(locale, "record.") ? `/${locale}/record` : `/${locale}/diploma`;

  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const save = () => {
    if (draft === null) return;
    void update({ contributorName: draft.trim().slice(0, 80) });
    setDraft(null);
  };

  const close = () => {
    save();
    setOpen(false);
  };

  const row = (href: string, label: string, hint: string, data: string) => (
    <Link className="rowlink" href={href} onClick={close} data-menu-link={data}>
      <span>
        {label}
        <small>{hint}</small>
      </span>
      <Ink svg={INK.icon("chev", CHEV, "chev")} />
    </Link>
  );

  return (
    <>
      <button
        ref={button}
        type="button"
        className="menu-btn"
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        data-shell-menu=""
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="22" height="22">
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
        <span>{t("menu.title")}</span>
      </button>
      <dialog
        ref={sheet}
        id={id}
        className="kok lang-sheet profile-sheet menu-sheet"
        aria-labelledby={`${id}-h`}
        data-menu-sheet=""
        onClose={() => {
          save();
          setOpen(false);
          button.current?.focus();
        }}
        onClick={(event) => {
          // A tap on the dimmed area (the dialog element itself, outside its content) closes it.
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="menu-in">
          <div className="lang-sheet-head">
            <h2 id={`${id}-h`}>{t("menu.title")}</h2>
            <button
              type="button"
              className="lang-sheet-x"
              onClick={close}
              aria-label={t("common.close")}
              data-menu-close=""
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="22" height="22">
                <path
                  d="M6 6 L18 18 M18 6 L6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <LanguageSelect locale={locale} />
          <LearnLanguageSelect locale={locale} />
          <ScriptSelect locale={locale} />
          <div className="profile-head">
            <span className="sig-big" aria-hidden="true">
              <Ink svg={INK.sig(penName.trim() || "kok")} />
            </span>
            <div className="field">
              <label htmlFor={`${id}-name`}>{t("kok.profile.penName")}</label>
              <input
                id={`${id}-name`}
                type="text"
                autoComplete="off"
                maxLength={80}
                value={penName}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={save}
                data-profile-pen-name=""
                aria-describedby={`${id}-help`}
              />
              <span className="help" id={`${id}-help`}>
                {t("kok.profile.penNameHint")}
              </span>
            </div>
          </div>
          <nav aria-labelledby={`${id}-h`}>
            {row(record, t("kok.profile.record"), t("kok.profile.recordHint"), "record")}
            {row(`/${locale}/settings`, t("settings.title"), t("kok.profile.settingsHint"), "settings")}
            {row(`/${locale}/about`, t("kok.charter"), t("kok.profile.charterHint"), "charter")}
            {creditsAdvertised(locale)
              ? row(`/${locale}/credits`, t("credits.title"), t("menu.creditsHint"), "credits")
              : null}
          </nav>
          <p className="menu-credit" data-menu-attribution="">
            {project.name} · {t("diploma.founded", { name: project.founderName })} · {project.codeLicense}
          </p>
        </div>
      </dialog>
    </>
  );
}
