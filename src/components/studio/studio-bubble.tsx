/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { StudioPanel } from "@/components/studio/studio-panel";
import { useSettings } from "@/hooks/use-settings";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";
import { Icon } from "@/components/art/icon";

/**
 * The floating "AI teacher assistant" bubble in the bottom corner. Only shown
 * when teacher mode is switched on in Settings, so children never see it.
 */
export function StudioBubble({ locale }: { locale: UiLocale }) {
  const { settings } = useSettings();
  const pathname = usePathname();
  const t = useT();
  const [open, setOpen] = useState(false);

  if (!settings?.teacherMode || pathname?.startsWith(`/${locale}/studio`)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? t("studio.close") : t("studio.open")}
        className="no-print touch-xl fixed bottom-20 end-4 z-40 min-[900px]:bottom-5 min-[900px]:end-5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[var(--ember)] bg-surface-2 text-3xl text-foreground shadow-[0_0_28px_-4px_var(--ember)] transition hover:scale-105"
      >
        {open ? <Icon name="close" className="h-8 w-8" /> : <Icon name="flame" className="animate-breathe h-9 w-9" />}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={t("studio.title")}
          className="no-print fixed inset-0 z-40 flex flex-col bg-background/95 backdrop-blur-md sm:inset-auto sm:bottom-24 sm:end-5 sm:h-[80vh] sm:w-[520px] sm:rounded-card sm:border sm:border-[var(--ember)] sm:shadow-[0_0_40px_-10px_var(--ember)]"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 font-bold">
            <Icon name="flame" className="h-6 w-6" /> {t("studio.title")}
          </h2>
            <button type="button" className="rounded-xl px-3 py-1 hover:bg-surface" onClick={() => setOpen(false)}>
              {t("studio.close")}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-24 pt-5">
            <StudioPanel compact />
          </div>
        </div>
      ) : null}
    </>
  );
}
