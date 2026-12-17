/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Writes app/kok-tokens.css from the Kök colour study (src/engine/kok).
 * Usage: npm run kok:tokens
 * A unit test fails when the file on disk no longer matches the engine.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { kokStylesheet } from "../src/engine/kok/stylesheet";

const target = fileURLToPath(new URL("../app/kok-tokens.css", import.meta.url));
writeFileSync(target, kokStylesheet());
console.log(`kok tokens written to ${target}`);
