/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { useEffect, useState } from "react";
import { LightSignature } from "@/components/art/light-signature";
import { keyFingerprint, shortFingerprint } from "@/engine/academy/signing";

/**
 * A key shown as people compare it: its fingerprint as a light signature and its first sixteen
 * digits. A pen name alone proves nothing; the fingerprint shows which key signed.
 */
export function KeyBadge({
  publicKey,
  label,
  name,
  children,
  size = "w-16",
}: {
  publicKey: string;
  label: string;
  name?: string;
  children?: React.ReactNode;
  size?: string;
}) {
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void keyFingerprint(publicKey).then((f) => active && setFingerprint(f));
    return () => {
      active = false;
    };
  }, [publicKey]);
  return (
    <div className="flex items-start gap-3" data-key-fingerprint={fingerprint?.slice(0, 16) ?? ""}>
      {fingerprint ? (
        <LightSignature digest={fingerprint} label={label} className={`${size} shrink-0`} />
      ) : (
        <span className={`${size} aspect-square shrink-0`} />
      )}
      <div className="min-w-0 text-sm">
        {name ? (
          <p className="font-bold" dir="auto">
            {name}
          </p>
        ) : null}
        <p className="font-mono text-xs text-muted" dir="ltr">
          {fingerprint ? shortFingerprint(fingerprint) : ""}
        </p>
        {children}
      </div>
    </div>
  );
}
