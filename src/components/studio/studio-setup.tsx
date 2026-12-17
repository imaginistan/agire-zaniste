/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { LESSON_TYPES, SUBJECTS } from "@/content/schema/lesson.schema";
import { LEVELS, type Level } from "@/content/schema/levels";
import { languages } from "@/content/registry";
import { Icon } from "@/components/art/icon";
import { TYPE_ART } from "@/components/lessons/type-art";
import type { StudioSetup } from "@/components/studio/use-studio-draft";
import { useT } from "@/i18n/provider";

/** Content language, level, lesson type tiles and subject chips. */
export function StudioSetupForm({ setup, onChange }: { setup: StudioSetup; onChange: (patch: Partial<StudioSetup>) => void }) {
  const t = useT();
  return (
    <>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <label>
          <span className="block font-bold text-muted">{t("studio.language")}</span>
          <select value={setup.language} onChange={(e) => onChange({ language: e.target.value })} className="cira-input mt-1 w-full px-2 py-2">
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="block font-bold text-muted">{t("studio.level")}</span>
          <select value={setup.level} onChange={(e) => onChange({ level: Number(e.target.value) as Level })} className="cira-input mt-1 w-full px-2 py-2">
            {LEVELS.map((n) => (
              <option key={n} value={n}>
                {t(`level.${n}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-bold text-muted">{t("studio.type")}</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {LESSON_TYPES.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={setup.type === v}
              onClick={() => onChange({ type: v })}
              className={`cira-tile flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl p-1 text-xs font-bold ${setup.type === v ? "is-selected" : ""}`}
            >
              <Icon name={TYPE_ART[v]} className="h-8 w-8" />
              <span className="leading-tight">{t(`lessons.type.${v}`)}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-bold text-muted">{t("studio.subject")}</legend>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={setup.subject === v}
              onClick={() => onChange({ subject: v })}
              className={`min-h-10 rounded-full border-[1.5px] px-3 py-1 text-sm font-bold transition ${
                setup.subject === v ? "border-[var(--signal)] bg-[var(--panel-2)] text-success-ink shadow-[0_0_14px_-4px_var(--signal)]" : "border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {t(`subject.${v}`)}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
