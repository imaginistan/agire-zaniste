/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Agirê TV videos: `content/tv/<id>.json`. A video is played from plain media files, from this
 * deployment (/content/tv/…) or from an allowed host such as the Internet Archive or a PeerTube
 * instance (its downloadable MP4/WebM files) — never through an embed, so no third-party script,
 * advert or tracker reaches the child. One picture track can carry several narration tracks
 * (Kurmanji, Sorani, Zazaki, …) and WebVTT subtitles.
 */
import { z } from "zod";
import { itemProvenanceSchema, type ItemProvenance } from "@/content/schema/provenance.schema";
import { project } from "@config/project";
import { SUBJECTS, contributorSchema, lessonLevelSchema } from "@/content/schema/lesson.schema";

const idSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "ids are lowercase kebab-case").max(64);

/** True for this deployment's own files or an https URL on an allowed media host. */
export function isAllowedMediaUrl(url: string, hosts: readonly string[] = project.mediaHosts): boolean {
  if (url.startsWith("/content/tv/") && !url.includes("..")) return true;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  return hosts.some((h) => (h.startsWith(".") ? parsed.hostname.endsWith(h) : parsed.hostname === h));
}

const mediaUrl = z.string().max(1000).refine((u) => isAllowedMediaUrl(u), "media must be under /content/tv/ or https on an allowed host (config/project.ts mediaHosts)");

export const mediaSourceSchema = z.object({
  url: mediaUrl,
  /** MIME type with codecs, so the player can pick a source the device can play. */
  type: z.string().regex(/^(video|audio)\/[a-z0-9.+-]+/),
});

export const VIDEO_LICENSES = ["CC-BY-SA-4.0", "CC-BY-4.0", "CC0-1.0"] as const;
export const AUDIO_TRACK_STATUS = ["recorded", "placeholder"] as const;

export const videoSchema = z.object({
  schemaVersion: z.literal("1.0"),
  id: idSchema,
  level: lessonLevelSchema,
  subject: z.enum(SUBJECTS),
  /** Title and description per language code (content or interface language). */
  title: z.record(z.string(), z.string().min(1).max(120)).refine((r) => Object.keys(r).length > 0, "at least one title"),
  description: z.record(z.string(), z.string().max(400)),
  poster: z.string().min(1).max(16),
  durationSeconds: z.number().int().min(1).max(4 * 3600),
  /** Free licences only: anything shown to children here can be shared and archived. */
  license: z.enum(VIDEO_LICENSES),
  source: z.object({
    kind: z.enum(["self", "peertube", "archive"]),
    /** The public page of the original (PeerTube watch page, archive.org details page). */
    pageUrl: z.string().url().optional(),
    credit: z.string().min(1).max(200),
  }),
  contributor: contributorSchema,
  /**
   * The full record of a video from elsewhere (src/content/schema/provenance.schema.ts). Optional:
   * without it a PeerTube or Internet Archive video is credited from `source` and `license`
   * (`videoProvenance`).
   */
  provenance: itemProvenanceSchema.optional(),
  createdAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  needsReview: z.boolean(),
  video: z.array(mediaSourceSchema).min(1).max(4),
  /** False when the picture file is silent and every sound comes from the narration tracks. */
  videoHasOwnAudio: z.boolean(),
  audioTracks: z
    .array(
      z.object({
        language: z.string().min(2).max(32),
        /** "placeholder": no narrator has recorded this language yet (the UI says so). */
        status: z.enum(AUDIO_TRACK_STATUS),
        sources: z.array(mediaSourceSchema).min(1).max(4),
      }),
    )
    .max(12),
  subtitles: z.array(z.object({ language: z.string().min(2).max(32), url: mediaUrl.refine((u) => u.endsWith(".vtt"), "subtitles are WebVTT (.vtt)") })).max(12),
});

export type Video = z.infer<typeof videoSchema>;
export type MediaSource = z.infer<typeof mediaSourceSchema>;
export type AudioTrack = Video["audioTracks"][number];

/**
 * Picks the text for the reader: the interface language, then the language the child learns, then
 * the video's original (the first entry, as the contributor wrote it). The caller labels any text
 * not in the interface language; no fixed bridge language.
 */
export function localText(texts: Record<string, string>, locale: string, learned?: string): { text: string; language: string } {
  for (const lang of [locale, learned]) if (lang && texts[lang]) return { text: texts[lang], language: lang };
  const [language, text] = Object.entries(texts)[0] ?? [locale, ""];
  return { text, language };
}

/** The first source the device says it can play ("probably" before "maybe"); the first one if none answers. */
export function pickSource(sources: MediaSource[], canPlay: (type: string) => string): MediaSource {
  return sources.find((s) => canPlay(s.type) === "probably") ?? sources.find((s) => canPlay(s.type) === "maybe") ?? sources[0];
}

/** Every URL that must be stored for the video to play with no network, using the sources this device plays. */
export function offlineUrls(video: Video, canPlay: (type: string) => string): string[] {
  return [
    pickSource(video.video, canPlay).url,
    ...video.audioTracks.map((t) => pickSource(t.sources, canPlay).url),
    ...video.subtitles.map((s) => s.url),
  ];
}

/**
 * A video's credit in the one provenance model: its own record when it has one; for a video from
 * PeerTube or the Internet Archive without one, the record its `source` and `license` describe
 * (shown unchanged, credited to the name in `source.credit`); none for the school's own videos.
 */
export function videoProvenance(video: Video): ItemProvenance | undefined {
  if (video.provenance) return video.provenance;
  if (video.source.kind === "self") return undefined;
  const title = Object.values(video.title)[0] ?? video.id;
  return {
    work: {
      title,
      creators: [{ name: video.source.credit, role: "author" }],
      source: { name: video.source.kind === "peertube" ? "PeerTube" : "Internet Archive", ...(video.source.pageUrl ? { url: video.source.pageUrl } : {}) },
      licence: video.license,
      retrieved: video.createdAt,
      changes: ["unchanged"],
    },
  };
}
