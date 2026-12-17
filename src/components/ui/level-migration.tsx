/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect } from "react";
import { migrateDeviceLevels } from "@/lib/storage/migrate-levels";

/**
 * Brings what an earlier version kept on this device forward to levels, once, when the school
 * opens (src/engine/migrate-levels.ts). It shows nothing, and the pages read both forms in the
 * meantime, so nothing waits for it.
 */
export function LevelMigration() {
  useEffect(() => {
    migrateDeviceLevels().catch(() => undefined);
  }, []);
  return null;
}
