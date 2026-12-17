/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { pathToContinue } from "@/engine/guided-path";
import { useGuidedPaths } from "@/hooks/use-guided-paths";
import { useT } from "@/i18n/provider";

/**
 * One quiet line on the entrance: continue the learning path on this device that was touched last
 * and is not finished. Shows nothing when there is none, so the entrance is unchanged for anyone
 * who has not made a path.
 */
export function PathHomeEntry({ locale }: { locale: string }) {
  const t = useT();
  const { paths } = useGuidedPaths();
  const path = paths ? pathToContinue(paths) : undefined;
  if (!path) return null;
  return (
    <p className="rs-s path-entry" data-path-entry>
      <Link href={`/${locale}/path/${path.id}`} data-path-continue={path.id}>
        {t("path.continue")}:{" "}
        <span dir="auto">{path.title}</span>
      </Link>
    </p>
  );
}
