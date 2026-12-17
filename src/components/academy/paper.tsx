/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/art/icon";
import { useT } from "@/i18n/provider";
import { updateProfile } from "@/lib/storage/academy-store";
import { useAcademy } from "@/components/academy/use-academy";

/**
 * Paper mode (docs/design/CIRA.md): long reading on a light ground with the accents darkened to
 * pass 4.5:1. The choice is kept on this device.
 */
export function PaperFrame({ children }: { children: ReactNode }) {
  const t = useT();
  const academy = useAcademy();
  const paper = !!academy?.profile.paper;
  return (
    <div
      data-paper={paper ? "on" : undefined}
      data-academy-paper={paper ? "on" : "off"}
      className="-mx-4 rounded-2xl px-4 py-4 transition-colors"
    >
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          aria-pressed={paper}
          onClick={() => void updateProfile({ paper: !paper })}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-panel px-4 text-sm font-bold"
        >
          <Icon name={paper ? "moon" : "book"} size={18} />
          {t("academy.paper")}
        </button>
      </div>
      {children}
    </div>
  );
}
