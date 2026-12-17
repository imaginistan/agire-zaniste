/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import { GamePlayer } from "@/components/games/game-player";
import { CreditedLesson } from "@/components/attribution/credited-player";
import { OverlayBar } from "@/components/studio/overlay-mark";
import { LinkButton } from "@/components/ui/primitives";
import { myLessons } from "@/content/overlay";
import { getLanguage } from "@/content/registry";
import { useOverlay } from "@/content/use-overlay";
import { useT } from "@/i18n/provider";

/** A lesson made on this device, read from the overlay by the address's language and id. */
export function MyLessonPlayer({ locale }: { locale: string }) {
  const t = useT();
  const overlay = useOverlay();
  const [want, setWant] = useState<{ language: string; id: string } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // Read once from the address after hydration (the page itself is the same for every lesson).
    // A link made before levels also says `ageGroup=…`; it is not needed to find the lesson.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWant({ language: q.get("language") ?? "", id: q.get("id") ?? "" });
  }, []);
  if (!overlay.ready || !want) return null;
  const lesson = myLessons(overlay.kept).find((l) => l.language === want.language && l.id === want.id);
  const language = lesson ? getLanguage(lesson.language) : undefined;
  const back = `/${locale}/learn/${want.language}`;
  if (!lesson || !language) {
    return (
      <div className="cira-card space-y-3 p-6">
        <p>{t("contrib.play.missing")}</p>
        <LinkButton href={`/${locale}/studio`} variant="secondary">
          {t("contrib.play.toWorkshop")}
        </LinkButton>
      </div>
    );
  }
  if (overlay.view === "shipped") {
    return (
      <div className="space-y-3">
        <OverlayBar overlay={overlay} mine={false} />
        <p className="cira-card p-6">{t("contrib.play.hiddenShipped")}</p>
      </div>
    );
  }
  return (
    <div data-content-dir={language.dir} dir={language.dir}>
      <OverlayBar overlay={overlay} mine />
      <CreditedLesson lesson={lesson}>
        <GamePlayer lesson={lesson} language={language} backHref={back} />
      </CreditedLesson>
    </div>
  );
}
