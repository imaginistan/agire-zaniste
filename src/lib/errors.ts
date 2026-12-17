/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Stable error codes. Code that can fail in a way the user sees throws or returns one of
 * these; the interface turns the code into a message in the interface language
 * (messages "error.<code>"). Raw English text from servers, libraries or the browser is
 * never shown to the user.
 */
export const ERROR_CODES = [
  "generic",
  "network",
  "badRequest",
  "unauthorized",
  "tooLarge",
  "rateLimited",
  "notConfigured",
  "server",
  "notJson",
  "lessonInvalid",
  "structuredFormat",
  "structuredUnparsed",
  "noLexiconWords",
  "endpointNotSet",
  "endpointStatus",
  "endpointNoText",
  "connectExchange",
  "connectReturn",
  "connectTeacherOnly",
  "webgpuUnavailable",
  "modelNoText",
  "recorderUnsupported",
  "videoUnsupported",
  "canvasUnsupported",
  "pngFailed",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** An error with a stable code. `message` stays English for logs and developers only. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly vars?: Record<string, string | number>;
  constructor(code: ErrorCode, message: string, vars?: Record<string, string | number>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.vars = vars;
  }
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && (ERROR_CODES as readonly string[]).includes(value);
}

export function codeOf(error: unknown): ErrorCode {
  if (error instanceof AppError) return error.code;
  return error instanceof TypeError ? "network" : "generic";
}

export function varsOf(error: unknown): Record<string, string | number> | undefined {
  return error instanceof AppError ? error.vars : undefined;
}

/** Maps an HTTP status from one of our own API routes to a code (the routes only return English text). */
export function codeFromStatus(status: number): ErrorCode {
  if (status === 400 || status === 422) return "badRequest";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 413) return "tooLarge";
  if (status === 429) return "rateLimited";
  if (status === 501 || status === 503) return "notConfigured";
  if (status >= 500) return "server";
  return "generic";
}

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** The user-facing message for a code, in the interface language. */
export function messageForCode(code: ErrorCode | undefined, t: Translate, vars?: Record<string, string | number>): string {
  return t(`error.${code ?? "generic"}`, vars);
}

/** The user-facing message for anything thrown. */
export function describeError(error: unknown, t: Translate): string {
  return messageForCode(codeOf(error), t, varsOf(error));
}

/**
 * Zod issues come as "path: English text". The path is a technical field name and stays;
 * the reason is mapped to a message key, or to a generic localized reason.
 */
const ISSUE_PATTERNS: [RegExp, string][] = [
  [/^sort lessons need 2/, "issue.sortGroups"],
  [/^duplicate card id/, "issue.duplicateId"],
  [/^option ids must be unique|^correctOptionId must reference|cards need storyPages or options|cards need options and a correctOptionId/, "issue.options"],
  [/^each song line needs|^memory cards need|^sort items need a group|^tale pages have exactly one/, "issue.missingContent"],
];

/** A line of an error list: either a message key ("error.x", "issue.x") or a "path: reason" Zod issue. */
export function describeErrorLine(line: string, t: Translate): string {
  return /^(error|issue)\.\w+$/.test(line) ? t(line) : describeIssue(line, t);
}

export function describeIssue(raw: string, t: Translate): string {
  const split = raw.indexOf(": ");
  const path = split > 0 ? raw.slice(0, split) : "";
  const reason = split > 0 ? raw.slice(split + 2) : raw;
  const hit = ISSUE_PATTERNS.find(([re]) => re.test(reason));
  const text = hit ? t(hit[1]) : t("issue.invalid");
  return path ? `${path}: ${text}` : text;
}
