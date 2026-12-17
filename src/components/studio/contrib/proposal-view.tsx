/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/art/icon";
import { ContributionPreview, changedLesson } from "@/components/studio/contrib/previews";
import type { Lesson } from "@/content/schema/lesson.schema";
import { describe } from "@/engine/contrib/describe";
import type { Conflict } from "@/engine/contrib/apply";
import type { Contribution } from "@/engine/contrib/schema";
import { bookContributionTranslated } from "@/i18n/advertised";
import { useLocale, useT } from "@/i18n/provider";

/** The plain-language summary of a contribution, with the marks that matter (assistant-made, changed since). */
export function ContributionSummary({ contribution, base, conflict }: { contribution: Contribution; base?: Lesson; conflict?: Conflict }) {
  const t = useT();
  const locale = useLocale();
  const d = describe(contribution, locale, base);
  return (
    <div data-summary className="space-y-1">
      {contribution.kind === "book-new" && !bookContributionTranslated(locale) ? null : (
        <p className="text-xs font-bold uppercase tracking-wide text-muted">{t(`contrib.kind.${contribution.kind}`)}</p>
      )}
      <p className="font-bold" dir="auto">
        {d.headline}
      </p>
      <ul className="space-y-0.5 text-sm text-muted">
        {d.lines.map((line, i) => (
          <li key={i} dir="auto">
            {line}
          </li>
        ))}
      </ul>
      {conflict && conflict.kind !== "none" ? (
        <p data-conflict={conflict.kind} className="flex items-start gap-2 rounded-lg border border-[var(--sun)] p-2 text-sm">
          <Icon name="info" size={18} className="shrink-0" /> {t(conflict.kind === "changed" ? "contrib.conflict.changed" : "contrib.conflict.missing")}
        </p>
      ) : null}
    </div>
  );
}

/**
 * What the teacher sees before anything is kept: the summary in plain words, a live preview, and
 * three choices. Keep is refused (and says why) when the change does not apply.
 */
export function ProposalView({
  contribution,
  base,
  titles,
  conflict,
  actions,
}: {
  contribution: Contribution;
  base?: Lesson;
  titles?: Record<string, string>;
  conflict?: Conflict;
  actions: ReactNode;
}) {
  const t = useT();
  const changed = changedLesson(contribution, base);
  return (
    <section data-proposal={contribution.kind} aria-label={t("contrib.proposal.label")} className="cira-card space-y-3 rounded-card p-3">
      <ContributionSummary contribution={contribution} base={base} conflict={conflict} />
      <h4 className="text-sm font-bold text-muted">{t("contrib.proposal.preview")}</h4>
      <ContributionPreview contribution={contribution} base={base} titles={titles} />
      <div className="flex flex-wrap gap-2">{actions}</div>
      {changed && "errors" in changed ? <p className="text-sm text-muted">{t("contrib.proposal.cannotKeep")}</p> : null}
    </section>
  );
}

/** True when keeping is possible (the change applies to the lesson it names). */
export function canKeep(contribution: Contribution, base?: Lesson): boolean {
  const changed = changedLesson(contribution, base);
  return !(changed && "errors" in changed);
}
