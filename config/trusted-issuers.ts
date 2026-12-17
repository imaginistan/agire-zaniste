/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Issuers whose diplomas this deployment shows as valid (green on /verify).
 *
 * The deployment's own issuer is always trusted; its key is read from this origin's
 * /.well-known/issuer.json, or from NEXT_PUBLIC_ISSUER_PUBLIC_KEY when set at build time (then
 * /verify checks signed diplomas with no network at all). Other schools are trusted only when
 * listed here, each with the id of its issuer profile, the name to show and its Ed25519 public
 * key (base64url, as its /.well-known/issuer.json publishes it). The list is empty by default.
 *
 * A diploma from any other issuer may still carry an intact signature, but /verify then says
 * that this school does not know the issuer, and never shows the name the diploma claims.
 */
export interface TrustedIssuer {
  /** The issuer profile URL, exactly as in credential.issuer.id. */
  id: string;
  /** The name /verify shows for this issuer. */
  name: string;
  /** Ed25519 public key, base64url (43 characters). */
  publicKey: string;
}

export const trustedIssuers: TrustedIssuer[] = [];

/** The own issuer's public key baked in at build time, if the operator provided it. */
export const ownIssuerPublicKey: string | null = process.env.NEXT_PUBLIC_ISSUER_PUBLIC_KEY?.trim() || null;
