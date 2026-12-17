/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect } from "react";
import { Icon } from "@/components/art/icon";
import { useSettings } from "@/hooks/use-settings";
import { useT } from "@/i18n/provider";
import { installGestureUnlock, playInterfaceSound, setInterfaceSoundEnabled } from "@/lib/audio/interface-sound";
import type { SoundKind } from "@/lib/audio/voices";

/** Keeps the player in step with the sound switch and opens audio on the first touch. Renders nothing. */
export function SoundSync() {
  const { settings } = useSettings();
  const on = settings?.sound !== false;
  useEffect(() => {
    setInterfaceSoundEnabled(on);
    document.documentElement.dataset.sound = on ? "on" : "off";
  }, [on]);
  useEffect(() => installGestureUnlock(), []);
  return null;
}

/** Plays interface sounds in the school's one voice. */
export function useInterfaceSound(): (kind: SoundKind) => void {
  return useCallback((kind: SoundKind) => void playInterfaceSound(kind), []);
}

/** The sound switch: an icon button in the header, and a labelled switch in Settings. */
export function SoundSwitch({ variant = "icon" }: { variant?: "icon" | "row" }) {
  const t = useT();
  const { settings, update } = useSettings();
  const on = settings?.sound !== false;
  const play = useInterfaceSound();
  const toggle = () => {
    const next = !on;
    setInterfaceSoundEnabled(next);
    if (next) play("tap");
    void update({ sound: next });
  };
  if (variant === "row") {
    return (
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block font-bold">{t("sound.label")}</span>
          <span className="text-sm text-muted">{t("sound.hint")}</span>
        </span>
        <input type="checkbox" role="switch" className="h-7 w-7 accent-[var(--ember)]" checked={on} onChange={toggle} disabled={!settings} data-sound-switch="" />
      </label>
    );
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={t("sound.label")}
      title={t(on ? "sound.on" : "sound.off")}
      disabled={!settings}
      data-sound-toggle=""
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel text-foreground"
    >
      <Icon name={on ? "sound" : "soundOff"} size={20} />
    </button>
  );
}
