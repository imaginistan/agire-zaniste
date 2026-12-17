/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Builds an Open Badges 3.0 credential for a completed module. The learner's name never enters
 * the credential: only a salted SHA-256 fingerprint does. Since format 2 the salt is not in the
 * credential either: it stays on the device with the diploma (DiplomaPayload.salt), so whoever
 * signs or stores the credential cannot test guessed names against the fingerprint.
 *
 * The achievement (name, description, criteria, alignment) is built from the curriculum, never
 * from free text: on the server when it signs, and in the browser for an unsigned local diploma.
 */
import { project } from "@config/project";
import type { CefrLevel, Curriculum } from "@/content/schema/lesson.schema";
import { isLevel, levelFromLegacy, levelKey, type Level } from "@/content/schema/levels";
import { randomSalt, sha256Hex } from "@/credentials/encoding";
import type { Achievement, OpenBadgeCredential } from "@/credentials/types";

export const OB3_CONTEXT = [
  "https://www.w3.org/ns/credentials/v2",
  "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
];

/** Diplomas issued since the salt moved out of the credential. Format 1 carried "ext:subjectSalt". */
export const CREDENTIAL_FORMAT = 2;

export const SUBJECT_ID_PATTERN = /^urn:sha256:[0-9a-f]{64}$/;

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export async function subjectIdFor(name: string, salt: string): Promise<string> {
  return `urn:sha256:${await sha256Hex(`${salt}\n${normalizeName(name)}`)}`;
}

/** A fresh salt and the fingerprint of the name under it; both stay on the device except the fingerprint. */
export async function prepareSubject(learnerName: string): Promise<{ salt: string; subjectId: string }> {
  const salt = randomSalt();
  return { salt, subjectId: await subjectIdFor(learnerName, salt) };
}

/** The level a credential certifies: `ext:level`, or for one issued before levels the step its `ext:ageGroup` folder stood for. */
export function credentialLevel(credential: Pick<OpenBadgeCredential, "ext:level" | "ext:ageGroup">): Level | undefined {
  const level = credential["ext:level"];
  return isLevel(level) ? level : levelFromLegacy(credential["ext:ageGroup"]);
}

export interface ModuleDefinition {
  language: { code: string; name: string };
  level: Level;
  title: string;
  cefr: { targetCode: CefrLevel; provisional: boolean };
  lessons: { id: string; title: string }[];
}

/** The module a diploma certifies, from the curriculum and the lesson titles; null when it does not exist. */
export function moduleDefinition(
  curriculum: Curriculum | undefined,
  language: { code: string; name: string } | undefined,
  level: Level,
  lessonTitle: (lessonId: string) => string | undefined,
): ModuleDefinition | null {
  if (!curriculum || !language || curriculum.language !== language.code) return null;
  const group = curriculum.levels[levelKey(level) as "1" | "2" | "3"];
  if (!group) return null;
  return {
    language,
    level,
    title: group.title,
    cefr: group.cefr,
    lessons: group.lessonIds.map((id) => ({ id, title: lessonTitle(id) ?? id })),
  };
}

export interface BuildCredentialInput {
  subjectId: string;
  module: ModuleDefinition;
  issuer?: { url: string; name: string };
  now?: Date;
}

export function buildCredential(input: BuildCredentialInput): OpenBadgeCredential {
  const now = input.now ?? new Date();
  const issuerUrl = input.issuer?.url ?? project.issuerUrl;
  const issuerName = input.issuer?.name ?? project.issuerName;
  const { module } = input;

  const achievement: Achievement = {
    id: `${issuerUrl}/achievements/${module.language.code}/level-${module.level}`,
    type: ["Achievement"],
    name: `${module.title} — ${module.language.name} (level ${module.level})`,
    description: `Completed every lesson of the level ${module.level} module of the ${module.language.name} curriculum on ${project.name}.`,
    criteria: {
      narrative: `The learner completed all ${module.lessons.length} lessons of the module with at least one star each: ${module.lessons
        .map((l) => l.title)
        .join(", ")}.`,
    },
    alignment: [
      {
        type: ["Alignment"],
        targetName: `CEFR ${module.cefr.targetCode}${module.cefr.provisional ? " (provisional mapping)" : ""}`,
        targetFramework: "Common European Framework of Reference for Languages",
        targetCode: module.cefr.targetCode,
        targetUrl: "https://www.coe.int/en/web/common-european-framework-reference-languages",
      },
    ],
    "ext:lessons": module.lessons.map((l) => ({ id: l.id, title: l.title })),
  };

  return {
    "@context": OB3_CONTEXT,
    id: `urn:uuid:${crypto.randomUUID()}`,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    issuer: {
      id: `${issuerUrl}/.well-known/issuer.json`,
      type: ["Profile"],
      name: issuerName,
      url: issuerUrl,
      "ext:foundedBy": project.founderName,
    },
    validFrom: now.toISOString(),
    name: `${project.name} diploma`,
    credentialSubject: { id: input.subjectId, type: ["AchievementSubject"], achievement },
    "ext:format": CREDENTIAL_FORMAT,
    "ext:language": module.language.code,
    "ext:level": module.level,
  };
}
