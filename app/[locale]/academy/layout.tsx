/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { KeepOffline } from "@/components/academy/keep-offline";

/** Every Academy page is kept for reading with no network once it has been opened. */
export default function AcademyLayout({ children }: LayoutProps<"/[locale]/academy">) {
  return (
    <>
      <KeepOffline />
      {children}
    </>
  );
}
