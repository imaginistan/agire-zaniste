/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useEffect, useState } from "react";
import type { AgirKeyPair } from "@/lib/agir/sign";
import {
  EVENT,
  getLearnerKey,
  getProfile,
  getRecord,
  type AcademyProfile,
  type LearningRecord,
} from "@/lib/storage/academy-store";

export interface AcademyState {
  record: LearningRecord;
  key: AgirKeyPair | null;
  profile: AcademyProfile;
}

/** The learning record, key and preferences on this device, kept in step across components. */
export function useAcademy(): AcademyState | null {
  const [state, setState] = useState<AcademyState | null>(null);
  useEffect(() => {
    let active = true;
    const load = () =>
      Promise.all([getRecord(), getLearnerKey(), getProfile()])
        .then(([record, key, profile]) => active && setState({ record, key, profile }))
        .catch(() => undefined);
    void load();
    window.addEventListener(EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(EVENT, load);
    };
  }, []);
  return state;
}
