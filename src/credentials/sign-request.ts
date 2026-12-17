/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * What a browser may send to /api/credentials/sign: the module (language and level) and the
 * salted fingerprint of the learner's name. Nothing else is accepted (strict object): the issuer,
 * the achievement text and the lesson list are the server's to write, and the name, the salt and
 * the scores stay on the device.
 *
 * The level travels under the field name `ageGroup`, as the module key it has always had ("3-6" is
 * level 1, "7-10" level 2, "11-15" level 3; src/content/schema/levels.ts). The Charter check pins
 * this request to exactly language, ageGroup and subjectId (scripts/lib/charter-run.ts), so the
 * wire shape is left as it was; the credential that comes back carries `ext:level` and no age.
 */
import { z } from "zod";
import { LEGACY_FOLDERS } from "@/content/schema/levels";
import { SUBJECT_ID_PATTERN } from "@/credentials/credential";

export const signRequestSchema = z.strictObject({
  language: z.string().max(32),
  ageGroup: z.enum(LEGACY_FOLDERS),
  subjectId: z.string().regex(SUBJECT_ID_PATTERN),
});
export type SignRequest = z.infer<typeof signRequestSchema>;
