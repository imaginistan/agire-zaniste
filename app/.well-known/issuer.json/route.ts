/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { project } from "@config/project";
import { fromBase64Url } from "@/credentials/encoding";
import { didKeyFor, publicKeyFromPrivate } from "@/credentials/sign";

export const dynamic = "force-dynamic";

/** Public issuer profile: who issues diplomas on this deployment and the key to verify them. */
export async function GET() {
  const privateKey = process.env.ISSUER_PRIVATE_KEY;
  const publicKey = privateKey ? await publicKeyFromPrivate(privateKey) : null;
  return Response.json(
    {
      "@context": ["https://www.w3.org/ns/credentials/v2", "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json"],
      id: `${project.issuerUrl}/.well-known/issuer.json`,
      type: ["Profile"],
      name: project.issuerName,
      url: project.issuerUrl,
      "ext:project": project.name,
      "ext:foundedBy": project.founderName,
      publicKey,
      did: publicKey ? didKeyFor(fromBase64Url(publicKey)) : null,
      signing: publicKey ? "ed25519" : "none",
    },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
