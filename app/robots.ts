/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { MetadataRoute } from "next";

// Read ACCESS_CODE at request time so turning private mode on/off needs no rebuild.
export const dynamic = "force-dynamic";

/** While the project is in private testing (ACCESS_CODE set), nothing may be indexed. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.ACCESS_CODE) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/verify"] } };
}
