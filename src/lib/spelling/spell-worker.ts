/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The spelling worker: loads Hunspell (WebAssembly, packed inside hunspell-asm, so no file is
 * fetched by it) with the dictionary bytes the page hands over, and answers batches of words. It
 * has no network code at all. It is a classic worker: the Hunspell loader looks for importScripts.
 */
import { loadModule } from "hunspell-asm";
import type { FromWorker, ToWorker } from "@/lib/spelling/protocol";

interface Scope {
  postMessage: (message: FromWorker) => void;
  onmessage: ((event: { data: ToWorker }) => void) | null;
}
const scope = self as unknown as Scope;

let spell: ((form: string) => boolean) | null = null;
let queue: Promise<void> = Promise.resolve();

async function load(aff: Uint8Array, dic: Uint8Array): Promise<void> {
  try {
    const factory = await loadModule();
    const hunspell = factory.create(factory.mountBuffer(aff, "dictionary.aff"), factory.mountBuffer(dic, "dictionary.dic"));
    spell = (form) => hunspell.spell(form);
    scope.postMessage({ type: "ready" });
  } catch {
    scope.postMessage({ type: "failed" });
  }
}

scope.onmessage = (event) => {
  const message = event.data;
  // One at a time, in order: a check that arrives while the dictionary loads waits for it.
  queue = queue.then(async () => {
    if (message.type === "load") await load(message.aff, message.dic);
    else if (spell) {
      const check = spell;
      scope.postMessage({ type: "verdicts", forms: message.forms, known: message.forms.map((f) => check(f)) });
    }
  });
};
