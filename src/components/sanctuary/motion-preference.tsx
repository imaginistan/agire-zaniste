/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect } from "react";
import { useSettings } from "@/hooks/use-settings";

/** Applies the in-app "reduce motion" setting to <html data-motion>, on top of the system setting. */
export function MotionPreference() {
  const { settings } = useSettings();
  const reduced = !!settings?.reduceMotion;
  useEffect(() => {
    if (reduced) document.documentElement.dataset.motion = "reduced";
    else delete document.documentElement.dataset.motion;
  }, [reduced]);
  return null;
}
