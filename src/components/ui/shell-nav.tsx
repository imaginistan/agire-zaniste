/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { KokMark } from "@/components/kok/kok-mark";
import { KOK_GATES, STUDY_VERB, gateOfPath, type KokGate } from "@/engine/kok/gates";
import { INK } from "@/engine/kok/ink";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";

/** The ink engine's drawings are SVG strings made from numbers only (src/engine/kok/ink.js). */
function Ink({ svg }: { svg: string }) {
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function GateGlyph({ gate }: { gate: KokGate }) {
  const verb = STUDY_VERB[gate];
  return (
    <span className="nv-i" aria-hidden="true">
      <Ink svg={INK.glyph(verb, { fill: false, cls: "g-off" })} />
      <Ink svg={INK.glyph(verb, { fill: true, cls: "g-on" })} />
    </span>
  );
}

function useCurrentGate(locale: UiLocale): { gate: KokGate | undefined; onGatePage: boolean } {
  const pathname = usePathname() ?? `/${locale}`;
  const gate = gateOfPath(pathname);
  return { gate, onGatePage: gate !== undefined && pathname.split(/[?#]/)[0].replace(/\/$/, "") === `/${locale}/gate/${gate}` };
}

/**
 * The five gates as the school's one navigation (the Kök study's navHtml): text links in the top bar
 * on wide screens, a bottom bar with the verbs' glyphs on phones. The gate that owns the page on
 * screen is marked: "page" on the gate's own page, "location" anywhere behind it.
 */
export function ShellNav({ locale, placement }: { locale: UiLocale; placement: "top" | "bottom" }) {
  const t = useT();
  const { gate: current, onGatePage } = useCurrentGate(locale);
  return (
    <nav aria-label={t("kok.gates")} className={placement === "top" ? "nav-top" : "kok nav-bottom shell-bottom no-print"} data-shell-nav={placement}>
      {KOK_GATES.map((gate) => (
        <Link
          key={gate}
          href={`/${locale}/gate/${gate}`}
          className={`nv nv-${STUDY_VERB[gate]}`}
          data-gate={gate}
          aria-current={current === gate ? (onGatePage ? "page" : "location") : undefined}
        >
          <GateGlyph gate={gate} />
          <span className="nv-w">{t(`kok.gate.${gate}`)}</span>
        </Link>
      ))}
    </nav>
  );
}

/**
 * Where a page stands: the entrance, then the gate it belongs to. Shown on every page behind a gate,
 * so the way back is always one tap away and nobody has to guess which part of the school they are in.
 */
export function ShellTrail({ locale }: { locale: UiLocale }) {
  const t = useT();
  const { gate, onGatePage } = useCurrentGate(locale);
  if (!gate) return null;
  return (
    <nav aria-label={t("kok.where")} className="kok trail no-print" data-trail={gate}>
      <div className="trail-in">
        <Link href={`/${locale}`} className="back" data-trail-entrance="">
          <KokMark />
          {t("kok.entrance")}
        </Link>
        <span className="trail-sep" aria-hidden="true">
          /
        </span>
        <Link href={`/${locale}/gate/${gate}`} className="back trail-gate" data-trail-gate={gate} aria-current={onGatePage ? "page" : undefined}>
          <GateGlyph gate={gate} />
          {t(`kok.gate.${gate}`)}
        </Link>
      </div>
    </nav>
  );
}

/**
 * "Skip to content": on the entrance it leads to the five gates, on every other page to the page's
 * main content. The target takes the focus (both have tabindex="-1").
 */
export function ShellSkip({ locale }: { locale: UiLocale }) {
  const t = useT();
  const pathname = usePathname() ?? `/${locale}`;
  const entrance = pathname.replace(/\/$/, "") === `/${locale}`;
  return (
    <a href={entrance ? "#kok-gates" : "#main"} className="kok-skip" data-skip-link="">
      {t("nav.skipToContent")}
    </a>
  );
}

/**
 * After moving to another page inside the school, the focus goes to the new page's heading, so a
 * screen reader starts there and a keyboard continues from there. The first page of a visit is left
 * alone: the browser starts at the top as always.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const heading = document.querySelector<HTMLElement>("main h1");
    if (!heading) return;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}

/**
 * The footer stands on the entrance and on /about, and nowhere else: an inner page carries no footer
 * (docs/DECISIONS.md #74). The founders' attribution is still one tap away on every page, in the Menu.
 */
export function ShellFoot({ locale, children }: { locale: UiLocale; children: ReactNode }) {
  const pathname = (usePathname() ?? `/${locale}`).split(/[?#]/)[0].replace(/\/$/, "");
  return pathname === `/${locale}` || pathname === `/${locale}/about` ? <>{children}</> : null;
}
