/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import type { GuidedPath } from "@/engine/guided-path";
import { pathStore } from "@/lib/storage/path-store";

const EVENT = "guided-paths-changed";

/**
 * The learning paths on this device, kept in step across components and tabs of the page.
 * `paths` is null until IndexedDB has answered, so a screen can wait instead of guessing.
 * `change` runs a pure edit on one path, stores the result and returns it.
 */
export function useGuidedPaths(): {
  paths: GuidedPath[] | null;
  save: (path: GuidedPath) => Promise<void>;
  change: (id: string, edit: (path: GuidedPath) => GuidedPath | undefined) => Promise<GuidedPath | undefined>;
  remove: (id: string) => Promise<void>;
} {
  const [paths, setPaths] = useState<GuidedPath[] | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      pathStore
        .list()
        .then((list) => active && setPaths(list))
        .catch(() => active && setPaths([]));
    load();
    window.addEventListener(EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(EVENT, load);
    };
  }, []);

  const save = useCallback(async (path: GuidedPath) => {
    await pathStore.save(path);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const change = useCallback(async (id: string, edit: (path: GuidedPath) => GuidedPath | undefined) => {
    const next = await pathStore.change(id, edit);
    window.dispatchEvent(new Event(EVENT));
    return next;
  }, []);
  const remove = useCallback(async (id: string) => {
    await pathStore.remove(id);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { paths, save, change, remove };
}
