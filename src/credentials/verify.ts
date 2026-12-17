/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Self-contained diploma payloads: the whole credential plus the learner's name (and, since
 * format 2, the fingerprint salt) travel inside the QR code / URL fragment, so verification
 * needs no database of children.
 *
 * Trust: a diploma is "valid" only when its signature checks out against the key of an issuer
 * this deployment trusts (its own, or one listed in config/trusted-issuers.ts), and the issuer
 * name shown comes from that trusted record. A signature that checks out against a key fetched
 * from an unknown issuer is reported as "foreign-issuer", never as valid.
 */
import { compressToBase64Url, decompressFromBase64Url } from "@/credentials/encoding";
import { subjectIdFor } from "@/credentials/credential";
import { verifyCredentialSignature } from "@/credentials/sign";
import type { DiplomaPayload, OpenBadgeCredential } from "@/credentials/types";
import type { TrustedIssuer } from "@config/trusted-issuers";

export type VerificationStatus = "valid" | "foreign-issuer" | "invalid-signature" | "hash-mismatch" | "unsigned" | "key-unavailable";

export interface VerificationResult {
  status: VerificationStatus;
  credential: OpenBadgeCredential;
  learnerName: string;
  /** Name from the trusted record; null whenever the issuer is not one this deployment trusts. */
  issuerName: string | null;
}

/** Longest encoded payload accepted from a link or QR code. */
export const MAX_ENCODED_PAYLOAD = 16 * 1024;
export const PUBLIC_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export async function encodeDiplomaPayload(payload: DiplomaPayload): Promise<string> {
  return compressToBase64Url(JSON.stringify(payload));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function decodeDiplomaPayload(encoded: string): Promise<DiplomaPayload> {
  if (encoded.length > MAX_ENCODED_PAYLOAD) throw new Error("not a diploma payload");
  const parsed = JSON.parse(await decompressFromBase64Url(encoded)) as unknown;
  if (!isRecord(parsed) || !isRecord(parsed.credential) || typeof parsed.learnerName !== "string" || parsed.learnerName.length > 200) {
    throw new Error("not a diploma payload");
  }
  const credential = parsed.credential;
  if (typeof credential.id !== "string" || !isRecord(credential.issuer) || typeof credential.issuer.id !== "string") throw new Error("not a diploma payload");
  if (!isRecord(credential.credentialSubject) || typeof credential.credentialSubject.id !== "string") throw new Error("not a diploma payload");
  if (parsed.salt !== undefined && (typeof parsed.salt !== "string" || parsed.salt.length > 64)) throw new Error("not a diploma payload");
  return parsed as unknown as DiplomaPayload;
}

export function verificationUrl(issuerUrl: string, encodedPayload: string): string {
  return `${issuerUrl.replace(/\/$/, "")}/verify#c=${encodedPayload}`;
}

export function payloadFromFragment(fragment: string): string | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  return params.get("c");
}

/** The salt of the name fingerprint: in the payload since format 2, inside the credential in format 1. */
export function payloadSalt(payload: DiplomaPayload): string | null {
  const salt = payload.salt ?? payload.credential["ext:subjectSalt"];
  return typeof salt === "string" && salt.length > 0 ? salt : null;
}

export interface VerifyDeps {
  /** This deployment's issuer profile id (`${issuerUrl}/.well-known/issuer.json`). */
  ownIssuerId: string;
  ownIssuerName: string;
  /** This deployment's public key: built in, or read from its own /.well-known/issuer.json. */
  ownPublicKey: () => Promise<string | null>;
  /** Issuers of other schools this deployment trusts (config/trusted-issuers.ts). */
  trusted: readonly TrustedIssuer[];
  /** Fetches an unknown issuer's key, only to tell "intact but unknown" from "broken". */
  foreignPublicKey: (issuerId: string) => Promise<string | null>;
}

export async function verifyDiploma(payload: DiplomaPayload, deps: VerifyDeps): Promise<VerificationResult> {
  const { credential, learnerName } = payload;
  const result = (status: VerificationStatus, issuerName: string | null = null): VerificationResult => ({ status, credential, learnerName, issuerName });
  const salt = payloadSalt(payload);
  if (!salt || (await subjectIdFor(learnerName, salt)) !== credential.credentialSubject.id) return result("hash-mismatch");
  if (!credential.proof) return result("unsigned");

  const issuerId = credential.issuer.id;
  const known =
    issuerId === deps.ownIssuerId
      ? { name: deps.ownIssuerName, key: () => deps.ownPublicKey() }
      : (() => {
          const entry = deps.trusted.find((t) => t.id === issuerId);
          return entry ? { name: entry.name, key: async () => entry.publicKey } : null;
        })();

  if (known) {
    const key = await known.key().catch(() => null);
    if (!key || !PUBLIC_KEY_PATTERN.test(key)) return result("key-unavailable");
    return (await verifyCredentialSignature(credential, key)) ? result("valid", known.name) : result("invalid-signature");
  }

  const foreignKey = await deps.foreignPublicKey(issuerId).catch(() => null);
  if (!foreignKey || !PUBLIC_KEY_PATTERN.test(foreignKey)) return result("key-unavailable");
  return (await verifyCredentialSignature(credential, foreignKey)) ? result("foreign-issuer") : result("invalid-signature");
}
