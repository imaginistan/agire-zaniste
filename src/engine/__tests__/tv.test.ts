/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { isAllowedMediaUrl, offlineUrls, pickSource, videoSchema, localText } from "@/content/schema/video.schema";
import { getVideo, listVideos } from "@/content/tv";
import { defaultAudioLanguage, formatDuration, needsResync } from "@/engine/media-sync";
import { parseRange } from "@/lib/http/range";

describe("Agirê TV sources", () => {
  it("plays only own files or https files on allowed hosts", () => {
    expect(isAllowedMediaUrl("/content/tv/media/x/video.webm")).toBe(true);
    expect(isAllowedMediaUrl("https://archive.org/download/item/file.mp4")).toBe(true);
    expect(isAllowedMediaUrl("https://ia800300.us.archive.org/1/items/item/file.mp4")).toBe(true);
    expect(isAllowedMediaUrl("http://archive.org/download/item/file.mp4")).toBe(false);
    expect(isAllowedMediaUrl("https://www.youtube.com/embed/abc")).toBe(false);
    expect(isAllowedMediaUrl("https://evil-archive.org/x.mp4")).toBe(false);
    expect(isAllowedMediaUrl("/content/tv/../lexicon.json")).toBe(false);
    expect(isAllowedMediaUrl("https://peertube.example.org/static/web-videos/a.mp4", ["peertube.example.org"])).toBe(true);
  });

  it("rejects a record that points at an embed or a non-free licence", () => {
    const seed = getVideo("rengen-kilime")!;
    expect(videoSchema.safeParse({ ...seed, video: [{ url: "https://www.youtube.com/embed/x", type: "video/mp4" }] }).success).toBe(false);
    expect(videoSchema.safeParse({ ...seed, license: "All rights reserved" }).success).toBe(false);
  });

  it("picks the source the device can play and lists everything needed offline", () => {
    const seed = getVideo("rengen-kilime")!;
    const safariLike = (type: string) => (type.startsWith("video/mp4") || type.startsWith("audio/mp4") ? "probably" : "");
    expect(pickSource(seed.video, safariLike).url).toMatch(/\.mp4$/);
    const urls = offlineUrls(seed, safariLike);
    expect(urls.filter((u) => u.endsWith(".m4a"))).toHaveLength(3);
    expect(urls.filter((u) => u.endsWith(".vtt"))).toHaveLength(seed.subtitles.length);
    const chromeLike = (type: string) => (type.includes("webm") || type.includes("ogg") ? "probably" : "maybe");
    expect(pickSource(seed.video, chromeLike).url).toMatch(/\.webm$/);
  });

  it("ships a seed video with three Kurdish narration slots and subtitles", () => {
    const videos = listVideos();
    expect(videos.length).toBeGreaterThan(0);
    const seed = getVideo("rengen-kilime")!;
    expect(seed.audioTracks.map((a) => a.language)).toEqual(["ku-kurmanji", "ku-sorani", "ku-zazaki"]);
    expect(seed.audioTracks.every((a) => a.status === "placeholder")).toBe(true);
    expect(localText(seed.title, "ku-sorani").text).toBe("وێنەکانی بەڕە");
    // No bridge language: the learned language, then the original (first entry).
    expect(localText(seed.title, "fa").language).toBe(Object.keys(seed.title)[0]);
    expect(localText(seed.title, "fa", "ku-zazaki").language).toBe("ku-zazaki");
    expect(getVideo("../lexicon")).toBeNull();
  });
});

describe("narration and playback helpers", () => {
  it("starts with the learned language, then the interface language, then the first track", () => {
    const tracks = ["ku-kurmanji", "ku-sorani", "ku-zazaki"];
    expect(defaultAudioLanguage(tracks, "ku-sorani")).toBe("ku-sorani");
    expect(defaultAudioLanguage(tracks, "tr")).toBe(tracks[0]);
    expect(defaultAudioLanguage(tracks, "tr", "ku-zazaki")).toBe("ku-zazaki");
    expect(defaultAudioLanguage(tracks, "ku-sorani", "ku-zazaki")).toBe("ku-zazaki");
    expect(defaultAudioLanguage([], "tr")).toBeNull();
  });
  it("re-aligns narration only when the gap is audible", () => {
    expect(needsResync(10, 10.1)).toBe(false);
    expect(needsResync(10, 11)).toBe(true);
  });
  it("formats durations", () => {
    expect(formatDuration(8)).toBe("0:08");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3725)).toBe("1:02:05");
  });
  it("answers byte ranges for seeking", () => {
    expect(parseRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=0-5000", 1000)).toEqual({ start: 0, end: 999 });
    expect(parseRange("bytes=2000-", 1000)).toBeNull();
    expect(parseRange("items=0-1", 1000)).toBeNull();
    expect(parseRange(null, 1000)).toBeNull();
  });
});
