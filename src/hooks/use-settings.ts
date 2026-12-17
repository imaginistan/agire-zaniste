/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { getSettings, updateSettings, type DeviceSettings } from "@/lib/storage/progress-store";

const EVENT = "device-settings-changed";

/** Device settings (teacher mode, names) with cross-component sync. */
export function useSettings(): { settings: DeviceSettings | null; update: (patch: Partial<DeviceSettings>) => Promise<void> } {
  const [settings, setSettings] = useState<DeviceSettings | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => getSettings().then((s) => active && setSettings(s)).catch(() => undefined);
    load();
    window.addEventListener(EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(EVENT, load);
    };
  }, []);

  const update = useCallback(async (patch: Partial<DeviceSettings>) => {
    const next = await updateSettings(patch);
    setSettings(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { settings, update };
}
