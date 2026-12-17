/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
/**
 * A lesson played on the device (received in a package, or made in the workshop) with the credits
 * it carries: lines under its pictures and "Where this comes from" after it. A lesson that left the
 * school carries the credits of its files in `provenance.parts`, so nothing is looked up here.
 */
import type { ReactNode } from "react";
import type { Lesson } from "@/content/schema/lesson.schema";
import { provenanceOf } from "@/content/schema/provenance.schema";
import { AttributionPanel } from "@/components/attribution/attribution";
import { PartCreditsProvider } from "@/components/attribution/credited-image";

export function CreditedLesson({ lesson, children }: { lesson: Lesson; children: ReactNode }) {
  const record = provenanceOf(lesson);
  if (!record) return <>{children}</>;
  return (
    <div className="space-y-6">
      <PartCreditsProvider parts={record.parts}>{children}</PartCreditsProvider>
      <AttributionPanel record={record} own={{ licence: lesson.license, name: lesson.contributor.name }} />
    </div>
  );
}
