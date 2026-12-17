/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon } from "@/components/art/icon";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { pickSource, localText, type Video } from "@/content/schema/video.schema";
import { Button, Picture } from "@/components/ui/primitives";
import { defaultAudioLanguage, needsResync } from "@/engine/media-sync";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import { useOnline } from "@/hooks/use-online";
import { formatNumber } from "@/i18n/format";
import { LanguageTag } from "@/components/ui/language-tag";
import { languageDisplay, langAttrs } from "@/i18n/language-display";
import { useLocale, useT } from "@/i18n/provider";
import { downloadVideo, localMediaUrls, removeVideo, savedVideo, type SavedVideo } from "@/lib/storage/video-store";
import { isCacheSupported } from "@/lib/storage/offline-store";
import { NarrationRecorder } from "@/components/audio/narration-recorder";
import { useSettings } from "@/hooks/use-settings";
import { getNarration, narrationKey, type Narration } from "@/lib/storage/narration-store";

const ORIGINAL = "original";
/** What this device can decode; only known in the browser, so the server renders an empty frame first. */
const canPlayType = (type: string) => document.createElement("video").canPlayType(type);
const subscribeNever = () => () => undefined;
const OFF = "off";

function languageName(code: string): string {
  return languageDisplay(code).name;
}
const languageMeta = langAttrs;

/**
 * Agirê TV player. Plain <video> and <audio> elements over free media files: no embed, no
 * third-party script, no referrer. A silent picture plays with the narration track the child
 * picks (kept in step), WebVTT subtitles in any language, and "Download to device" stores
 * everything so the video plays offline from local blob URLs.
 */
