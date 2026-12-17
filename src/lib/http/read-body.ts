/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Reads a request body with a hard byte limit, counting bytes while the stream arrives, so a
 * chunked upload without Content-Length cannot fill the server's memory. Every POST route uses
 * this instead of request.json() / request.text() / request.formData().
 */

export type BodyResult<T> = { ok: true; value: T } | { ok: false; response: Response };

function tooLarge(maxBytes: number): Response {
  return Response.json({ error: "body-too-large", limit: maxBytes }, { status: 413 });
}

export async function readBodyLimited(request: Request, maxBytes: number): Promise<BodyResult<string>> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, response: tooLarge(maxBytes) };
  if (!request.body) return { ok: true, value: "" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    let step: ReadableStreamReadResult<Uint8Array>;
    try {
      step = await reader.read();
    } catch {
      return { ok: false, response: Response.json({ error: "body-unreadable" }, { status: 400 }) };
    }
    if (step.done) break;
    total += step.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return { ok: false, response: tooLarge(maxBytes) };
    }
    chunks.push(step.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, value: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, response: Response.json({ error: "body-not-utf8" }, { status: 400 }) };
  }
}

/** Size-limited body parsed as JSON; invalid JSON is a 400, never an exception. */
export async function readJsonLimited(request: Request, maxBytes: number): Promise<BodyResult<unknown>> {
  const body = await readBodyLimited(request, maxBytes);
  if (!body.ok) return body;
  try {
    return { ok: true, value: JSON.parse(body.value) as unknown };
  } catch {
    return { ok: false, response: Response.json({ error: "invalid-json" }, { status: 400 }) };
  }
}

/** Size-limited urlencoded form body (the unlock form). */
export async function readFormLimited(request: Request, maxBytes: number): Promise<BodyResult<URLSearchParams>> {
  const body = await readBodyLimited(request, maxBytes);
  if (!body.ok) return body;
  return { ok: true, value: new URLSearchParams(body.value) };
}
