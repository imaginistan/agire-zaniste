/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The messages between the page and the spelling worker (spell-client.ts, spell-worker.ts). The
 * dictionary bytes go to the worker, words go in batches, verdicts come back; nothing else.
 */
export type ToWorker = { type: "load"; aff: Uint8Array; dic: Uint8Array } | { type: "check"; forms: string[] };

export type FromWorker = { type: "ready" } | { type: "failed" } | { type: "verdicts"; forms: string[]; known: boolean[] };

/** Most forms in one "check" message. */
export const CHECK_BATCH = 500;
