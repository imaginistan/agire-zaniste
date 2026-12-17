/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/art/icon";
import { canPlay, playCardAudio, type AudioSource, type Playable } from "@/lib/audio/player";
import { useI18n } from "@/i18n/provider";

/** Re-renders when the device's speech voices arrive (they load after the page on most browsers). */
function useVoicesVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    const bump = () => setVersion((v) => v + 1);
    speechSynthesis.addEventListener("voiceschanged", bump);
    const timer = window.setTimeout(bump, 0);
    return () => {
      window.clearTimeout(timer);
      speechSynthesis.removeEventListener("voiceschanged", bump);
    };
  }, []);
  return version;
}

/**
 * The listen control. It plays the word's recording, or a device voice of exactly the lesson's
 * language. When neither exists it says so ("no recording yet") and invites a recording in the
 * teachers' workshop, instead of a wrong-language voice or a beep pretending to be the word.
 */
export function AudioButton({
  item,
  speechLang,
  size = "md",
  className = "",
}: {
  item: Playable;
  speechLang?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const { t, locale } = useI18n();
  const voices = useVoicesVersion();
  const [playing, setPlaying] = useState(false);
  const [source, setSource] = useState<AudioSource | null>(null);
  const hasRecording = !!(item.audioUrl || item.audioData);
  // Device voices are only known in the browser, after they load; a recording needs no voice.
  const available = source !== "none" && (hasRecording || (voices > 0 && canPlay(item, speechLang)));
  const dims = size === "lg" ? "h-20 w-20" : "h-14 w-14";

  async function play(e: React.MouseEvent) {
    e.stopPropagation();
    if (playing) return;
    setPlaying(true);
    try {
      setSource(await playCardAudio(item, { speechLang }));
    } finally {
      setPlaying(false);
    }
  }

  if (!available) {
    return (
      <span className={`inline-flex flex-wrap items-center justify-center gap-2 ${className}`} data-audio="none" onClick={(e) => e.stopPropagation()}>
        <span role="img" aria-label={t("game.noRecording")} className={`inline-flex items-center justify-center rounded-full border-2 border-dashed border-line-strong text-muted ${dims}`}>
          <Icon name="soundOff" size={26} />
        </span>
        <Link
          href={`/${locale}/studio`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-3 text-sm font-bold text-signal"
          title={t("game.recordInvite")}
          data-record-invite=""
        >
          <Icon name="mic" size={18} />
          <span>
            {t("game.noRecording")} · {t("game.recordOpen")}
          </span>
        </Link>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={play}
      aria-label={t("game.playAudio")}
      data-audio="ready"
      className={`cira-listen inline-flex items-center justify-center ${dims} ${playing ? "animate-pop" : ""} ${className}`}
    >
      <Icon name="sound" size={size === "lg" ? 40 : 28} />
    </button>
  );
}
