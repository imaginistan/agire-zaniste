/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata } from "next";
import { project } from "@config/project";
import { UnlockView } from "@/components/pwa/unlock-view";

export const metadata: Metadata = { title: project.name, robots: { index: false, follow: false } };

export default async function UnlockPage(props: PageProps<"/unlock">) {
  const search = await props.searchParams;
  const next = typeof search.next === "string" ? search.next : "/";
  return <UnlockView next={next} error={search.error === "1"} />;
}
