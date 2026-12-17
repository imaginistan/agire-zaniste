/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { loadModule } from "hunspell-asm";
import { describe, expect, it } from "vitest";
import type { SpellingDictionary } from "@/content/spelling";
import { spellingDictionaryFor } from "@/content/spelling";
import { dictionaryWordChecker } from "@/engine/translation/spelling";
import type { FromWorker, ToWorker } from "@/lib/spelling/protocol";
import { createSpellClient, type WorkerLike } from "@/lib/spelling/spell-client";

// A tiny fixture dictionary (not the real word lists): "kitêb" with a plural suffix, "av", and a name.
const AFF = new TextEncoder().encode("SET UTF-8\nSFX P Y 1\nSFX P 0 an .\n");
const DIC = new TextEncoder().encode("3\nkitêb/P\nav\nAzad\n");
const DICTIONARY: SpellingDictionary = { language: "ku-kurmanji", aff: "/x.aff", dic: "/x.dic", credit: { name: "Fixture", author: "Nobody", licence: "CC BY-SA 4.0", url: "https://example.invalid" } };

/** A worker made of the real Hunspell reader and the fixture dictionary, run in this process. */
function realWorker(log: ToWorker["type"][] = []): WorkerLike {
  let spell: ((f: string) => boolean) | null = null;
  let chain: Promise<void> = Promise.resolve();
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    terminate: () => undefined,
    postMessage: (message) => {
      log.push(message.type);
      chain = chain.then(async () => {
        const reply = (m: FromWorker) => w.onmessage?.({ data: m });
        if (message.type === "load") {
          const factory = await loadModule();
          const h = factory.create(factory.mountBuffer(message.aff, "a.aff"), factory.mountBuffer(message.dic, "a.dic"));
          spell = (f) => h.spell(f);
          reply({ type: "ready" });
        } else if (spell) {
          const s = spell;
          reply({ type: "verdicts", forms: message.forms, known: message.forms.map((f) => s(f)) });
        }
      });
    },
  };
  return w;
}

const bytes = async () => new Uint8Array([1, 2, 3]);
const settle = (client: ReturnType<typeof createSpellClient>, until: () => boolean) =>
  new Promise<void>((resolve) => {
    if (until()) return resolve();
    const off = client.subscribe(() => {
      if (until()) {
        off();
        resolve();
      }
    });
  });

describe("the spelling client", () => {
  it("reads and starts nothing until start() is called", () => {
    let reads = 0;
    let workers = 0;
    const client = createSpellClient({ dictionary: DICTIONARY, readBytes: async () => (reads++, null), createWorker: () => (workers++, realWorker()) });
    client.ask("av");
    client.askAll(["kitêb av"]);
    expect([reads, workers, client.status()]).toEqual([0, 0, "idle"]);
  });

  it("loads the dictionary, answers batches of asked words and tells subscribers", async () => {
    const log: ToWorker["type"][] = [];
    const client = createSpellClient({ dictionary: DICTIONARY, readBytes: async (u) => (u.endsWith(".aff") ? AFF.slice() : DIC.slice()), createWorker: () => realWorker(log) });
    const checker = dictionaryWordChecker({ language: "ku-kurmanji", verdicts: client.verdicts, ask: client.ask });
    void client.start();
    expect(client.status()).toBe("loading");
    // Asked while loading: counts as known now, answered after loading.
    expect(checker.known("kitêban", "ku-kurmanji")).toBe(true);
    expect(checker.known("kitêbxx", "ku-kurmanji")).toBe(true);
    await settle(client, () => client.verdicts.get("kitêbxx") !== undefined);
    expect(client.status()).toBe("ready");
    expect(checker.known("kitêban", "ku-kurmanji")).toBe(true);
    expect(checker.known("kitêbxx", "ku-kurmanji")).toBe(false);
    // The same word is not sent twice.
    const before = log.filter((t) => t === "check").length;
    client.ask("kitêbxx");
    client.ask("av");
    client.ask("av");
    await settle(client, () => client.verdicts.get("av") !== undefined);
    expect(log.filter((t) => t === "check").length).toBe(before + 1);
    expect(client.verdicts.get("av")).toBe(true);
    expect(client.verdicts.get("Azad")).toBeUndefined();
    client.askAll(["Azad av"]);
    await settle(client, () => client.verdicts.get("Azad") !== undefined);
    expect(client.verdicts.get("Azad")).toBe(true);
    client.dispose();
  });

  it("fails quietly when a file cannot be read, so the lexicon checker stays", async () => {
    const client = createSpellClient({ dictionary: DICTIONARY, readBytes: async () => null, createWorker: () => realWorker() });
    await client.start();
    expect(client.status()).toBe("failed");
    expect(client.verdicts.size).toBe(0);
  });

  it("fails when the worker cannot start or reports a failure", async () => {
    const dead: WorkerLike = { onmessage: null, onerror: null, terminate: () => undefined, postMessage: () => undefined };
    const client = createSpellClient({ dictionary: DICTIONARY, readBytes: bytes, createWorker: () => dead });
    await client.start();
    dead.onerror?.();
    expect(client.status()).toBe("failed");
    const other = createSpellClient({ dictionary: DICTIONARY, readBytes: bytes, createWorker: () => realWorker() });
    await other.start();
    await settle(other, () => other.status() !== "loading");
    // Bytes that are no dictionary: Hunspell may refuse them, or load an empty list; either way nothing throws.
    expect(["ready", "failed"]).toContain(other.status());
  });

  it("stops after dispose", async () => {
    let terminated = false;
    const w = realWorker();
    const client = createSpellClient({ dictionary: DICTIONARY, readBytes: async () => AFF.slice(), createWorker: () => ({ ...w, terminate: () => (terminated = true) }) });
    await client.start();
    client.dispose();
    client.ask("av");
    expect(terminated).toBe(true);
  });
});

describe("the dictionaries the school ships", () => {
  it("are served from this school's own address, and only Sorani and Kurmanji have one", () => {
    for (const language of ["ku-sorani", "ku-kurmanji"]) {
      const d = spellingDictionaryFor(language);
      expect(d?.aff.startsWith("/content/third-party/kurdish-hunspell/")).toBe(true);
      expect(d?.dic.startsWith("/content/third-party/kurdish-hunspell/")).toBe(true);
      expect(d?.credit.licence).toBe("CC BY-SA 4.0");
    }
    expect(spellingDictionaryFor("ku-zazaki")).toBeUndefined();
    expect(spellingDictionaryFor("tr")).toBeUndefined();
  });
});

describe("the shipped files with the real reader", () => {
  it("load, accept ordinary words and refuse misspellings (a smoke test, not a quality measure)", async () => {
    const { readFileSync } = await import("node:fs");
    const factory = await loadModule();
    const open = (language: string) => {
      const d = spellingDictionaryFor(language)!;
      const file = (url: string) => readFileSync(`content${url.split("?")[0].replace("/content", "")}`);
      return factory.create(factory.mountBuffer(file(d.aff), `${language}.aff`), factory.mountBuffer(file(d.dic), `${language}.dic`));
    };
    const kmr = open("ku-kurmanji");
    expect(["kitêb", "av", "çiya", "Azad"].map((w) => kmr.spell(w))).toEqual([true, true, true, true]);
    expect(["kitêbb", "ıı", "aöv"].map((w) => kmr.spell(w))).toEqual([false, false, false]);
    const ckb = open("ku-sorani");
    expect(["کتێب", "ئاو"].map((w) => ckb.spell(w))).toEqual([true, true]);
    expect(["kitab", "کتێێب"].map((w) => ckb.spell(w))).toEqual([false, false]);
  });
});
