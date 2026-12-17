/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";

import { useT } from "@/i18n/provider";

const STEPS = ["describe", "weave", "record", "publish"] as const;

/** Four nodes on a fibre thread: describe → weave → record → publish. */
export function StudioStepper({ current }: { current: number }) {
  const t = useT();
  return (
    <ol className="relative flex items-start justify-between gap-1" aria-label={t("studio.steps.label")}>
      <span aria-hidden="true" className="absolute inset-x-6 top-4 h-px bg-gradient-to-r from-[var(--ember)] rtl:bg-gradient-to-l via-[var(--border)] to-[var(--signal)]" />
      {STEPS.map((step, i) => {
        const state = i < current ? "done" : i === current ? "active" : "todo";
        return (
          <li key={step} className="relative z-10 flex flex-1 flex-col items-center gap-1 text-center" aria-current={state === "active" ? "step" : undefined}>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-sm font-bold ${
                state === "done"
                  ? "border-[var(--signal)] bg-[var(--panel-2)] text-success-ink"
                  : state === "active"
                    ? "animate-breathe border-[var(--ember)] bg-surface-2 text-primary-ink shadow-[0_0_18px_-2px_var(--ember)]"
                    : "border-border bg-surface text-muted"
              }`}
            >
              {state === "done" ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span className={`text-xs font-bold ${state === "todo" ? "text-muted" : "text-foreground"}`}>{t(`studio.steps.${step}`)}</span>
          </li>
        );
      })}
    </ol>
  );
}
