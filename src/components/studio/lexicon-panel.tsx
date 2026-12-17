/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useState } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import { Icon } from "@/components/art/icon";
import type { StudioSetup } from "@/components/studio/use-studio-draft";
import { Button, Picture } from "@/components/ui/primitives";
import { LanguageTag } from "@/components/ui/language-tag";
import { langAttrs } from "@/i18n/language-display";
import { useLocale, useT } from "@/i18n/provider";
import { categoriesFor, lessonFromLexicon, needsExpert } from "@/lib/lexicon/lexicon";
import { MineMark } from "@/components/studio/overlay-mark";
import { overlayLexicon } from "@/content/overlay";
import { useOverlay } from "@/content/use-overlay";

/** "From the lexicon": builds a lesson from the offline word list, no network and no AI. */
export function LexiconPanel({
  setup,
  open,
  contributorName,
  onBuilt,
  onError,
}: {
  setup: StudioSetup;
  open: boolean;
  contributorName?: string;
  onBuilt: (lesson: Lesson) => void;
  onError: (errors: string[]) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [pick, setPick] = useState<string[]>(["colours"]);
  // The teacher's own word proposals: shown here as theirs and not yet reviewed; the shared list never changes.
  const proposals = overlayLexicon(useOverlay().contributions);
  const categories = categoriesFor(setup.language);
  const sort = setup.type === "sort";
  const draftTerms = categories
    .filter((c) => pick.includes(c.id))
    .flatMap((c) => c.concepts)
    .filter((c) => needsExpert(c, setup.language)).length;

  function build() {
    const result = lessonFromLexicon({ ...setup, categories: pick, contributorName, today: new Date().toISOString().slice(0, 10), uiLocale: locale });
    if (result.ok) onBuilt(result.lesson);
    else onError(result.errors);
  }

  return (
    <details className="cira-card p-3" open={open}>
      <summary className="cursor-pointer font-bold">
        <span className="inline-flex items-center gap-2">
          <Icon name="book" className="h-6 w-6" /> {t("studio.lexicon.title")}
        </span>
      </summary>
      <p className="mt-2 text-sm text-muted">{t(sort ? "studio.lexicon.hintSort" : "studio.lexicon.hint")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.map((c) => {
          const on = pick.includes(c.id);
          // The category name is help for the teacher: in the interface language when written,
          // otherwise in the lesson language (labelled), otherwise the first words themselves.
          const own = c.labels[locale];
          const name = own ?? c.label ?? c.concepts.slice(0, 3).map((w) => w.words[setup.language]).join(", ");
          const nameLang = own ? locale : setup.language;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => setPick((prev) => (on ? prev.filter((x) => x !== c.id) : sort ? [...prev, c.id].slice(-2) : [c.id]))}
              className={`cira-tile flex min-h-12 items-center gap-2 rounded-xl px-3 py-1 text-sm font-bold ${on ? "is-selected" : ""}`}
            >
              <Picture emoji={c.emoji} className="text-2xl" /> <span {...langAttrs(nameLang)}>{name}</span>
              {own ? null : <LanguageTag code={nameLang} />}
              <span className="font-mono text-xs text-muted">{c.concepts.length}</span>
            </button>
          );
        })}
      </div>
      {categories.length === 0 ? <p className="mt-2 text-sm text-muted">{t("studio.lexicon.none")}</p> : null}
      {draftTerms > 0 ? (
        <p className="mt-2 w-fit rounded-md border border-dashed border-border px-2 py-1 text-xs text-muted">{t("studio.lexicon.expertNote", { count: draftTerms })}</p>
      ) : null}
      {proposals.length > 0 ? (
        <div data-my-words className="mt-3 space-y-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
            {t("contrib.lexicon.mine")} <MineMark />
          </p>
          <ul className="flex flex-wrap gap-2">
            {proposals.map(({ id, proposal }) => (
              <li key={id} className="rounded-lg border border-dashed border-border px-2 py-1 text-sm">
                <span {...langAttrs(proposal.language)}>{proposal.action === "new-concept" ? proposal.words[proposal.language] : proposal.word}</span>{" "}
                <span className="text-xs text-muted">{t("contrib.preview.notReviewed")}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <Button variant="secondary" className="mt-3" disabled={pick.length === 0 || (sort && pick.length < 2)} onClick={build}>
        {t("studio.lexicon.build")}
      </Button>
    </details>
  );
}
