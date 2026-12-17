/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Ed25519 signing and verification of credentials. Signing runs on the server
 * (needs ISSUER_PRIVATE_KEY); verification runs anywhere, including the
 * public /verify page, with the issuer's published public key.
 */
import * as ed from "@noble/ed25519";
import { canonicalize, fromBase64Url, toBase64Url, utf8 } from "@/credentials/encoding";
import type { OpenBadgeCredential } from "@/credentials/types";

/** did:key multicodec prefix for Ed25519 public keys (0xed 0x01). */
const ED25519_MULTICODEC = new Uint8Array([0xed, 0x01]);
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58(bytes: Uint8Array): string {
  let value = BigInt("0x" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(""));
  let out = "";
  while (value > 0n) {
    out = BASE58_ALPHABET[Number(value % 58n)] + out;
    value /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

export function didKeyFor(publicKey: Uint8Array): string {
  const prefixed = new Uint8Array(ED25519_MULTICODEC.length + publicKey.length);
  prefixed.set(ED25519_MULTICODEC);
  prefixed.set(publicKey, ED25519_MULTICODEC.length);
  return `did:key:z${base58(prefixed)}`;
}

export function signingBytes(credential: OpenBadgeCredential): Uint8Array {
  const { proof: _proof, ...unsigned } = credential;
  void _proof;
  return utf8(canonicalize(unsigned));
}

export async function signCredential(
  credential: OpenBadgeCredential,
  privateKeyBase64Url: string,
  now: Date = new Date(),
): Promise<OpenBadgeCredential> {
  const privateKey = fromBase64Url(privateKeyBase64Url);
  const publicKey = await ed.getPublicKeyAsync(privateKey);
  const signature = await ed.signAsync(signingBytes(credential), privateKey);
  return {
    ...credential,
    proof: {
      type: "Ed25519Signature2020",
      created: now.toISOString(),
      verificationMethod: `${didKeyFor(publicKey)}#${didKeyFor(publicKey).slice("did:key:".length)}`,
      proofPurpose: "assertionMethod",
      proofValue: toBase64Url(signature),
    },
  };
}

export async function verifyCredentialSignature(credential: OpenBadgeCredential, publicKeyBase64Url: string): Promise<boolean> {
  if (!credential.proof) return false;
  try {
    return await ed.verifyAsync(fromBase64Url(credential.proof.proofValue), signingBytes(credential), fromBase64Url(publicKeyBase64Url));
  } catch {
    return false;
  }
}

export async function publicKeyFromPrivate(privateKeyBase64Url: string): Promise<string> {
  return toBase64Url(await ed.getPublicKeyAsync(fromBase64Url(privateKeyBase64Url)));
}
