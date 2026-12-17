/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseRange } from "@/lib/http/range";
import { CONTENT_FILE_POLICY } from "@/lib/security/headers";
import { lessonCredits } from "@/content/credits";
import { parseLesson } from "@/content/schema/lesson.schema";

/**
 * A lesson file leaves with the credits of the bundled files it uses (CREDITS.json) copied into its
 * `provenance.parts`, so a lesson saved for offline use or handed on in a package carries every
 * credit. Lessons that use no credited file are served byte for byte as they are.
 */
function withCredits(relative: string, body: Buffer): Buffer {
  if (!/^lessons\/.+\.json$/.test(relative)) return body;
  let parsed: ReturnType<typeof parseLesson>;
  try {
    parsed = parseLesson(JSON.parse(body.toString("utf8")));
  } catch {
    return body;
  }
  if (!parsed.ok) return body;
  const credits = lessonCredits(parsed.lesson);
  const own = parsed.lesson.provenance?.parts?.length ?? 0;
  if (!credits || (credits.parts?.length ?? 0) === own) return body;
  const { adaptedFrom: _old, ...lesson } = parsed.lesson;
  void _old;
  return Buffer.from(JSON.stringify({ ...lesson, provenance: credits }, null, 2) + "\n", "utf8");
}

/**
 * Serves the decoupled content folder (lessons, audio, images, schema) at
 * /content/... so the app, the service worker and external tools read the
 * same files. Paths are confined to the content directory.
 */
const CONTENT_ROOT = path.join(process.cwd(), "content");

const MIME: Record<string, string> = {
  ".json": "application/json; charset=utf-8",
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
  // Spelling dictionaries and their licence texts (content/third-party, docs/DECISIONS.md #66).
  ".dic": "text/plain; charset=utf-8",
  ".aff": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

/** Served with `Content-Security-Policy: sandbox`: an SVG or Markdown file opened directly can never run script. */
const SANDBOXED = new Set([".svg", ".md"]);

export async function GET(request: Request, context: RouteContext<"/content/[...path]">) {
  const { path: segments } = await context.params;
  const relative = segments.join("/");
  const absolute = path.resolve(CONTENT_ROOT, relative);
  if (!absolute.startsWith(CONTENT_ROOT + path.sep) || relative.includes("\0")) {
    return new Response("Not found", { status: 404 });
  }
  const ext = path.extname(absolute).toLowerCase();
  // Agirê TV picture files are video; recordings elsewhere are audio-only WebM.
  const type = ext === ".webm" && relative.startsWith("tv/") ? "video/webm" : MIME[ext];
  if (!type) return new Response("Not found", { status: 404 });
  try {
    const stats = await stat(absolute);
    if (!stats.isFile()) return new Response("Not found", { status: 404 });
    const body = withCredits(relative, await readFile(absolute));
    const info = { size: body.length };
    const headers: Record<string, string> = {
      "content-type": type,
      "accept-ranges": "bytes",
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      "x-content-type-options": "nosniff",
      // Also set for every /content file in next.config.ts; repeated here so the route stays safe on its own.
      ...(SANDBOXED.has(ext) ? { "content-security-policy": CONTENT_FILE_POLICY } : {}),
    };
    const range = request.headers.get("range");
    if (range) {
      const r = parseRange(range, info.size);
      if (!r) return new Response(null, { status: 416, headers: { "content-range": `bytes */${info.size}` } });
      return new Response(new Uint8Array(body.subarray(r.start, r.end + 1)), {
        status: 206,
        headers: { ...headers, "content-length": String(r.end - r.start + 1), "content-range": `bytes ${r.start}-${r.end}/${info.size}` },
      });
    }
    return new Response(new Uint8Array(body), { headers: { ...headers, "content-length": String(info.size) } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
