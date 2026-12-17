/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Open Badges 3.0 (1EdTech) credential shapes, expressed as W3C Verifiable
 * Credentials. Only the fields this project uses are typed; the JSON is
 * standard so other OB3 tools can read it.
 */
export interface Alignment {
  type: ["Alignment"];
  targetName: string;
  targetFramework: string;
  targetCode: string;
  targetDescription?: string;
  targetUrl?: string;
}

export interface Achievement {
  id: string;
  type: ["Achievement"];
  name: string;
  description: string;
  criteria: { narrative: string };
  alignment?: Alignment[];
  /**
   * Project extension: the lessons that make up the module. Format 1 also carried each lesson's
   * stars and scores; format 2 does not, so no progress data leaves the device.
   */
  "ext:lessons"?: { id: string; title: string; stars?: number; bestScore?: number; maxScore?: number }[];
}

export interface Issuer {
  id: string;
  type: ["Profile"];
  name: string;
  url: string;
  /** Project extension, preserved under AGPLv3 §7(b). */
  "ext:foundedBy"?: string;
}

export interface OpenBadgeCredential {
  "@context": string[];
  id: string;
  type: ["VerifiableCredential", "OpenBadgeCredential"];
  issuer: Issuer;
  validFrom: string;
  name: string;
  credentialSubject: {
    id: string;
    type: ["AchievementSubject"];
    achievement: Achievement;
  };
  /** Format 1 only: salt of the learner-name fingerprint. Format 2 keeps it in DiplomaPayload.salt. */
  "ext:subjectSalt"?: string;
  /** Project extension: 2 for credentials without the salt (absent in format 1). */
  "ext:format"?: number;
  "ext:language": string;
  /** The level of the module, 1 to 3. Credentials issued before levels carry `ext:ageGroup` (a folder name) instead. */
  "ext:level"?: number;
  /** Credentials issued before levels only; read with credentialLevel, never written. */
  "ext:ageGroup"?: string;
  proof?: {
    type: "Ed25519Signature2020";
    created: string;
    verificationMethod: string;
    proofPurpose: "assertionMethod";
    /** base64url signature over the canonical credential without `proof`. */
    proofValue: string;
  };
}

export interface DiplomaPayload {
  /** 2 since the salt moved here; absent in format 1 payloads. */
  v?: number;
  credential: OpenBadgeCredential;
  /** The learner's name, carried only in the QR payload / print, never signed in clear. */
  learnerName: string;
  /** Salt of the name fingerprint (format 2). Never sent to the signing server. */
  salt?: string;
}
