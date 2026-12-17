/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LearnLink } from "@/components/ui/learn-link";
import { Sprout } from "@/components/kok/sprout";
import { KOK_GATES, STUDY_VERB, isGrowingPlace, isKokGate, placesFor } from "@/engine/kok/gates";
import { INK } from "@/engine/kok/ink";
import { UI_LOCALES, isUiLocale } from "@/i18n/config";
import { isTranslated, translatorFor } from "@/i18n/messages";

export function generateStaticParams() {
  return UI_LOCALES.flatMap((locale) => KOK_GATES.map((gate) => ({ locale, gate })));
}

export async function generateMetadata(props: PageProps<"/[locale]/gate/[gate]">): Promise<Metadata> {
  const { locale, gate } = await props.params;
  if (!isUiLocale(locale) || !isKokGate(gate)) return {};
  return { title: translatorFor(locale)(`kok.gate.${gate}`) };
}

/**
 * What stands behind one gate: the parts of the school that belong to its verb. The way back to the
 * entrance is the shell's trail above the page (src/components/ui/shell-nav.tsx).
 */
export default async function GatePage(props: PageProps<"/[locale]/gate/[gate]">) {
  const { locale, gate } = await props.params;
  if (!isUiLocale(locale) || !isKokGate(gate)) notFound();
  const t = translatorFor(locale);
  const verb = STUDY_VERB[gate];

  return (
    <div className="kok kok-gate" data-verb={verb}>
      <header className="sec-head" data-v={verb}>
        {/* Drawn by the ink engine from numbers only. */}
        <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: INK.twig(verb) }} />
        <div className="sh-t">
          <h1>{t(`kok.gate.${gate}`)}</h1>
          <p className="lead">{t(`kok.lead.${gate}`)}</p>
        </div>
      </header>
      <ul className="gate-list">
        {placesFor(gate, (key) => isTranslated(locale, key)).map((place) => {
          const inner = (
            <>
              <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: INK.glyph(verb, { fill: true, cls: "row-g" }) }} />
              <span className="gl-t">
                <b>{t(place.titleKey)}</b>
                {isGrowingPlace(place.path) ? (
                  <span className="grow-note" data-growing-place={place.path}>
                    <Sprout />
                    {t("kok.growingTool")}
                  </span>
                ) : null}
              </span>
            </>
          );
          return (
            <li key={place.path} data-place={place.path || "lessons"}>
              {place.path === "" ? <LearnLink locale={locale} className="">{inner}</LearnLink> : <Link href={`/${locale}${place.path}`}>{inner}</Link>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
