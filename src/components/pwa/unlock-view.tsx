/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef } from "react";
import { KokMark } from "@/components/kok/kok-mark";
import { useT } from "@/i18n/provider";
import { inviteCodeFromHash } from "@/lib/access/access-code";

/**
 * Plain HTML form so it works before JavaScript loads and without the service worker.
 * An invite link (`/unlock#<code>`) fills the code and submits once; after a wrong code the
 * form waits for the visitor instead of submitting the same link again.
 */
export function UnlockView({ next, error }: { next: string; error: boolean }) {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const code = inviteCodeFromHash(window.location.hash);
    if (!code) return;
    // Drop the code from the address bar and history before anything else.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (error || !formRef.current || !codeRef.current) return;
    codeRef.current.value = code;
    formRef.current.requestSubmit();
  }, [error]);
  return (
    <div className="mx-auto max-w-sm pt-10 text-center">
      <KokMark className="mx-auto h-24 w-16" />
      <h1 className="mt-3 flex items-center justify-center gap-2 text-2xl font-extrabold">{t("unlock.title")}</h1>
      <p className="mt-2 text-muted">{t("unlock.body")}</p>
      <form ref={formRef} method="post" action="/api/unlock" className="mt-6 space-y-3">
        <input type="hidden" name="next" value={next} />
        <label className="block text-start">
          <span className="text-sm font-semibold">{t("unlock.code")}</span>
          <input
            ref={codeRef}
            name="code"
            type="password"
            required
            autoComplete="current-password"
            className="cira-input mt-1 w-full px-4 py-3 text-lg"
          />
        </label>
        {error ? <p className="text-danger-ink">{t("unlock.wrong")}</p> : null}
        <button type="submit" className="cira-btn touch-xl w-full px-5 py-3 text-lg">
          {t("unlock.submit")}
        </button>
      </form>
    </div>
  );
}