export function VideoPlayer({ video, pageUrl }: { video: Video; pageUrl: string }) {
  const t = useT();
  const locale = useLocale();
  const online = useOnline();
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canPlay = useSyncExternalStore(subscribeNever, () => canPlayType, () => null);
  const { language: learned } = useLearnLanguage();
  const [chosenAudio, setAudioLang] = useState<string | null>(null);
  // Until the child picks a narration, follow the stored learned language (it loads after the first render).
  const audioLang = chosenAudio ?? defaultAudioLanguage(video.audioTracks.map((a) => a.language), locale, learned) ?? ORIGINAL;
  const [subtitleLang, setSubtitleLang] = useState<string>(OFF);
  const [saved, setSaved] = useState<SavedVideo | null>(null);
  const [local, setLocal] = useState<Map<string, string>>(new Map());
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const { settings } = useSettings();
  const [ownVoices, setOwnVoices] = useState<Map<string, Narration>>(new Map());
  const [recordingVoice, setRecordingVoice] = useState(false);

  // Narration a teacher recorded on this device replaces the track for that language here.
  useEffect(() => {
    let alive = true;
    Promise.all(video.audioTracks.map(async (a) => [a.language, await getNarration(narrationKey.videoTrack(video.id, a.language))] as const))
      .then((pairs) => {
        if (alive) setOwnVoices(new Map(pairs.filter((p): p is readonly [string, Narration] => !!p[1])));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [video.id, video.audioTracks]);
  const ownVoiceUrls = useMemo(() => new Map([...ownVoices].map(([lang, n]) => [lang, URL.createObjectURL(n.blob)])), [ownVoices]);
  useEffect(() => () => ownVoiceUrls.forEach((u) => URL.revokeObjectURL(u)), [ownVoiceUrls]);

  useEffect(() => {
    let urls: Map<string, string> | null = null;
    let cancelled = false;
    savedVideo(video.id)
      .then(async (record) => {
        if (!record || cancelled) return;
        urls = await localMediaUrls(record);
        if (cancelled) return;
        setSaved(record);
        setLocal(urls);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      urls?.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [video.id]);

  const src = (url: string) => local.get(url) ?? url;
  const picture = canPlay ? pickSource(video.video, canPlay) : null;
  const track = video.audioTracks.find((a) => a.language === audioLang);
  const ownVoiceUrl = ownVoiceUrls.get(audioLang);
  const narration = ownVoiceUrl ? { url: ownVoiceUrl, type: ownVoices.get(audioLang)!.mimeType } : track && canPlay ? pickSource(track.sources, canPlay) : null;
  const usesNarration = !!narration && !recordingVoice;
  const offlineMissing = !online && !saved;

  // Keep narration and picture in step.
  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v) return;
    // A silent picture lets the player's own mute button speak for the narration; a picture with its
    // own sound is muted while a narration track plays, so the two never talk over each other.
    v.muted = usesNarration && video.videoHasOwnAudio;
    if (!a || !usesNarration) return;
    const align = () => {
      if (needsResync(v.currentTime, a.currentTime)) a.currentTime = v.currentTime;
    };
    const play = () => {
      align();
      void a.play().catch(() => undefined);
    };
    const pause = () => a.pause();
    const rate = () => (a.playbackRate = v.playbackRate);
    const volume = () => {
      a.volume = v.volume;
      if (!video.videoHasOwnAudio) a.muted = v.muted;
    };
    v.addEventListener("play", play);
    v.addEventListener("playing", play);
    v.addEventListener("pause", pause);
    v.addEventListener("waiting", pause);
    v.addEventListener("ended", pause);
    v.addEventListener("seeked", align);
    v.addEventListener("timeupdate", align);
    v.addEventListener("ratechange", rate);
    v.addEventListener("volumechange", volume);
    if (!v.paused) play();
    return () => {
      v.removeEventListener("play", play);
      v.removeEventListener("playing", play);
      v.removeEventListener("pause", pause);
      v.removeEventListener("waiting", pause);
      v.removeEventListener("ended", pause);
      v.removeEventListener("seeked", align);
      v.removeEventListener("timeupdate", align);
      v.removeEventListener("ratechange", rate);
      v.removeEventListener("volumechange", volume);
      a.pause();
    };
  }, [usesNarration, narration?.url, video.videoHasOwnAudio]);

  // Show exactly the chosen subtitle track.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const apply = () => {
      for (const tt of Array.from(v.textTracks)) tt.mode = tt.language === subtitleLang ? "showing" : "disabled";
    };
    apply();
    v.textTracks.addEventListener("addtrack", apply);
    return () => v.textTracks.removeEventListener("addtrack", apply);
  }, [subtitleLang, local]);

  async function download() {
    if (!canPlay) return;
    setFailed(false);
    setProgress(0);
    try {
      const record = await downloadVideo(video, pageUrl, canPlay, setProgress);
      const urls = await localMediaUrls(record);
      setSaved(record);
      setLocal(urls);
    } catch {
      setFailed(true);
    } finally {
      setProgress(null);
    }
  }

  async function remove() {
    await removeVideo(video.id);
    local.forEach((u) => URL.revokeObjectURL(u));
    setLocal(new Map());
    setSaved(null);
  }

  const title = localText(video.title, locale, learned);
  const description = localText(video.description, locale, learned);
  const titleMeta = languageMeta(title.language);
  const audioOptions = useMemo(
    () => [...video.audioTracks.map((a) => a.language), ...(video.videoHasOwnAudio ? [ORIGINAL] : [])],
    [video.audioTracks, video.videoHasOwnAudio],
  );

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">
        <span lang={titleMeta.lang} dir={titleMeta.dir}>
          {title.text}
        </span>
        <LanguageTag code={title.language} />
      </h1>

      <div className="cira-card overflow-hidden rounded-card">
        {offlineMissing ? (
          <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center">
            <Picture emoji={video.poster} className="text-7xl" />
            <p className="text-muted">{t("tv.offlineMissing")}</p>
          </div>
        ) : picture ? (
          <video
            key={`${picture.url}-${local.size}`}
            ref={videoRef}
            className="aspect-video w-full bg-black"
            controls
            playsInline
            preload="metadata"
            crossOrigin="anonymous"
            controlsList="nodownload noremoteplayback"
            disablePictureInPicture={false}
            aria-label={title.text}
            src={src(picture.url)}
          >
            {video.subtitles.map((s) => (
              <track key={s.language} kind="subtitles" srcLang={s.language} label={languageName(s.language)} src={src(s.url)} />
            ))}
          </video>
        ) : (
          <div className="aspect-video w-full bg-black" />
        )}
        {narration && !recordingVoice ? (
          <audio key={`${narration.url}-${local.size}`} ref={audioRef} preload="auto" src={ownVoiceUrl ?? src(narration.url)} crossOrigin={ownVoiceUrl ? undefined : "anonymous"} />
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {audioOptions.length > 0 ? (
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-muted">{t("tv.audio")}</legend>
            <div className="flex flex-wrap gap-2">
              {audioOptions.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={audioLang === lang}
                  onClick={() => setAudioLang(lang)}
                  className={`cira-tile rounded-xl px-3 py-2 text-sm font-bold ${audioLang === lang ? "is-selected" : ""}`}
                >
                  {lang === ORIGINAL ? t("tv.audio.original") : <span {...languageMeta(lang)}>{languageName(lang)}</span>}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}
        {video.subtitles.length > 0 ? (
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-muted">{t("tv.subtitles")}</legend>
            <div className="flex flex-wrap gap-2">
              {[OFF, ...video.subtitles.map((s) => s.language)].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={subtitleLang === lang}
                  onClick={() => setSubtitleLang(lang)}
                  className={`cira-tile rounded-xl px-3 py-2 text-sm font-bold ${subtitleLang === lang ? "is-selected" : ""}`}
                >
                  {lang === OFF ? t("tv.subtitles.off") : <span {...languageMeta(lang)}>{languageName(lang)}</span>}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>
      {ownVoiceUrl ? (
        <p className="w-fit rounded-md border border-dashed border-border px-2 py-1 text-sm text-success-ink"><Icon name="mic" size={16} className="inline align-text-bottom" /> {t("narration.ownTrack")}</p>
      ) : track?.status === "placeholder" ? (
        <p className="w-fit rounded-md border border-dashed border-border px-2 py-1 text-sm text-muted">{t("tv.placeholder")}</p>
      ) : null}

      {settings?.teacherMode && track ? (
        <section className="console space-y-2 rounded-xl p-3" aria-label={t("narration.videoTitle")}>
          <p className="font-sans text-sm font-bold text-foreground">
            <Icon name="mic" size={16} className="inline align-text-bottom" /> {t("narration.videoTitle")} — <span {...languageMeta(track.language)}>{languageName(track.language)}</span>
          </p>
          <p className="font-sans text-xs">{t("narration.videoHint")}</p>
          <NarrationRecorder
            key={track.language}
            storeKey={narrationKey.videoTrack(video.id, track.language)}
            maxMs={video.durationSeconds * 1000 + 2000}
            onStart={() => {
              setRecordingVoice(true);
              const v = videoRef.current;
              if (v) {
                v.muted = true;
                v.currentTime = 0;
                void v.play().catch(() => undefined);
              }
            }}
            onStop={() => {
              videoRef.current?.pause();
              setRecordingVoice(false);
            }}
            onChange={(n) => {
              setOwnVoices((prev) => {
                const next = new Map(prev);
                if (n) next.set(track.language, n);
                else next.delete(track.language);
                return next;
              });
            }}
          />
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {isCacheSupported() ? (
          saved ? (
            <>
              <span className="text-success-ink"><Icon name="check" size={18} className="me-2 inline-block align-middle" />{t("tv.downloaded", { size: formatNumber(saved.bytes / 1_000_000, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</span>
              <Button variant="ghost" onClick={() => void remove()}>
                {t("tv.remove")}
              </Button>
            </>
          ) : (
            <Button variant="secondary" disabled={!online || progress !== null || !canPlay} onClick={() => void download()}>
              {progress !== null ? t("tv.downloading", { percent: Math.round(progress * 100) }) : <><Icon name="download" size={18} className="me-2 inline-block align-middle" />{t("tv.download")}</>}
            </Button>
          )
        ) : null}
        {progress !== null ? (
          <div className="progress-track h-2 w-40" role="progressbar" aria-label={t("tv.download")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div className="progress-fill h-full" style={{ width: `${progress * 100}%` }} />
          </div>
        ) : null}
      </div>
      {failed ? <p className="text-danger-ink">{t("tv.downloadFailed")}</p> : null}

      <p>
        <span lang={languageMeta(description.language).lang} dir={languageMeta(description.language).dir}>
          {description.text}
        </span>
        <LanguageTag code={description.language} />
      </p>
      <dl className="grid gap-1 text-sm text-muted">
        <div>
          <dt className="inline font-bold">{t("tv.source")}: </dt>
          <dd className="inline">
            {video.source.pageUrl ? (
              <a href={video.source.pageUrl} target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer" className="underline">
                {video.source.credit}
              </a>
            ) : (
              video.source.credit
            )}
          </dd>
        </div>
        <div>
          <dt className="inline font-bold">{t("tv.license")}: </dt>
          <dd className="inline" dir="ltr">
            {video.license}
          </dd>
        </div>
      </dl>
      <p className="text-sm text-muted"><Icon name="lock" size={16} className="inline align-text-bottom" /> {t("tv.privacy")}</p>
    </div>
  );
}
