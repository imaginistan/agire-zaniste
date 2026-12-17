/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * One open translation project: read once from the device, changed by pure engine functions, and
 * written back a moment after the last change. Only the chapter parts that changed are written
 * (translation-store.ts), so typing in a 100-page book writes one small value.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { TranslationProject } from "@/engine/translation/project";
import { loadProject, saveChapters, saveProject } from "@/lib/storage/translation-store";

const SAVE_DELAY_MS = 400;

export type Change = (project: TranslationProject) => TranslationProject;

export interface OpenProject {
  project: TranslationProject | null;
  missing: boolean;
  /** Applies a change. `chapters` names the chapter parts it touched; "all" rewrites the whole project; [] writes the description only (glossary, queue). */
  change: (fn: Change, chapters: number[] | "all") => void;
  /** Writes what is pending at once (before leaving the screen or saving a file). */
  flush: () => Promise<void>;
}

export function useProject(id: string): OpenProject {
  const [project, setProject] = useState<TranslationProject | null>(null);
  const [missing, setMissing] = useState(false);
  const dirty = useRef<{ any: boolean; all: boolean; chapters: Set<number> }>({ any: false, all: false, chapters: new Set() });
  const latest = useRef<TranslationProject | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    loadProject(id)
      .then((p) => {
        if (!active) return;
        if (p) setProject(p);
        else setMissing(true);
      })
      .catch(() => active && setMissing(true));
    return () => {
      active = false;
    };
  }, [id]);

  const write = useCallback(async () => {
    const p = latest.current;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!p) return;
    const { any, all, chapters } = dirty.current;
    dirty.current = { any: false, all: false, chapters: new Set() };
    if (all) await saveProject(p);
    else if (any) await saveChapters(p, chapters);
  }, []);

  // Every change schedules one write of what changed since the last one.
  useEffect(() => {
    latest.current = project;
    if (!project || !dirty.current.any) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void write(), SAVE_DELAY_MS);
  }, [project, write]);

  // Leaving the screen writes what is pending.
  useEffect(() => {
    const leave = () => void write();
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      void write();
    };
  }, [write]);

  const change = useCallback((fn: Change, chapters: number[] | "all") => {
    dirty.current.any = true;
    if (chapters === "all") dirty.current.all = true;
    else for (const c of chapters) dirty.current.chapters.add(c);
    setProject((p) => (p ? fn(p) : p));
  }, []);

  return { project, missing, change, flush: write };
}
