/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { GATE_PLACES, gateOfPath, placesFor } from "../kok/gates";
import {
  PATH_LIMITS,
  addStep,
  createPath,
  guidedPathSchema,
  markStep,
  moveStep,
  newPathId,
  nextOpenStep,
  parsePath,
  parsePathList,
  pathFromFile,
  pathProgress,
  pathToContinue,
  removeStep,
  resetPath,
  shiftStep,
  stepHref,
  stepResolver,
  toPathFile,
  updatePath,
  upsertPath,
  type GuidedPath,
  type PathResult,
} from "../guided-path";

let counter = 0;
const id = (prefix: "p" | "s" = "s") => `${prefix}-${String(++counter).padStart(8, "0")}`;
const ok = (result: PathResult): GuidedPath => {
  if (!result.ok) throw new Error(`expected ok, got ${result.reason}`);
  return result.path;
};

function sample(): GuidedPath {
  let path = ok(createPath({ title: "  First   week ", learner: " Elif ", language: "ku-kurmanji" }, 1000, "p-00000001"));
  path = ok(addStep(path, { kind: "lesson", language: "ku-kurmanji", ref: "reng" }, 1001, "s-0000000a"));
  path = ok(addStep(path, { kind: "book", language: "ku-kurmanji", ref: "robot-u-tov" }, 1002, "s-0000000b"));
  path = ok(addStep(path, { kind: "task", text: "  Go outside   and count the trees. " }, 1003, "s-0000000c"));
  return path;
}

describe("creating a path", () => {
  it("tidies the name and the learner label and starts with no steps", () => {
    const path = ok(createPath({ title: "  First   week ", learner: " Elif ", language: "ku-kurmanji" }, 5, "p-00000001"));
    expect(path).toMatchObject({ schemaVersion: 1, title: "First week", learner: "Elif", language: "ku-kurmanji", createdAt: 5, updatedAt: 5, steps: [] });
  });

  it("leaves out a blank learner label and refuses a blank or over-long name", () => {
    expect("learner" in ok(createPath({ title: "A", learner: "   ", language: "tr" }, 1, "p-00000002"))).toBe(false);
    expect(createPath({ title: "   ", language: "tr" }, 1)).toEqual({ ok: false, reason: "empty" });
    expect(createPath({ title: "x".repeat(PATH_LIMITS.title + 1), language: "tr" }, 1)).toEqual({ ok: false, reason: "too-long" });
    expect(createPath({ title: "A", learner: "y".repeat(PATH_LIMITS.learner + 1), language: "tr" }, 1)).toEqual({ ok: false, reason: "too-long" });
  });

  it("refuses a language code that is not a code", () => {
    expect(createPath({ title: "A", language: "Not a code" }, 1)).toEqual({ ok: false, reason: "invalid" });
  });

  it("makes ids that are valid, different each time, and carry nothing about the person", () => {
    const a = newPathId("p");
    const b = newPathId("p");
    expect(a).toMatch(/^p-[0-9a-f]{16}$/);
    expect(a).not.toBe(b);
    expect(newPathId("s")).toMatch(/^s-[0-9a-f]{16}$/);
  });

  it("renames, relabels, changes the language and drops the label when it is blank", () => {
    const path = sample();
    const renamed = ok(updatePath(path, { title: " New  name ", learner: "", language: "ar" }, 2000));
    expect(renamed).toMatchObject({ title: "New name", language: "ar", updatedAt: 2000, createdAt: 1000 });
    expect("learner" in renamed).toBe(false);
    expect(renamed.steps).toEqual(path.steps);
    expect(updatePath(path, { title: " " }, 1)).toEqual({ ok: false, reason: "empty" });
  });
});

