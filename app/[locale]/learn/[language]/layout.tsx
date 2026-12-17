/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { ReactNode } from "react";
import { RememberLearnLanguage } from "@/hooks/use-learn-language";

/** Opening any page of a language means the child chose to learn it: the device remembers. */
export default async function LearnLanguageLayout(props: { children: ReactNode; params: Promise<{ language: string }> }) {
  const { language } = await props.params;
  return (
    <>
      <RememberLearnLanguage code={language} />
      {props.children}
    </>
  );
}
