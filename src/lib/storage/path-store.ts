/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { get, update } from "idb-keyval";
import { parsePathList, upsertPath, type GuidedPath } from "@/engine/guided-path";

/**
 * The learning paths of this device, as one list under one key in IndexedDB. Like all progress
 * they never leave the device. Every change goes through `update`, so two tabs cannot lose each
 * other's changes.
 */
export const PATHS_KEY = "guided-paths";

/** The part of idb-keyval the store uses, so the store can be tested without a browser. */
export interface KeyValue {
  get(key: string): Promise<unknown>;
  update(key: string, updater: (value: unknown) => unknown): Promise<void>;
}

export const idbKeyValue: KeyValue = {
  get: (key) => get(key),
  update: (key, updater) => update(key, updater),
};

export interface PathStore {
  list(): Promise<GuidedPath[]>;
  get(id: string): Promise<GuidedPath | undefined>;
  /** Adds the path or replaces the one with the same id. */
  save(path: GuidedPath): Promise<void>;
  /** Changes one path with a pure function; the result is stored only when the function returns a path. */
  change(id: string, change: (path: GuidedPath) => GuidedPath | undefined): Promise<GuidedPath | undefined>;
  remove(id: string): Promise<void>;
}

export function createPathStore(kv: KeyValue): PathStore {
  const list = async () => parsePathList(await kv.get(PATHS_KEY));
  return {
    list,
    async get(id) {
      return (await list()).find((p) => p.id === id);
    },
    async save(path) {
      await kv.update(PATHS_KEY, (stored) => upsertPath(parsePathList(stored), path));
    },
    async change(id, change) {
      let result: GuidedPath | undefined;
      await kv.update(PATHS_KEY, (stored) => {
        const paths = parsePathList(stored);
        const current = paths.find((p) => p.id === id);
        const next = current ? change(current) : undefined;
        if (!next) return paths;
        result = next;
        return upsertPath(paths, next);
      });
      return result;
    },
    async remove(id) {
      await kv.update(PATHS_KEY, (stored) => parsePathList(stored).filter((p) => p.id !== id));
    },
  };
}

export const pathStore: PathStore = createPathStore(idbKeyValue);
