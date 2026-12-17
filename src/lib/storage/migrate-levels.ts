/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Runs the move from age groups to levels on this device (src/engine/migrate-levels.ts). Called
 * once when the school opens; it is cheap when there is nothing to do and never talks to a server.
 */
import { entries, get, set, update } from "idb-keyval";
import { migrateLevels, type DeviceKv, type LevelMigrationReport } from "@/engine/migrate-levels";

const idb: DeviceKv = {
  entries: async () => (await entries()).map(([key, value]) => [String(key), value]),
  get: (key) => get(key),
  set: (key, value) => set(key, value),
  update: (key, change) => update(key, change),
};

let running: Promise<LevelMigrationReport> | null = null;

/** The same run is shared by every caller in one page, so two components never race each other. */
export function migrateDeviceLevels(): Promise<LevelMigrationReport> {
  running ??= migrateLevels(idb).catch((error: unknown) => {
    running = null;
    throw error;
  });
  return running;
}
