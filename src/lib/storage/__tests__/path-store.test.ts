/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { addStep, createPath, markStep, type GuidedPath, type PathResult } from "@/engine/guided-path";
import { PATHS_KEY, createPathStore, type KeyValue } from "../path-store";

/** A key-value store in memory with the same contract as idb-keyval's `update`: one change at a time. */
function memory(initial?: Record<string, unknown>): KeyValue & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>(Object.entries(initial ?? {}));
  let queue: Promise<unknown> = Promise.resolve();
  return {
    data,
    async get(key) {
      return structuredClone(data.get(key));
    },
    update(key, updater) {
      const run = queue.then(async () => {
        await Promise.resolve();
        data.set(key, structuredClone(updater(structuredClone(data.get(key)))));
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}

const ok = (result: PathResult): GuidedPath => {
  if (!result.ok) throw new Error(result.reason);
  return result.path;
};
const made = (title: string, at: number, pid: string) => ok(createPath({ title, learner: "Private name", language: "ku-kurmanji" }, at, pid));

describe("the path store", () => {
  it("starts empty and keeps what is saved, newest first", async () => {
    const store = createPathStore(memory());
    expect(await store.list()).toEqual([]);
    await store.save(made("A", 1, "p-0000000a"));
    await store.save(made("B", 2, "p-0000000b"));
    expect((await store.list()).map((p) => p.title)).toEqual(["B", "A"]);
    expect((await store.get("p-0000000a"))?.title).toBe("A");
    expect(await store.get("p-nothing0")).toBeUndefined();
  });

  it("replaces a path with the same id instead of adding a second one", async () => {
    const store = createPathStore(memory());
    const a = made("A", 1, "p-0000000a");
    await store.save(a);
    await store.save({ ...a, title: "A, renamed" });
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("A, renamed");
  });

  it("changes one path with a pure edit and returns the stored result", async () => {
    const store = createPathStore(memory());
    await store.save(made("A", 1, "p-0000000a"));
    const next = await store.change("p-0000000a", (p) => ok(addStep(p, { kind: "task", text: "Count the trees" }, 5, "s-0000000a")));
    expect(next?.steps).toHaveLength(1);
    expect((await store.get("p-0000000a"))?.steps[0]).toMatchObject({ kind: "task", text: "Count the trees" });
  });

  it("stores nothing when the edit gives nothing, or the path is not there", async () => {
    const kv = memory();
    const store = createPathStore(kv);
    await store.save(made("A", 1, "p-0000000a"));
    const before = JSON.stringify(kv.data.get(PATHS_KEY));
    expect(await store.change("p-0000000a", () => undefined)).toBeUndefined();
    expect(await store.change("p-nothing0", (p) => p)).toBeUndefined();
    expect(JSON.stringify(kv.data.get(PATHS_KEY))).toBe(before);
  });

  it("does not lose changes made at the same time", async () => {
    const store = createPathStore(memory());
    await store.save(made("A", 1, "p-0000000a"));
    await Promise.all(
      ["one", "two", "three", "four"].map((text, i) => store.change("p-0000000a", (p) => ok(addStep(p, { kind: "task", text }, 10 + i, `s-0000000${i}`)))),
    );
    expect((await store.get("p-0000000a"))?.steps.map((s) => (s.kind === "task" ? s.text : ""))).toEqual(["one", "two", "three", "four"]);
  });

  it("marks steps done and keeps that across reads", async () => {
    const store = createPathStore(memory());
    await store.save(ok(addStep(made("A", 1, "p-0000000a"), { kind: "task", text: "x" }, 2, "s-0000000a")));
    await store.change("p-0000000a", (p) => ok(markStep(p, "s-0000000a", true, 99)));
    expect((await store.get("p-0000000a"))?.steps[0].doneAt).toBe(99);
  });

  it("removes a path and only that path", async () => {
    const store = createPathStore(memory());
    await store.save(made("A", 1, "p-0000000a"));
    await store.save(made("B", 2, "p-0000000b"));
    await store.remove("p-0000000a");
    expect((await store.list()).map((p) => p.id)).toEqual(["p-0000000b"]);
    await store.remove("p-nothing0");
    expect(await store.list()).toHaveLength(1);
  });

  it("drops stored values that do not fit the model instead of failing", async () => {
    const good = made("Good", 1, "p-0000000a");
    const store = createPathStore(memory({ [PATHS_KEY]: [good, { id: "broken" }, "text", null] }));
    expect((await store.list()).map((p) => p.id)).toEqual(["p-0000000a"]);
    await store.save(made("New", 2, "p-0000000b"));
    expect((await store.list()).map((p) => p.id)).toEqual(["p-0000000b", "p-0000000a"]);
  });

  it("keeps the learner label in storage on this device", async () => {
    const kv = memory();
    await createPathStore(kv).save(made("A", 1, "p-0000000a"));
    expect(JSON.stringify(kv.data.get(PATHS_KEY))).toContain("Private name");
  });
});
