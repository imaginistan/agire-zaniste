/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { CreditRefusal } from "@/components/attribution/credit-refusal";
import { useEffect, useState } from "react";
import { Icon } from "@/components/art/icon";
import { ContributionPreview } from "@/components/studio/contrib/previews";
import { ContributionSummary, canKeep } from "@/components/studio/contrib/proposal-view";
import { deviceLesson, deviceOrder } from "@/components/studio/contrib/use-school";
import { Button } from "@/components/ui/primitives";
import type { Lesson } from "@/content/schema/lesson.schema";
import { useOverlay } from "@/content/use-overlay";
import { conflicts, curriculumKey, emptyState, lessonKey, targetOf, type Conflict } from "@/engine/contrib/apply";
import type { Contribution } from "@/engine/contrib/schema";
import { useT } from "@/i18n/provider";
import type { OpenedContributions } from "@/lib/contrib/package";
import { keepContribution } from "@/lib/storage/contrib-store";

type Opened = Extract<OpenedContributions, { ok: true }>;

/**
 * A package from another teacher, reviewed one contribution at a time in the same plain words and
 * previews as the teacher's own; each is kept or declined. Nothing is kept without a tap.
 */
export function ReviewPackage({ opened, onClose }: { opened: Opened; onClose: () => void }) {
  const t = useT();
  const overlay = useOverlay();
  const [bases, setBases] = useState<Record<string, { lesson?: Lesson; conflict: Conflict }>>({});
  const [decided, setDecided] = useState<Record<string, "kept" | "declined">>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      const out: Record<string, { lesson?: Lesson; conflict: Conflict }> = {};
      for (const c of opened.contributions) {
        const target = targetOf(c);
        if (target && c.kind !== "lesson-new") {
          const lesson = (await deviceLesson(target.language, target.lessonId, overlay.kept)) ?? undefined;
          const state = { ...emptyState(), lessons: lesson ? { [lessonKey(lesson.language, lesson.id)]: lesson } : {} };
          out[c.id] = { lesson, conflict: conflicts(state, c) };
        } else if (c.kind === "curriculum") {
          const order = await deviceOrder(c.language, c.level, overlay.kept);
          out[c.id] = { conflict: conflicts({ ...emptyState(), curricula: { [curriculumKey(c.language, c.level)]: order } }, c) };
        } else out[c.id] = { conflict: { kind: "none" } };
      }
      if (alive) setBases(out);
    })();
    return () => {
      alive = false;
    };
    // The bases are read once per package; later kept contributions must not reshuffle the review.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  async function keep(c: Contribution) {
    await keepContribution(c, "received");
    setDecided((d) => ({ ...d, [c.id]: "kept" }));
  }

  return (
    <section data-review aria-labelledby="review-title" className="space-y-3">
      <h4 id="review-title" className="flex items-center gap-2 font-bold">
        <Icon name="inbox" size={22} /> {t("contrib.review.title", { name: opened.penName, count: opened.contributions.length })}
      </h4>
      <p className="text-sm text-muted">
        {opened.signature === "valid" ? t("contrib.review.signed", { key: opened.signerFingerprint ?? "" }) : t("contrib.review.unsigned")}
      </p>
      {opened.rejected > 0 ? <p className="text-sm text-danger-ink">{t("contrib.review.rejected", { count: opened.rejected })}</p> : null}
      <CreditRefusal codes={opened.refusedCredits} />
      <ul className="space-y-3">
        {opened.contributions.map((c) => {
          const base = bases[c.id];
          const state = decided[c.id];
          return (
            <li key={c.id} data-review-item={c.id} className="cira-card space-y-2 rounded-card p-3">
              <ContributionSummary contribution={c} base={base?.lesson} conflict={base?.conflict} />
              <details>
                <summary className="cursor-pointer text-sm font-bold">{t("contrib.review.look")}</summary>
                <div className="mt-2">{base ? <ContributionPreview contribution={c} base={base.lesson} /> : null}</div>
              </details>
              {state ? (
                <p className="flex items-center gap-2 text-sm font-bold" data-decided={state}>
                  <Icon name={state === "kept" ? "check" : "close"} size={18} /> {t(state === "kept" ? "contrib.review.kept" : "contrib.review.declined")}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button data-action="keep" disabled={!base || !canKeep(c, base.lesson)} onClick={() => void keep(c)}>
                    <Icon name="check" size={20} /> {t("contrib.keep")}
                  </Button>
                  <Button data-action="decline" variant="ghost" onClick={() => setDecided((d) => ({ ...d, [c.id]: "declined" }))}>
                    <Icon name="close" size={20} /> {t("contrib.review.decline")}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Button variant="ghost" onClick={onClose}>
        {t("contrib.review.close")}
      </Button>
    </section>
  );
}
