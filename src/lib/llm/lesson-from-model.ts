/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Turning a model's reply into a validated lesson — shared by the server provider and the
 * teacher's local AI (endpoint or in-browser). Pure: no network, no Node APIs. Model output is
 * untrusted: it is parsed, completed with the fields we control and validated with Zod.
 */
import { parseLesson, type Lesson } from "@/content/schema/lesson.schema";
import { isUiLocale } from "@/i18n/config";
import { codeOf, varsOf } from "@/lib/errors";
import type { ChatTurn, GenerateLessonInput, GenerateLessonResult } from "@/lib/llm/types";

/** The interface locale to request helper text in, when it is a real locale other than the target language. */
function helperLocale(input: GenerateLessonInput): string | undefined {
  return input.uiLocale && isUiLocale(input.uiLocale) && input.uiLocale !== input.language ? input.uiLocale : undefined;
}

/** Longest clarifying question passed back from a model, in characters. */
export const MAX_QUESTION_CHARS = 500;
/** Budget for the conversation sent to a model, in characters (the newest turns are kept). */
export const MAX_CONVERSATION_CHARS = 24_000;

type Media = { audioData?: string | null };
function withoutAudio<T extends Media>(media: T): T {
  const copy = { ...media };
  delete copy.audioData;
  return copy;
}

/**
 * The draft as a model may see it: no voice recordings (they are children's and teachers'
 * voices, and huge), and no identifiers of the person (teacher id, ORCID, GitHub handle).
 * Used before the draft is sent to the server and before it is put into any prompt.
 */
export function draftForPrompt(lesson: Lesson): Lesson {
  return {
    ...lesson,
    contributor: { name: lesson.contributor.name, attribution: lesson.contributor.attribution },
    items: lesson.items.map((card) => ({
      ...card,
      prompt: withoutAudio(card.prompt),
      match: card.match ? withoutAudio(card.match) : undefined,
      options: card.options?.map(withoutAudio),
      storyPages: card.storyPages?.map(withoutAudio),
    })),
  };
}

/** Keeps the newest turns that fit the character budget; always keeps the last one, shortened if needed. */
export function boundConversation(messages: ChatTurn[], budget: number = MAX_CONVERSATION_CHARS): ChatTurn[] {
  const kept: ChatTurn[] = [];
  let used = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const turn = messages[i];
    if (kept.length > 0 && used + turn.content.length > budget) break;
    const content = kept.length === 0 ? turn.content.slice(0, budget) : turn.content;
    kept.unshift({ role: turn.role, content });
    used += content.length;
  }
  return kept;
}

/** A model's question as shown to the teacher: plain text, one paragraph, bounded length. */
export function cleanQuestion(text: string): string {
  const flat = text
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > MAX_QUESTION_CHARS ? `${flat.slice(0, MAX_QUESTION_CHARS - 1)}…` : flat;
}

export function contextTurns(input: GenerateLessonInput): ChatTurn[] {
  const helper = helperLocale(input);
  const context = [
    `Target language code: ${input.language}`,
    helper
      ? `Teacher's interface language code: ${helper} (helper text in this language goes into "translations" under "${helper}"; see the translations rule)`
      : `Teacher's interface language code: ${input.uiLocale && isUiLocale(input.uiLocale) ? input.uiLocale : "unknown"} (no "translations" needed)`,
    `Level: ${input.level} (1 first steps, 2 further, 3 most demanding)`,
    `Lesson type: ${input.type}`,
    `Subject: ${input.subject}`,
    `Teacher name: ${input.contributorName?.trim() || "Teacher"}`,
    `Today: ${input.today}`,
    input.currentLesson ? `Current lesson JSON:\n${JSON.stringify(draftForPrompt(input.currentLesson))}` : "No lesson exists yet.",
  ].join("\n");
  return [{ role: "user", content: context }, { role: "assistant", content: "Understood." }, ...boundConversation(input.messages)];
}

export function correctionTurn(raw: string, errors: string[]): ChatTurn[] {
  return [
    { role: "assistant", content: raw },
    { role: "user", content: `That JSON did not validate:\n- ${errors.join("\n- ")}\nReturn the corrected full lesson JSON only.` },
  ];
}

export function extractJson(text: string): unknown | null {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function interpretModelOutput(reply: string, input: GenerateLessonInput, provider: string): GenerateLessonResult {
  const json = extractJson(reply);
  // The raw reply is never echoed back: that would turn the studio into a general-purpose model proxy.
  if (json === null) return { kind: "error", message: "The assistant did not return JSON.", code: "notJson", errors: ["the reply contained no JSON object"], provider };
  if (typeof json === "object" && json && "question" in json && typeof (json as { question: unknown }).question === "string") {
    const question = cleanQuestion((json as { question: string }).question);
    if (question) return { kind: "question", question, provider };
  }
  // The model may only write helper text in the teacher's own interface language (the teacher can
  // read and check it). Any other locale it invents is dropped before validation.
  const raw = json as Record<string, unknown>;
  const helper = helperLocale(input);
  const layer = helper && raw.translations && typeof raw.translations === "object" ? (raw.translations as Record<string, unknown>)[helper] : undefined;
  const { translations: _ignored, ...rest } = raw;
  void _ignored;
  const candidate = {
    ...rest,
    ...(layer ? { translations: { [helper!]: layer } } : {}),
    language: input.language,
    level: input.level,
    type: input.type,
    subject: input.subject,
    schemaVersion: "1.0",
    license: "CC-BY-SA-4.0",
    needsReview: true,
  };
  const parsed = parseLesson(candidate);
  if (!parsed.ok) return { kind: "error", message: "The generated lesson is not valid.", code: "lessonInvalid", errors: parsed.errors, provider };
  return { kind: "lesson", lesson: parsed.lesson, provider };
}

/** Ask, validate, and if needed ask once more with the validation errors. */
export async function generateWith(
  complete: (system: string, messages: ChatTurn[]) => Promise<string>,
  system: string,
  input: GenerateLessonInput,
  provider: string,
): Promise<GenerateLessonResult> {
  const messages = contextTurns(input);
  let raw: string;
  try {
    raw = await complete(system, messages);
  } catch (error) {
    return { kind: "error", message: error instanceof Error ? error.message : String(error), code: codeOf(error), vars: varsOf(error), provider };
  }
  const first = interpretModelOutput(raw, input, provider);
  if (first.kind !== "error") return first;
  try {
    raw = await complete(system, [...messages, ...correctionTurn(raw, first.errors ?? [first.message])]);
  } catch (error) {
    return { kind: "error", message: error instanceof Error ? error.message : String(error), code: codeOf(error), vars: varsOf(error), provider };
  }
  return interpretModelOutput(raw, input, provider);
}
