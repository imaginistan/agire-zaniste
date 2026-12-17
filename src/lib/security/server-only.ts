/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Guard for modules that read server secrets (LLM keys, GITHUB_TOKEN). The `server-only` package
 * would turn a client import into a build error, but it is not a dependency of this project; this
 * check makes such an import fail loudly in the browser instead (docs/DECISIONS.md #58).
 */
export function assertServer(module: string): void {
  if (typeof window !== "undefined") throw new Error(`${module} must only run on the server`);
}
