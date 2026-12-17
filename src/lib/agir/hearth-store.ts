/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The hearth's memory on this device (browser only): packages that arrived, kept whole so they
 * can be passed on and so their lessons are re-checked against the manifest every time they
 * are opened; and the making of a package from the lessons this device saved for offline use.
 * Nothing here talks to a server.
 */
import { get, set } from "idb-keyval";
import { project } from "@config/project";
import { findLessonEntry, lessonUrl } from "@/content/registry";
import type { Lesson } from "@/content/schema/lesson.schema";
import { lessonAt, lessonsIn, packageMediaUrl, refusedLessonsIn, storableMediaType, withPackageMedia, type PackagedLesson, type RefusedLesson } from "@/lib/agir/lessons";
import { buildManifest, passOn, type AgirEnvelope } from "@/lib/agir/manifest";
import { isSound, openAgir, packAgir, type OpenResult } from "@/lib/agir/pack";
import type { SignatureStatus } from "@/lib/agir/sign";
import { CONTENT_CACHE, isCacheSupported, savedLessonKeys } from "@/lib/storage/offline-store";

const RECEIVED_KEY = "agir:received";
const zipKey = (digest: string) => `agir:zip:${digest}`;

export interface ReceivedPackage {
  digest: string;
  title: Record<string, string>;
  penName: string;
  hops: number;
  signature: SignatureStatus;
  /** First characters of the signer's public key, shown beside "signed": a pen name alone proves nothing. */
  signerFingerprint?: string;
  lessons: PackagedLesson[];
  /** Lessons not accepted because their credits fail the provenance rules (kept so the screen can say why). */
  refused?: RefusedLesson[];
}

export async function listReceived(): Promise<ReceivedPackage[]> {
  return (await get<ReceivedPackage[]>(RECEIVED_KEY)) ?? [];
}

/**
 * Keeps a sound package: the zip itself, a record of it, and its media in the offline cache.
 * Media go to the package's own folder (/content/agir/<digest>/…, see packageMediaUrl), never
 * to a path of the school's own content; lessons are not written to the cache at all, they are
 * read from the kept package (see readReceivedLesson), with their media URLs pointed there.
 */
export async function keepPackage(result: OpenResult, zipBytes: Uint8Array): Promise<ReceivedPackage> {
  if (!result.ok || !isSound(result)) throw new Error("agir: only a sound package can be kept");
  if (isCacheSupported()) {
    const cache = await caches.open(CONTENT_CACHE);
    for (const [path, bytes] of result.files) {
      const type = storableMediaType(path);
      const url = packageMediaUrl(result.digest, path);
      if (!type || !url) continue;
      await cache.put(url, new Response(bytes as BodyInit, { headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" } }));
    }
  }
  const record: ReceivedPackage = {
    digest: result.digest,
    title: result.envelope.manifest.title,
    penName: result.envelope.manifest.author.penName,
    hops: result.envelope.hops,
    signature: result.signature,
    signerFingerprint: result.signature === "valid" ? result.envelope.signature?.publicKey.slice(0, 10) : undefined,
    lessons: lessonsIn(result.files),
    refused: refusedLessonsIn(result.files),
  };
  await set(zipKey(record.digest), zipBytes);
  const others = (await listReceived()).filter((p) => p.digest !== record.digest);
  await set(RECEIVED_KEY, [record, ...others]);
  return record;
}

/** Opens one lesson of a kept package, checking the package again; null if anything is wrong. */
export async function readReceivedLesson(digest: string, path: string): Promise<Lesson | null> {
  const zipBytes = await get<Uint8Array>(zipKey(digest));
  if (!zipBytes) return null;
  const result = await openAgir(zipBytes);
  if (!result.ok || !isSound(result) || result.digest !== digest) return null;
  const bytes = result.files.get(path);
  const lesson = bytes ? lessonAt(path, bytes) : null;
  return lesson ? withPackageMedia(lesson, digest, new Set(result.files.keys())) : null;
}

/** A kept package ready to hand to the next phone: the same package, one hearth further. */
export async function passOnPackage(digest: string): Promise<{ zip: Uint8Array; digest: string } | null> {
  const zipBytes = await get<Uint8Array>(zipKey(digest));
  if (!zipBytes) return null;
  const result = await openAgir(zipBytes);
  if (!result.ok || !isSound(result)) return null;
  return { zip: await packAgir(passOn(result.envelope), result.files), digest: result.digest };
}

/** A same-origin file from the cache or the school (GET only): the lessons of a package, and the spelling dictionaries (src/lib/spelling). */
export async function bytesAt(url: string): Promise<Uint8Array | null> {
  const response = (isCacheSupported() ? await caches.match(url) : undefined) ?? (await fetch(url, { credentials: "same-origin" }).catch(() => null));
  return response && response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

/** The lessons this device saved for offline use, with their media, as package files. */
export async function collectSavedLessons(): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>();
  for (const key of await savedLessonKeys()) {
    const [language, id] = [key.slice(0, key.indexOf("/")), key.slice(key.indexOf("/") + 1)];
    const entry = findLessonEntry(language, id);
    if (!entry) continue;
    for (const url of [lessonUrl(entry), ...entry.mediaUrls.filter((u) => u.startsWith("/content/"))]) {
      const bytes = await bytesAt(url);
      if (bytes) files.set(url.slice(1), bytes);
    }
  }
  return files;
}

/**
 * Makes an unsigned package from the given files. The pen name is the school's own name: a
 * child who hands lessons on is carrying them, not claiming to have written them, and each
 * lesson keeps its own contributor inside.
 */
export async function makePackage(files: Map<string, Uint8Array>, title: Record<string, string>): Promise<{ zip: Uint8Array; envelope: AgirEnvelope }> {
  const envelope: AgirEnvelope = { manifest: await buildManifest({ title, author: { penName: project.name }, files }), hops: 0 };
  return { zip: await packAgir(envelope, files), envelope };
}
