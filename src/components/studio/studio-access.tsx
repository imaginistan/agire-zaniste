/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import type { StudioStatus } from "@/lib/studio/protocol";

/**
 * What the studio may ask of this school's server. "locked": the teacher types the studio code
 * once; it is kept in this device's settings only. "not-configured": the server offers nothing to
 * studios, and the workshop uses its own paths (lexicon, the teacher's own AI, the lesson file).
 */
export function StudioAccess({ status, onCode }: { status: StudioStatus | null; onCode: (code: string) => void }) {
  const t = useT();
  const [code, setCode] = useState("");
  if (!status || status.studio === "open") return null;
  if (status.studio === "not-configured") {
    return (
      <p className="console rounded-xl px-3 py-2 text-sm" data-studio-access="not-configured">
        {t("studio.access.notConfigured")}
      </p>
    );
  }
  return (
    <form
      className="console space-y-2 rounded-xl px-3 py-2 text-sm"
      data-studio-access="locked"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) onCode(code.trim());
        setCode("");
      }}
    >
      <p className="font-sans text-foreground">{t("studio.access.locked")}</p>
      <label className="block">
        <span className="font-bold">{t("studio.access.codeLabel")}</span>
        <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" dir="ltr" className="cira-input mt-1 w-full px-3 py-2" />
      </label>
      {status.wrongCode ? <p className="text-danger-ink">{t("studio.access.wrongCode")}</p> : null}
      <Button type="submit" variant="secondary" disabled={!code.trim()}>
        {t("studio.access.unlock")}
      </Button>
    </form>
  );
}
