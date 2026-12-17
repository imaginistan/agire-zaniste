/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { Icon, type IconName } from "@/components/art/icon";
import { Picture } from "@/components/ui/primitives";
import { getLanguage } from "@/content/registry";
import type { PathStep, StepKind, StepView } from "@/engine/guided-path";

/** The icon that stands for a kind of step when the content has no picture of its own. */
export const KIND_ICON: Record<StepKind, IconName> = { lesson: "cap", book: "book", video: "tv", task: "tree" };

/** The picture of a step: the content's emoji when it has one, otherwise the kind's icon. */
export function StepPicture({ step, view, size }: { step: PathStep; view: StepView; size: "small" | "large" }) {
  if (view.emoji && view.found) return <Picture emoji={view.emoji} className={size === "large" ? "text-7xl" : "text-3xl"} />;
  return <Icon name={KIND_ICON[step.kind]} size={size === "large" ? 56 : 28} />;
}

/** The language and direction of a step's own words (a lesson or book title), so mixed scripts read correctly. */
export function stepTextAttrs(step: PathStep): { lang?: string; dir: "ltr" | "rtl" | "auto" } {
  if (step.kind === "lesson" || step.kind === "book") {
    const language = getLanguage(step.language);
    if (language) return { lang: language.bcp47, dir: language.dir };
  }
  return { dir: "auto" };
}