describe("steps", () => {
  it("adds lessons, books, films and own tasks at the end, in order", () => {
    let path = sample();
    path = ok(addStep(path, { kind: "video", ref: "rengen-kilime" }, 1004, "s-0000000d"));
    expect(path.steps.map((s) => s.kind)).toEqual(["lesson", "book", "task", "video"]);
    expect(path.steps[2]).toMatchObject({ kind: "task", text: "Go outside and count the trees." });
    expect(path.updatedAt).toBe(1004);
  });

  it("refuses an empty or over-long task and a reference that is not an id", () => {
    const path = sample();
    expect(addStep(path, { kind: "task", text: "   " }, 1)).toEqual({ ok: false, reason: "empty" });
    expect(addStep(path, { kind: "task", text: "z".repeat(PATH_LIMITS.task + 1) }, 1)).toEqual({ ok: false, reason: "too-long" });
    expect(addStep(path, { kind: "lesson", language: "ku-kurmanji", ref: "../etc/passwd" }, 1)).toEqual({ ok: false, reason: "invalid" });
    expect(addStep(path, { kind: "video", ref: "Has Capitals" }, 1)).toEqual({ ok: false, reason: "invalid" });
  });

  it("holds at most PATH_LIMITS.steps steps", () => {
    let path = ok(createPath({ title: "Full", language: "tr" }, 1, "p-00000003"));
    for (let i = 0; i < PATH_LIMITS.steps; i++) path = ok(addStep(path, { kind: "task", text: `task ${i}` }, 2, id()));
    expect(path.steps).toHaveLength(PATH_LIMITS.steps);
    expect(addStep(path, { kind: "task", text: "one more" }, 3)).toEqual({ ok: false, reason: "full" });
  });

  it("removes a step and says so when the step is not there", () => {
    const path = sample();
    expect(ok(removeStep(path, "s-0000000b", 5)).steps.map((s) => s.id)).toEqual(["s-0000000a", "s-0000000c"]);
    expect(removeStep(path, "s-nope0000", 5)).toEqual({ ok: false, reason: "unknown-step" });
  });

  it("reorders: to a position, one place up or down, held at either end", () => {
    const path = sample();
    const order = (p: GuidedPath) => p.steps.map((s) => s.id.slice(-1));
    expect(order(ok(moveStep(path, "s-0000000c", 0, 9)))).toEqual(["c", "a", "b"]);
    expect(order(ok(moveStep(path, "s-0000000a", 99, 9)))).toEqual(["b", "c", "a"]);
    expect(order(ok(shiftStep(path, "s-0000000b", -1, 9)))).toEqual(["b", "a", "c"]);
    expect(order(ok(shiftStep(path, "s-0000000b", 1, 9)))).toEqual(["a", "c", "b"]);
    expect(order(ok(shiftStep(path, "s-0000000a", -1, 9)))).toEqual(["a", "b", "c"]);
    expect(order(ok(shiftStep(path, "s-0000000c", 1, 9)))).toEqual(["a", "b", "c"]);
    expect(moveStep(path, "s-nope0000", 0, 1)).toEqual({ ok: false, reason: "unknown-step" });
  });

  it("does not change the path it was given", () => {
    const path = sample();
    const before = JSON.stringify(path);
    ok(addStep(path, { kind: "task", text: "x" }, 5, "s-0000000e"));
    ok(removeStep(path, "s-0000000a", 5));
    ok(moveStep(path, "s-0000000a", 2, 5));
    ok(markStep(path, "s-0000000a", true, 5));
    expect(JSON.stringify(path)).toBe(before);
  });
});

