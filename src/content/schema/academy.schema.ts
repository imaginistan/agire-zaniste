/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * An Academy programme (content/academy/programmes/<id>.json): a sequence of modules for people
 * aged 16 and over. A module states its learning outcomes, its notional workload, the evidence a
 * learner gathers (reading, assignment, assessment) and how many reviewer signatures it needs.
 *
 * Texts are maps from language code to text, exactly like the learning tracks (track.schema.ts):
 * English is the authoring language and required; every other language is optional and a missing
 * one falls back to English, labelled with its language. A module's reading text can be a
 * placeholder (`reading.placeholder: true`): the screen then labels it as a text that teachers and
 * academics will write. The programme describes structure; it never claims recognition.
 */
import { z } from "zod";
import { textSchema } from "@/content/schema/track.schema";

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
/** Route segments of /[locale]/academy that a programme id must not take. */
export const RESERVED_PROGRAMME_IDS = ["record", "review"] as const;

export const EVIDENCE_KINDS = ["reading", "assignment", "assessment"] as const;
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

/**
 * How completion of one evidence item is proven. Every proof but peer-review is an artefact the
 * learner made on this device; its SHA-256 goes into a signed entry of the learning record.
 *  - read-confirmation: the learner confirms having read the module text; the text's hash is kept.
 *  - studio-lesson: the lesson draft written in the teacher studio.
 *  - translation: a translation layer (helper text in another language) of the studio draft.
 *  - recording: the recorded words of the studio draft.
 *  - lesson-review: a written review of a lesson of the school.
 *  - sequence: an ordered list of the school's lessons with a rationale.
 *  - reflection: a short written reflection.
 *  - peer-review: proven by the module's reviewer signatures, not by an artefact.
 */
export const PROOF_TYPES = [
  "read-confirmation",
  "studio-lesson",
  "translation",
  "recording",
  "lesson-review",
  "sequence",
  "reflection",
  "peer-review",
] as const;
export type ProofType = (typeof PROOF_TYPES)[number];

const PROOFS_BY_KIND: Record<EvidenceKind, readonly ProofType[]> = {
  reading: ["read-confirmation"],
  assignment: ["studio-lesson", "translation", "recording", "lesson-review", "sequence", "reflection"],
  assessment: ["peer-review"],
};

export const evidenceSchema = z
  .object({
    id: z.string().regex(SLUG),
    kind: z.enum(EVIDENCE_KINDS),
    proof: z.enum(PROOF_TYPES),
    title: textSchema,
    /** What to do. For assignments this describes real work in this app. */
    task: textSchema,
    /**
     * The smallest acceptable artefact: recordings for "recording", lessons for "sequence",
     * characters of text for "lesson-review" and "reflection". Ignored by the other proofs.
     */
    minimum: z.number().int().min(1).max(5000).optional(),
  })
  .superRefine((item, ctx) => {
    if (!PROOFS_BY_KIND[item.kind].includes(item.proof))
      ctx.addIssue({
        code: "custom",
        message: `proof "${item.proof}" does not fit an evidence item of kind "${item.kind}"`,
        path: ["proof"],
      });
  });
export type AcademyEvidence = z.infer<typeof evidenceSchema>;

export const moduleSchema = z
  .object({
    id: z.string().regex(SLUG),
    /** Academy level; the first programme has level 1 only. No external framework level is claimed. */
    level: z.number().int().min(1).max(8),
    title: textSchema,
    description: textSchema,
    reading: z.object({ placeholder: z.boolean(), text: textSchema }),
    outcomes: z.array(textSchema).min(1).max(12),
    /** Notional learning time in hours. */
    workloadHours: z.number().min(1).max(500),
    /** An ECTS-style credit figure for orientation only: indicative, never awarded. */
    indicativeCredits: z.number().min(0.1).max(60).optional(),
    evidence: z.array(evidenceSchema).min(2).max(12),
    review: z.object({
      /** Distinct reviewers (not the learner) who must sign the module's evidence. */
      requiredSignatures: z.number().int().min(1).max(5),
    }),
  })
  .superRefine((mod, ctx) => {
    const ids = new Set<string>();
    for (const item of mod.evidence) {
      if (ids.has(item.id))
        ctx.addIssue({ code: "custom", message: `duplicate evidence id ${item.id}`, path: ["evidence"] });
      ids.add(item.id);
    }
    const count = (kind: EvidenceKind) => mod.evidence.filter((e) => e.kind === kind).length;
    if (count("assignment") < 1)
      ctx.addIssue({ code: "custom", message: "a module needs at least one assignment", path: ["evidence"] });
    if (count("assessment") !== 1)
      ctx.addIssue({
        code: "custom",
        message: "a module needs exactly one assessment (peer review)",
        path: ["evidence"],
      });
  });
export type AcademyModule = z.infer<typeof moduleSchema>;

export const programmeSchema = z
  .object({
    version: z.literal(1),
    id: z
      .string()
      .regex(SLUG)
      .refine((id) => !(RESERVED_PROGRAMME_IDS as readonly string[]).includes(id), "this id is a route of the Academy"),
    /** Changes whenever module text changes, so signatures always name the text they cover. */
    edition: z.string().regex(/^[0-9]{4}-[0-9]+$/),
    title: textSchema,
    summary: textSchema,
    level: z.number().int().min(1).max(8),
    /** Form of participation (a standard element of a micro-credential). */
    participation: textSchema,
    /** Type of quality assurance (a standard element of a micro-credential). */
    qualityAssurance: textSchema,
    modules: z.array(moduleSchema).min(1).max(40),
    /** True while the texts are drafts awaiting the people who will write and review them. */
    needsReview: z.boolean().default(true),
  })
  .superRefine((programme, ctx) => {
    const ids = new Set<string>();
    for (const mod of programme.modules) {
      if (ids.has(mod.id))
        ctx.addIssue({ code: "custom", message: `duplicate mod id ${mod.id}`, path: ["modules"] });
      ids.add(mod.id);
      if (mod.level > programme.level)
        ctx.addIssue({
          code: "custom",
          message: `mod ${mod.id} is above the programme's level`,
          path: ["modules"],
        });
    }
  });
export type AcademyProgramme = z.infer<typeof programmeSchema>;

/** Total notional workload of a programme, in hours. */
export function programmeHours(programme: AcademyProgramme): number {
  return programme.modules.reduce((sum, m) => sum + m.workloadHours, 0);
}
