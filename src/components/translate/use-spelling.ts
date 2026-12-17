/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

/**
 * Spelling help for the open project: when the project's target language has a dictionary
 * (src/content/spelling.ts), the dictionary is read and a worker started only now, after the
 * workbench opened, never earlier and never on a learner's screen. Until it has loaded (or if it
 * cannot) the offline lexicon checker answers, as before.
 */
import { useEffect, useMemo, useState } from "react";
import { spellingDictionaryFor } from "@/content/spelling";
import { dictionaryWordChecker, wordCheckerFor } from "@/engine/translation/spelling";
import type { WordChecker } from "@/engine/translation/words";
import { createSpellClient, type SpellClient, type SpellStatus } from "@/lib/spelling/spell-client";

export interface Spelling {
  checker: WordChecker;
  status: SpellStatus | "none";
  /** Changes whenever verdicts arrive, so checks are made again. */
  version: number;
  /** The dictionary's credit, when one is in use. */
  credit: { name: string; author: string; licence: string; url: string } | null;
}

export function useSpelling(language: string | undefined, lexicon: WordChecker, texts: () => string[]): Spelling {
  const dictionary = language ? spellingDictionaryFor(language) : undefined;
  const [state, setState] = useState<{ client: SpellClient; version: number; status: SpellStatus } | null>(null);

  useEffect(() => {
    if (!dictionary) return;
    let active = true;
    const client = createSpellClient({
      dictionary,
      readBytes: async (url) => (await import("@/lib/agir/hearth-store")).bytesAt(url),
      createWorker: () => new Worker(new URL("../../lib/spelling/spell-worker.ts", import.meta.url)) as never,
    });
    let version = 0;
    let wasReady = false;
    const unsubscribe = client.subscribe(() => {
      if (!active) return;
      version++;
      const status = client.status();
      if (status === "ready" && !wasReady) {
        wasReady = true;
        client.askAll(texts());
      }
      setState({ client, version, status });
    });
    void client.start();
    return () => {
      active = false;
      unsubscribe();
      client.dispose();
    };
    // `texts` reads the latest project when the dictionary has just loaded; the dictionary alone decides when to start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictionary]);

  const client = dictionary ? state?.client : undefined;
  const status = state?.status;
  const version = state?.version ?? 0;
  const checker = useMemo(() => {
    if (!client || !dictionary || status !== "ready") return lexicon;
    const full = dictionaryWordChecker({ language: dictionary.language, verdicts: client.verdicts, lexicon, ask: client.ask });
    return wordCheckerFor(dictionary.language, full, lexicon);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, dictionary, status, lexicon, version]);

  return { checker, status: dictionary ? (status ?? "loading") : "none", version, credit: dictionary && status === "ready" ? dictionary.credit : null };
}
