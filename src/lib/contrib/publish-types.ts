/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Shared by the contributions publish route and its client: the request and answer shapes. */
import { z } from "zod";
import { contributionSchema } from "@/engine/contrib/schema";
export { oneLine } from "@/lib/github/package-lesson";

/** One request carries at most this many contributions. */
export const MAX_SENT_CONTRIBUTIONS = 50;

export const publishContributionsBodySchema = z.strictObject({
  contributions: z.array(contributionSchema).min(1).max(MAX_SENT_CONTRIBUTIONS),
  /** Honeypot: real clients always send an empty string. */
  website: z.literal(""),
  /** The teacher ticked "this record is permanent". */
  permanenceConsent: z.literal(true),
  /** DCO 1.1 + community relicensing permission (CONTRIBUTING.md), confirmed by the teacher. */
  contributionStatement: z.literal(true),
});
export type PublishContributionsBody = z.infer<typeof publishContributionsBodySchema>;

export interface PublishResultLike {
  prUrl: string;
  prNumber: number;
  branch: string;
}
