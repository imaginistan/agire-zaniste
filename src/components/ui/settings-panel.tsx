/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import { TransparentWall } from "@/components/wall/transparent-wall";
import Link from "next/link";
import { useState } from "react";
import { RowChev } from "@/components/kok/row-chev";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { Button, Card } from "@/components/ui/primitives";
import { useSettings } from "@/hooks/use-settings";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";
import { eraseAllProgress } from "@/lib/storage/progress-store";
import { saveWorkshopOffline } from "@/lib/storage/offline-store";
import { TeacherIdentityCard } from "@/components/teacher/teacher-identity-card";
import { LocalAiCard } from "@/components/teacher/local-ai-card";
import { SoundSwitch } from "@/components/sound/sound";
import { LanguageSelect } from "@/components/ui/language-select";
import { ScriptSelect } from "@/components/ui/script-select";

/** `showRecord`: the living record is advertised only where its strings are translated (isTranslated). */
export function SettingsPanel({ locale, showRecord = false }: { locale: UiLocale; showRecord?: boolean }) {
  const t = useT();
  const { settings, update } = useSettings();
  const [erased, setErased] = useState(false);

  async function reset() {
    if (!window.confirm(t("settings.resetConfirm"))) return;
    await eraseAllProgress();
    setErased(true);
  }

  return (
    <div className="kok-panels space-y-2">
      <Card>
        <LanguageSelect locale={locale} />
        <ScriptSelect locale={locale} className="mt-4" />
      </Card>

      <Card>
        <SoundSwitch variant="row" />
      </Card>

      <Card>
        <h2 className="font-bold">{t("settings.install")}</h2>
        <p className="text-sm text-muted">{t("settings.installHint")}</p>
        <InstallPrompt />
      </Card>

      <Card>
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-bold">{t("studio.teacherMode")}</span>
            <span className="text-sm text-muted">{t("studio.teacherModeHint")}</span>
          </span>
          <input
            type="checkbox"
            className="h-7 w-7"
            checked={!!settings?.teacherMode}
            onChange={(e) => {
              void update({ teacherMode: e.target.checked });
              if (e.target.checked) void saveWorkshopOffline(locale).catch(() => undefined);
            }}
            disabled={!settings}
          />
        </label>
      </Card>

      <Card>
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-bold">{t("settings.reduceMotion")}</span>
            <span className="text-sm text-muted">{t("settings.reduceMotionHint")}</span>
          </span>
          <input
            type="checkbox"
            className="h-7 w-7 accent-[var(--signal)]"
            checked={!!settings?.reduceMotion}
            onChange={(e) => void update({ reduceMotion: e.target.checked })}
            disabled={!settings}
          />
        </label>
      </Card>

      {settings?.teacherMode ? <TeacherIdentityCard locale={locale} /> : null}
      {settings?.teacherMode ? <LocalAiCard /> : null}

      {showRecord ? (
        <Link href={`/${locale}/record`} className="rowlink kok-panel-link" data-record-link>
          <span>
            {t("record.title")}
            <small>{t("record.linkHint")}</small>
          </span>
          <RowChev />
        </Link>
      ) : null}

      <TransparentWall />

      <Card>
        <h2 className="font-bold text-danger-ink">{t("settings.resetProgress")}</h2>
        <div className="mt-3 flex items-center gap-3">
          <Button variant="danger" onClick={() => void reset()}>
            <Icon name="trash" size={20} /> {t("settings.resetProgress")}
          </Button>
          {erased ? <span className="text-sm text-muted">{t("settings.resetDone")}</span> : null}
        </div>
      </Card>
    </div>
  );
}
