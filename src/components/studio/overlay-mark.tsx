/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import type { Overlay } from "@/content/use-overlay";
import { useT } from "@/i18n/provider";

/** The small "my changes" mark on anything the device overlay changed or added. */
export function MineMark() {
  const t = useT();
  return (
    <span data-mine-mark className="inline-flex w-fit items-center gap-1 rounded-md border border-[var(--ember)] px-2 py-0.5 text-xs font-bold text-[var(--ember)]">
      <Icon name="pencil" size={14} /> {t("contrib.mark.mine")}
    </span>
  );
}

/**
 * Says that this screen shows the teacher's own changes (on this device only) and switches
 * between them and the shipped version. Shown only where a kept contribution touches the screen.
 */
export function OverlayBar({ overlay, mine }: { overlay: Overlay; mine: boolean }) {
  const t = useT();
  if (!mine && overlay.view === "mine") return null;
  const shipped = overlay.view === "shipped";
  return (
    <div data-overlay-bar={shipped ? "shipped" : "mine"} className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[var(--ember)] px-3 py-2 text-sm">
      {shipped ? <span className="text-muted">{t("contrib.mark.showingShipped")}</span> : (
        <>
          <MineMark />
          <span className="text-muted">{t("contrib.mark.onlyHere")}</span>
        </>
      )}
      <button type="button" className="ms-auto rounded-lg px-2 py-1 font-bold underline" onClick={() => overlay.setView(shipped ? "mine" : "shipped")}>
        {shipped ? t("contrib.mark.showMine") : t("contrib.mark.showShipped")}
      </button>
    </div>
  );
}
