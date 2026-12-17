/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
/**
 * Pictures with their credit line. A page that shows a lesson provides the credits of its parts
 * (`PartCreditsProvider`); every content picture (`Picture` in primitives.tsx draws one through
 * `CreditedImage`) then finds its own credit by address and shows the compact line under it.
 * Without a credit the picture is the plain image it always was. Pictures often sit inside answer
 * buttons, so the line is plain text and hidden from screen readers (it would become part of the
 * button's name); the "Where this comes from" panel at the end of the page carries the same credit
 * with its links, for everyone.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PartProvenance } from "@/content/schema/provenance.schema";
import { AttributionLine } from "@/components/attribution/attribution";

const PartCredits = createContext<ReadonlyMap<string, PartProvenance>>(new Map());

export function PartCreditsProvider({ parts, children }: { parts: readonly PartProvenance[] | undefined; children: ReactNode }) {
  const map = useMemo(() => new Map((parts ?? []).map((p) => [p.ref, p])), [parts]);
  return <PartCredits.Provider value={map}>{children}</PartCredits.Provider>;
}

export function CreditedImage({ src, alt }: { src: string; alt: string }) {
  const credit = useContext(PartCredits).get(src);
  // eslint-disable-next-line @next/next/no-img-element -- content images are arbitrary files under /content
  const image = <img src={src} alt={alt} className="h-24 w-24 object-contain" loading="lazy" />;
  if (!credit) return image;
  return (
    <span className="inline-flex max-w-[12rem] flex-col items-center gap-1">
      {image}
      <span aria-hidden="true" className="block">
        <AttributionLine part={credit} className="text-center" linked={false} />
      </span>
    </span>
  );
}
