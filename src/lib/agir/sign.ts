/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Ed25519 signatures for Agir packages. A signature answers one question only: "was this
 * manifest signed by the holder of this key?" Whether that key belongs to a teacher you
 * trust is decided by people (a teacher shows their key or its seal in class), not here.
 * An unsigned package is still usable: its files are checked against the manifest either way.
 */
import * as ed from "@noble/ed25519";
import { fromBase64Url, toBase64Url, utf8 } from "@/credentials/encoding";
import { manifestSigningText, type AgirEnvelope, type AgirManifest } from "@/lib/agir/manifest";

export interface AgirKeyPair {
  privateKey: string;
  publicKey: string;
}

/** A fresh signing key, made on the device and never sent anywhere. */
export async function generateAgirKey(): Promise<AgirKeyPair> {
  const secret = crypto.getRandomValues(new Uint8Array(32));
  return { privateKey: toBase64Url(secret), publicKey: toBase64Url(await ed.getPublicKeyAsync(secret)) };
}

export async function signManifest(manifest: AgirManifest, privateKeyBase64Url: string, hops = 0): Promise<AgirEnvelope> {
  const secret = fromBase64Url(privateKeyBase64Url);
  const publicKey = await ed.getPublicKeyAsync(secret);
  const value = await ed.signAsync(utf8(manifestSigningText(manifest)), secret);
  return { manifest, signature: { algorithm: "Ed25519", publicKey: toBase64Url(publicKey), value: toBase64Url(value) }, hops };
}

export type SignatureStatus = "valid" | "invalid" | "unsigned";

export async function verifySignature(envelope: AgirEnvelope): Promise<SignatureStatus> {
  if (!envelope.signature) return "unsigned";
  try {
    const ok = await ed.verifyAsync(fromBase64Url(envelope.signature.value), utf8(manifestSigningText(envelope.manifest)), fromBase64Url(envelope.signature.publicKey));
    return ok ? "valid" : "invalid";
  } catch {
    return "invalid";
  }
}