describe("doing the path", () => {
  it("finds the first step not done yet and moves on as steps are marked", () => {
    let path = sample();
    expect(nextOpenStep(path)?.id).toBe("s-0000000a");
    path = ok(markStep(path, "s-0000000a", true, 2000));
    expect(nextOpenStep(path)?.id).toBe("s-0000000b");
    // Finishing a later step first does not skip the one before it.
    path = ok(markStep(path, "s-0000000c", true, 2001));
    expect(nextOpenStep(path)?.id).toBe("s-0000000b");
    path = ok(markStep(path, "s-0000000b", true, 2002));
    expect(nextOpenStep(path)).toBeUndefined();
  });

  it("keeps the time a step was first marked, and un-marking clears it", () => {
    let path = ok(markStep(sample(), "s-0000000a", true, 2000));
    path = ok(markStep(path, "s-0000000a", true, 3000));
    expect(path.steps[0].doneAt).toBe(2000);
    path = ok(markStep(path, "s-0000000a", false, 4000));
    expect(path.steps[0].doneAt).toBeUndefined();
    expect("doneAt" in path.steps[0]).toBe(false);
    expect(markStep(path, "s-nope0000", true, 1)).toEqual({ ok: false, reason: "unknown-step" });
  });

  it("counts finished steps and nothing else: no percentage, score or streak", () => {
    let path = sample();
    expect(pathProgress(path)).toEqual({ done: 0, total: 3, complete: false });
    path = ok(markStep(path, "s-0000000a", true, 1));
    expect(pathProgress(path)).toEqual({ done: 1, total: 3, complete: false });
    path = ok(markStep(ok(markStep(path, "s-0000000b", true, 2)), "s-0000000c", true, 3));
    expect(pathProgress(path)).toEqual({ done: 3, total: 3, complete: true });
    expect(Object.keys(pathProgress(path)).sort()).toEqual(["complete", "done", "total"]);
    expect(pathProgress(ok(createPath({ title: "Empty", language: "tr" }, 1, "p-00000004")))).toEqual({ done: 0, total: 0, complete: false });
  });

  it("can start again: every done mark is forgotten", () => {
    let path = sample();
    for (const step of path.steps) path = ok(markStep(path, step.id, true, 5));
    const again = resetPath(path, 9);
    expect(pathProgress(again)).toEqual({ done: 0, total: 3, complete: false });
    expect(again.steps.map((s) => s.id)).toEqual(path.steps.map((s) => s.id));
    expect(parsePath(again)).toBeDefined();
  });

  it("offers the path touched last that is not finished, for the home screen", () => {
    const a = ok(addStep(ok(createPath({ title: "A", language: "tr" }, 10, "p-0000000a")), { kind: "task", text: "x" }, 10, "s-aaaaaaaa"));
    const b = ok(addStep(ok(createPath({ title: "B", language: "tr" }, 20, "p-0000000b")), { kind: "task", text: "x" }, 20, "s-bbbbbbbb"));
    const empty = ok(createPath({ title: "Empty", language: "tr" }, 30, "p-0000000c"));
    expect(pathToContinue([a, b, empty])?.id).toBe("p-0000000b");
    const finished = ok(markStep(b, "s-bbbbbbbb", true, 40));
    expect(pathToContinue([a, finished, empty])?.id).toBe("p-0000000a");
    expect(pathToContinue([finished, empty])).toBeUndefined();
    expect(pathToContinue([])).toBeUndefined();
  });
});

describe("reading stored data", () => {
  it("accepts what it wrote and refuses anything else, without repairing it", () => {
    const path = sample();
    expect(parsePath(JSON.parse(JSON.stringify(path)))).toEqual(path);
    expect(parsePath({ ...path, schemaVersion: 2 })).toBeUndefined();
    expect(parsePath({ ...path, steps: [{ id: "s-0000000a", kind: "quiz", ref: "x" }] })).toBeUndefined();
    expect(parsePath({ ...path, steps: [path.steps[0], path.steps[0]] })).toBeUndefined();
    expect(parsePath("a string")).toBeUndefined();
    expect(parsePath(null)).toBeUndefined();
    expect(guidedPathSchema.safeParse({ ...path, steps: Array.from({ length: PATH_LIMITS.steps + 1 }, (_, i) => ({ id: `s-${String(i).padStart(8, "0")}`, kind: "task", text: "x" })) }).success).toBe(false);
  });

  it("keeps the valid paths of a stored list, once each", () => {
    const a = sample();
    const b = ok(createPath({ title: "B", language: "tr" }, 5, "p-0000000b"));
    expect(parsePathList([a, { nonsense: true }, b, a]).map((p) => p.id)).toEqual(["p-00000001", "p-0000000b"]);
    expect(parsePathList(undefined)).toEqual([]);
    expect(parsePathList({})).toEqual([]);
  });

  it("puts a path in a list: replaces the same id in place, or adds at the front", () => {
    const a = sample();
    const b = ok(createPath({ title: "B", language: "tr" }, 5, "p-0000000b"));
    const list = upsertPath([a], b);
    expect(list.map((p) => p.id)).toEqual(["p-0000000b", "p-00000001"]);
    const renamed = ok(updatePath(a, { title: "Changed" }, 9));
    expect(upsertPath(list, renamed).map((p) => p.title)).toEqual(["B", "Changed"]);
  });
});

