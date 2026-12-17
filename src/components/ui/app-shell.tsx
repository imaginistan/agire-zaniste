/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { project } from "@config/project";
import { ByCollective } from "@/components/attribution/by-collective";
import { KokMark } from "@/components/kok/kok-mark";
import { HydrationMarker } from "@/components/pwa/hydration-marker";
import { ServiceWorkerRegistrar } from "@/components/pwa/service-worker-registrar";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { StudioBubble } from "@/components/studio/studio-bubble";
import { ShellMenu } from "@/components/ui/shell-menu";
import { RouteFocus, ShellFoot, ShellNav, ShellSkip, ShellTrail } from "@/components/ui/shell-nav";
import { MotionPreference } from "@/components/sanctuary/motion-preference";
import { SoundSync } from "@/components/sound/sound";
import { INK } from "@/engine/kok/ink";
import type { UiLocale } from "@/i18n/config";
import { isTranslated, translatorFor } from "@/i18n/messages";

/** The ground line the Kök study uses as a divider, as a mask image (it takes the rule colour of either theme). */
const GROUND = INK.groundMask();

/**
 * The one shell of every inner page (docs/design/KOK.md "One shell"): the Kök study's quiet top bar
 * with the mark and the school's name leading back to the entrance, the five gates (text links on
 * wide screens, a bottom bar with the verbs' glyphs on phones) and the one Menu button (language,
 * script, profile, record, settings, charter, credits and the founders' attribution);
 * under it the trail that names the gate a page belongs to. The footer stands on the entrance and
 * on /about only (docs/DECISIONS.md #74); everywhere else the attribution is in the Menu. Every page sits on the same Kök paper with
 * the study's serif. The entrance draws its own top over the tree, so these bars step aside there
 * (app/kok.css). There is no other interface: the school looks the same for every person.
 */
export function AppShell({ locale, children }: { locale: UiLocale; children: ReactNode }) {
  const t = translatorFor(locale);
  // The living record is named only where its words are translated ("Not advertised until translated").
  const record = isTranslated(locale, "record.") ? { href: `/${locale}/record`, label: t("record.title") } : { href: `/${locale}/diploma`, label: t("diploma.title") };
  return (
    <div className="kok-shell flex min-h-full flex-1 flex-col" style={{ "--ground": GROUND } as CSSProperties}>
      <ShellSkip locale={locale} />
      <RouteFocus />
      <HydrationMarker />
      <MotionPreference />
      <SoundSync />
      <ServiceWorkerRegistrar />
      <OfflineBanner />
      <header className="kok top shell-top no-print">
        <div className="top-in">
          <Link className="brand" href={`/${locale}`} aria-label={`${project.name}, ${t("kok.entrance")}`} data-shell-mark="">
            <KokMark />
            <span aria-hidden="true">{project.name}</span>
          </Link>
          <ShellNav locale={locale} placement="top" />
          <span className="hm-right">
            <ShellMenu locale={locale} />
          </span>
        </div>
      </header>
      <ShellTrail locale={locale} />
      <main id="main" tabIndex={-1} className="shell-main mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6">
        {children}
      </main>
      <ShellFoot locale={locale}>
        <footer className="kok foot shell-foot no-print">
          <div className="foot-in">
            <nav aria-label={t("kok.footer")}>
              <Link href={`/${locale}/about`}>{t("kok.charter")}</Link>
              <Link href={record.href}>{record.label}</Link>
            </nav>
            <p>{t("kok.promise")}</p>
            <p className="foot-credit">
              {project.name} · {t("diploma.founded", { name: project.founderName })} · {project.codeLicense}
            </p>
            <ByCollective label={t("project.byCollective", { name: project.collectiveName })} />
          </div>
        </footer>
      </ShellFoot>
      <ShellNav locale={locale} placement="bottom" />
      <StudioBubble locale={locale} />
    </div>
  );
}
