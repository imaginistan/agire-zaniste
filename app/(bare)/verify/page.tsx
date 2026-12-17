/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { DocumentTitle } from "@/i18n/browser-locale-provider";
import { VerifyView } from "@/components/verify/verify-view";

export default function VerifyPage() {
  return (
    <>
      <DocumentTitle messageKey="verify.title" />
      <VerifyView />
    </>
  );
}