describe("sharing a path as a file", () => {
  it("leaves out the learner label, the done marks and the ids", () => {
    let path = sample();
    path = ok(markStep(path, "s-0000000a", true, 1));
    const file = toPathFile(path);
    const text = JSON.stringify(file);
    expect(text).not.toContain("Elif");
    expect(text).not.toContain("doneAt");
    expect(text).not.toContain("s-0000000a");
    expect(text).not.toContain("p-00000001");
    expect(file.steps).toHaveLength(3);
  });

  it("opens a file as a new path on this device: new ids, nothing done, no learner label", () => {
    const original = ok(markStep(sample(), "s-0000000a", true, 1));
    const made: string[] = [];
    const opened = pathFromFile(JSON.parse(JSON.stringify(toPathFile(original))), 777, (prefix) => {
      const next = id(prefix);
      made.push(next);
      return next;
    });
    expect(opened).toBeDefined();
    expect(opened!.id).not.toBe(original.id);
    expect(opened!.id.startsWith("p-")).toBe(true);
    expect(opened!.createdAt).toBe(777);
    expect("learner" in opened!).toBe(false);
    expect(pathProgress(opened!).done).toBe(0);
    expect(opened!.steps.map((s) => s.kind)).toEqual(["lesson", "book", "task"]);
    expect(new Set(opened!.steps.map((s) => s.id)).size).toBe(3);
    expect(made).toHaveLength(4);
  });

  it("refuses files that are not path files, however close they look", () => {
    const file = toPathFile(sample());
    expect(pathFromFile({ ...file, format: "other" }, 1)).toBeUndefined();
    expect(pathFromFile({ ...file, version: 2 }, 1)).toBeUndefined();
    expect(pathFromFile({ ...file, steps: [{ kind: "lesson", ref: "x" }] }, 1)).toBeUndefined();
    expect(pathFromFile({ ...file, steps: [{ kind: "video", ref: "../x" }] }, 1)).toBeUndefined();
    expect(pathFromFile({ ...file, title: "" }, 1)).toBeUndefined();
    expect(pathFromFile("text", 1)).toBeUndefined();
    expect(pathFromFile(null, 1)).toBeUndefined();
  });

  it("ignores a learner label that someone put into a file by hand", () => {
    const opened = pathFromFile({ ...toPathFile(sample()), learner: "Elif" }, 1);
    expect(opened && "learner" in opened).toBe(false);
  });
});

describe("showing steps", () => {
  const catalogue = {
    lessons: [{ language: "ku-kurmanji", id: "reng", title: "Reng" }],
    books: [{ language: "ku-kurmanji", id: "robot-u-tov", title: "Robot û Tov", cover: "🤖" }],
    videos: [{ id: "rengen-kilime", title: "Rengên kilîmê", poster: "🎨" }],
  };

  it("finds titles and pictures, and says when content is not in this copy of the school", () => {
    const resolve = stepResolver(catalogue);
    const path = ok(addStep(ok(addStep(sample(), { kind: "video", ref: "rengen-kilime" }, 1, "s-0000000d")), { kind: "lesson", language: "ku-kurmanji", ref: "gone" }, 2, "s-0000000e"));
    const [lesson, book, task, video, gone] = path.steps.map(resolve);
    expect(lesson).toEqual({ found: true, title: "Reng" });
    expect(book).toEqual({ found: true, title: "Robot û Tov", emoji: "🤖" });
    expect(task).toEqual({ found: true, title: "Go outside and count the trees." });
    expect(video).toEqual({ found: true, title: "Rengên kilîmê", emoji: "🎨" });
    expect(gone.found).toBe(false);
  });

  it("points at the existing pages, and a task has none", () => {
    const [lesson, book, task] = sample().steps;
    expect(stepHref(lesson, "tr")).toBe("/tr/learn/ku-kurmanji/reng");
    expect(stepHref(book, "tr")).toBe("/tr/library/ku-kurmanji/robot-u-tov");
    expect(stepHref({ id: "s-0000000d", kind: "video", ref: "rengen-kilime" }, "ku-kurmanji")).toBe("/ku-kurmanji/tv/rengen-kilime");
    expect(stepHref(task, "tr")).toBeUndefined();
  });
});

describe("where the path lives in the school", () => {
  it("stands behind the Teach gate, and every page of it shows that gate", () => {
    expect(GATE_PLACES.teach.map((place) => place.path)).toContain("/path");
    for (const page of ["/tr/path", "/tr/path/open", "/tr/path/p-0123456789abcdef", "/tr/path/p-0123456789abcdef/edit"]) expect(gateOfPath(page)).toBe("teach");
  });

  it("is named only in interface languages that have its words", () => {
    expect(placesFor("teach", () => true).map((place) => place.path)).toEqual(["/path", "/studio"]);
    expect(placesFor("teach", (key) => key !== "path.").map((place) => place.path)).toEqual(["/studio"]);
  });
});
