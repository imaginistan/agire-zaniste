/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The page's side of the spelling worker: reads the dictionary files (through an injected reader,
 * so the same-origin read is the one the Charter's allow-list already knows), starts the worker,
 * collects the words that checks ask about into batches and keeps the verdicts. Nothing is read
 * or started before `start()`. A failure leaves the verdicts empty, so the lexicon checker stays.
 */
import { SpellVerdicts, formsOf } from "@/engine/translation/spelling";
import type { SpellingDictionary } from "@/content/spelling";
import { CHECK_BATCH, type FromWorker, type ToWorker } from "@/lib/spelling/protocol";

export type SpellStatus = "idle" | "loading" | "ready" | "failed";

export interface WorkerLike {
  postMessage: (message: ToWorker, transfer?: Transferable[]) => void;
  onmessage: ((event: { data: FromWorker }) => void) | null;
  onerror: (() => void) | null;
  terminate: () => void;
}

export interface SpellClientDeps {
  dictionary: SpellingDictionary;
  /** Reads a same-origin file; null when it cannot be read. */
  readBytes: (url: string) => Promise<Uint8Array | null>;
  createWorker: () => WorkerLike;
}

export interface SpellClient {
  readonly verdicts: SpellVerdicts;
  status: () => SpellStatus;
  start: () => Promise<void>;
  /** Asks about a form; answered later through the verdicts. Safe to call on every check. */
  ask: (form: string) => void;
  /** Asks about all the words of some texts (when the dictionary has just loaded). */
  askAll: (texts: Iterable<string>) => void;
  /** Called after verdicts arrive or the status changes. */
  subscribe: (listener: () => void) => () => void;
  dispose: () => void;
}

export function createSpellClient(deps: SpellClientDeps): SpellClient {
  const verdicts = new SpellVerdicts();
  const listeners = new Set<() => void>();
  const wanted = new Set<string>();
  const inFlight = new Set<string>();
  let status: SpellStatus = "idle";
  let worker: WorkerLike | null = null;
  let started: Promise<void> | null = null;
  let scheduled = false;
  let disposed = false;

  const notify = () => listeners.forEach((l) => l());
  const setStatus = (next: SpellStatus) => {
    status = next;
    notify();
  };

  function flush() {
    scheduled = false;
    if (status !== "ready" || !worker || disposed) return;
    const forms = [...wanted];
    wanted.clear();
    for (let i = 0; i < forms.length; i += CHECK_BATCH) {
      const batch = forms.slice(i, i + CHECK_BATCH);
      batch.forEach((f) => inFlight.add(f));
      worker.postMessage({ type: "check", forms: batch });
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(flush);
  }

  function ask(form: string) {
    if (disposed || verdicts.get(form) !== undefined || inFlight.has(form) || wanted.has(form)) return;
    wanted.add(form);
    if (status === "ready") schedule();
  }

  async function run() {
    setStatus("loading");
    const [aff, dic] = await Promise.all([deps.readBytes(deps.dictionary.aff), deps.readBytes(deps.dictionary.dic)]);
    if (disposed) return;
    if (!aff || !dic) return setStatus("failed");
    const w = deps.createWorker();
    worker = w;
    w.onerror = () => setStatus("failed");
    w.onmessage = (event) => {
      const message = event.data;
      if (message.type === "ready") {
        setStatus("ready");
        schedule();
      } else if (message.type === "failed") setStatus("failed");
      else {
        message.forms.forEach((f, i) => {
          inFlight.delete(f);
          verdicts.set(f, message.known[i]);
        });
        notify();
      }
    };
    w.postMessage({ type: "load", aff, dic }, [aff.buffer, dic.buffer]);
  }

  return {
    verdicts,
    status: () => status,
    start: () => (started ??= run().catch(() => (disposed ? undefined : setStatus("failed")))),
    ask,
    askAll: (texts) => formsOf(texts).forEach(ask),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose: () => {
      disposed = true;
      listeners.clear();
      worker?.terminate();
      worker = null;
    },
  };
}
