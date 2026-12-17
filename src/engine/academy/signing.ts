/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Ed25519 signatures for the Academy's learning record, with domain separation: the same device
 * key also signs Agir packages, so every signed Academy object is prefixed with its own purpose
 * ("…/entry/v1", "…/review/v1") before signing. A signature made for one purpose can therefore
 * never be replayed as another. Keys are the base64url keys of src/lib/agir/sign.ts.
 */
import * as ed from "@noble/ed25519";
import { canonicalize, fromBase64Url, sha256Hex, toBase64Url, utf8 } from "@/credentials/encoding";

export const PUBLIC_KEY = /^[A-Za-z0-9_-]{43}$/;
export const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;
export const SHA256_HEX = /^[0-9a-f]{64}$/;

export type SigningPurpose = "entry" | "review";

/**
 * A signing domain: the first line of every signed text. The Academy signs under
 * "agire-zaniste/academy/<purpose>/v1"; the living record (src/engine/record) under
 * "agire-zaniste/record/<purpose>/v1". Same key, same Ed25519, never the same text.
 */
export type SigningDomain = `agire-zaniste/${string}/v${number}`;

const academyDomain = (purpose: SigningPurpose): SigningDomain => `agire-zaniste/academy/${purpose}/v1`;

function signedText(domain: SigningDomain, body: unknown): Uint8Array {
  return utf8(`${domain}\n${canonicalize(body)}`);
}

export async function signInDomain(domain: SigningDomain, body: unknown, privateKey: string): Promise<string> {
  return toBase64Url(await ed.signAsync(signedText(domain, body), fromBase64Url(privateKey)));
}

export async function verifyInDomain(
  domain: SigningDomain,
  body: unknown,
  signature: string,
  publicKey: string,
): Promise<boolean> {
  if (!SIGNATURE.test(signature) || !PUBLIC_KEY.test(publicKey)) return false;
  try {
    return await ed.verifyAsync(fromBase64Url(signature), signedText(domain, body), fromBase64Url(publicKey));
  } catch {
    return false;
  }
}

export function signBody(purpose: SigningPurpose, body: unknown, privateKey: string): Promise<string> {
  return signInDomain(academyDomain(purpose), body, privateKey);
}

export function verifyBody(purpose: SigningPurpose, body: unknown, signature: string, publicKey: string): Promise<boolean> {
  return verifyInDomain(academyDomain(purpose), body, signature, publicKey);
}

export async function publicKeyOf(privateKey: string): Promise<string> {
  return toBase64Url(await ed.getPublicKeyAsync(fromBase64Url(privateKey)));
}

/**
 * A key's fingerprint: the SHA-256 of its public key, drawn as a light signature and shown in
 * groups of four. Two people compare it by eye to know they hold the same key.
 */
export function keyFingerprint(publicKey: string): Promise<string> {
  return sha256Hex(`agire-zaniste/academy/key\n${publicKey}`);
}

/** The first 16 hex digits of a fingerprint in groups of four: "3f2a 91c0 …". */
export function shortFingerprint(fingerprint: string): string {
  return (fingerprint.slice(0, 16).match(/.{4}/g) ?? []).join(" ");
}

/** Today's date as YYYY-MM-DD: the record keeps days, not moments. */
export function dayOf(now: Date): string {
  return now.toISOString().slice(0, 10);
}
