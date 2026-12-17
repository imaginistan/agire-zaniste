/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useState } from "react";
import { Icon } from "@/components/art/icon";
import { contributionAuthor } from "@/components/studio/contrib/use-school";
import { Button } from "@/components/ui/primitives";
import { findLessonEntry } from "@/content/registry";
import { myLessonHref, myLessons } from "@/content/overlay";
import type { Lesson } from "@/content/schema/lesson.schema";
import { useOverlay } from "@/content/use-overlay";
import { newContributionId } from "@/engine/contrib/build";
import { parseContribution } from "@/engine/contrib/schema";
import { teacherCollectiveName } from "@/i18n/project-text";
import { useLocale, useT } from "@/i18n/provider";
import { describeErrorLine } from "@/lib/errors";
import { keepContribution, undoContribution } from "@/lib/storage/contrib-store";

/** A lesson id not taken by the shipped content or by the teacher's own lessons. */
function freeId(lesson: Lesson, taken: (id: string) => boolean): string {
  let id = lesson.id;
  for (let n = 2; taken(id); n++) id = `${lesson.id.slice(0, 58)}-${n}`;
  return id;
}

/**
 * Kind (a), a new lesson: the lesson builder's draft kept in the teacher's own school on this
 * device, at once playable from the lesson list (marked as theirs) and ready to hand on.
 */
export function KeepLesson({ lesson }: { lesson: Lesson }) {
  const t = useT();
  const locale = useLocale();
  const overlay = useOverlay();
  const [kept, setKept] = useState<{ id: string; href: string } | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);

  async function keep() {
    const mine = myLessons(overlay.kept);
    const id = freeId(lesson, (x) => !!findLessonEntry(lesson.language, x) || mine.some((l) => l.language === lesson.language && l.id === x));
    const author = await contributionAuthor(t("studio.defaultTeacher"), teacherCollectiveName(t));
    const parsed = parseContribution({ v: 1, id: newContributionId(), createdAt: new Date().toISOString().slice(0, 10), author, needsReview: lesson.needsReview, madeWith: "hand", kind: "lesson-new", lesson: { ...lesson, id } });
    if (!parsed.ok) return setErrors(parsed.errors);
    await keepContribution(parsed.contribution);
    setErrors(null);
    setKept({ id: parsed.contribution.id, href: myLessonHref(locale, { ...lesson, id }) });
  }

  return (
    <div data-keep-lesson className="cira-card space-y-2 rounded-card p-3">
      <p className="text-sm text-muted">{t("contrib.builder.keepHint")}</p>
      {kept ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Icon name="check" size={18} /> {t("contrib.builder.kept")}
          <a href={kept.href} className="font-bold underline">
            {t("contrib.kept.see")}
          </a>
          <Button variant="ghost" onClick={() => void undoContribution(kept.id).then(() => setKept(null))}>
            <Icon name="again" size={18} /> {t("contrib.undo")}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => void keep()}>
          <Icon name="bookmark" size={20} /> {t("contrib.builder.keep")}
        </Button>
      )}
      {errors ? <p className="text-sm text-danger-ink">{errors.slice(0, 3).map((e) => describeErrorLine(e, t)).join(" · ")}</p> : null}
    </div>
  );
}
