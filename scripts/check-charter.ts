/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * `npm run check:charter`: the eight commitments of GOVERNANCE.md §4 as far as a machine can
 * read them. For each one it prints what was checked and what cannot be checked by a machine,
 * and exits with 1 when any check fails. See docs/CHARTER_CHECKS.md.
 */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runCharter } from "./lib/charter-run";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const reports = runCharter(ROOT);
let failed = 0;
for (const r of reports) {
  const ok = r.failures.length === 0;
  if (!ok) failed++;
  console.log(`\n${r.number}. ${r.title}: ${ok ? "OK" : "FAILED"}`);
  for (const c of r.checked) console.log(`   checked: ${c}`);
  console.log(`   cannot be checked by a machine: ${r.cannot}`);
  for (const f of r.failures) console.log(`   FAIL: ${f}`);
}
console.log(
  failed === 0
    ? "\ncheck-charter: all eight commitments pass the checks a machine can make. The rest needs people (see the lines above and docs/CHARTER_CHECKS.md)."
    : `\ncheck-charter: ${failed} of 8 commitments failed. A check that fails is not to be weakened: fix the code, or raise it as a Charter question (GOVERNANCE.md §4).`,
);
process.exit(failed === 0 ? 0 : 1);
