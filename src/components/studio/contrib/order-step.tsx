/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useState } from "react";
import { Icon } from "@/components/art/icon";
import { Button } from "@/components/ui/primitives";
import { moveInOrder } from "@/engine/contrib/build";
import { langAttrs } from "@/i18n/language-display";
import { useT } from "@/i18n/provider";

/** A level's lessons in order, moved with up and down buttons: done by tapping. */
export function OrderStep({ initial, titles, language, onDone }: { initial: string[]; titles: Record<string, string>; language: string; onDone: (order: string[]) => void }) {
  const t = useT();
  const [order, setOrder] = useState(initial);
  return (
    <div data-step="order" className="space-y-2">
      <ol className="space-y-1">
        {order.map((id, i) => {
          const title = titles[id] ?? id;
          return (
            <li key={id} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1">
              <span className="w-6 text-center font-mono text-sm text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate" {...langAttrs(language)}>
                {title}
              </span>
              <Button variant="ghost" className="!px-2 !py-1" disabled={i === 0} aria-label={t("contrib.order.up", { title })} onClick={() => setOrder(moveInOrder(order, id, -1))}>
                <Icon name="up" size={18} />
              </Button>
              <Button variant="ghost" className="!px-2 !py-1" disabled={i === order.length - 1} aria-label={t("contrib.order.down", { title })} onClick={() => setOrder(moveInOrder(order, id, 1))}>
                <Icon name="down" size={18} />
              </Button>
            </li>
          );
        })}
      </ol>
      <Button variant="secondary" onClick={() => onDone(order)}>
        <Icon name="check" size={20} /> {t("contrib.order.done")}
      </Button>
    </div>
  );
}
