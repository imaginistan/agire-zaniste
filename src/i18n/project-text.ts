/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { project } from "@config/project";
import type { Translate } from "@/i18n/messages";

/** The one-line description of the project in the interface language (a deployment may override it). */
export function projectTagline(t: Translate): string {
  return project.taglineOverride ?? t("project.tagline");
}

/** The name of the anonymous teacher collective as the interface shows it. */
export function teacherCollectiveName(t: Translate): string {
  return project.teacherCollectiveOverride ?? t("project.teacherCollective", { name: project.name });
}
