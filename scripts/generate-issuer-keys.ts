/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Generates an Ed25519 issuer key pair for diploma signing.
 *
 *   npm run keys:generate
 *
 * Put the printed ISSUER_PRIVATE_KEY into .env.local (never commit it). The
 * public key is served automatically at /.well-known/issuer.json.
 */
import { randomBytes } from "node:crypto";
import { fromBase64Url, toBase64Url } from "../src/credentials/encoding";
import { didKeyFor, publicKeyFromPrivate } from "../src/credentials/sign";

async function main() {
  const privateKey = toBase64Url(new Uint8Array(randomBytes(32)));
  const publicKey = await publicKeyFromPrivate(privateKey);
  console.log("# Add to .env.local (keep secret):");
  console.log(`ISSUER_PRIVATE_KEY=${privateKey}`);
  console.log("");
  console.log(`# Public key (published automatically): ${publicKey}`);
  console.log(`# DID: ${didKeyFor(fromBase64Url(publicKey))}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
