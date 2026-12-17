/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The one hook the content loaders call to get this device's overlay: the kept contributions (in
 * order) and whether the person chose to see the shipped version instead. Reads IndexedDB, so it
 * works offline and survives reloads; follows changes made in this tab and in others.
 */
import { useEffect, useState } from "react";
import { active } from "@/engine/contrib/log";
import type { Contribution } from "@/engine/contrib/schema";
import { getView, loadLog, onContributionsChanged, setView, type OverlayView } from "@/lib/storage/contrib-store";

export interface Overlay {
  /** False until the device's log has been read (screens show the shipped content meanwhile). */
  ready: boolean;
  /** The contributions to apply: the kept ones, or none when the shipped version is chosen. */
  contributions: Contribution[];
  /** All kept contributions, whatever the view (for the "my changes" count). */
  kept: Contribution[];
  view: OverlayView;
  setView: (view: OverlayView) => void;
}

export function useOverlay(): Overlay {
  const [kept, setKept] = useState<Contribution[]>([]);
  const [view, setViewState] = useState<OverlayView>("mine");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const read = () =>
      Promise.all([loadLog(), getView()])
        .then(([log, v]) => {
          if (!alive) return;
          setKept(active(log));
          setViewState(v);
        })
        .catch(() => undefined)
        .finally(() => alive && setReady(true));
    void read();
    const stop = onContributionsChanged(() => void read());
    return () => {
      alive = false;
      stop();
    };
  }, []);

  return { ready, kept, contributions: view === "mine" ? kept : [], view, setView: (v) => void setView(v) };
}
