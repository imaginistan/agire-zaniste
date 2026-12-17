/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe as suite, expect, it } from "vitest";
import { lessonSchema, type Lesson } from "@/content/schema/lesson.schema";
import { listLessons } from "@/content/registry";
import { myLessons, overlayEntries, overlayGames, overlayLesson, overlayLexicon, overlayOrder } from "@/content/overlay";
import { gameSchema, pressKey, startGame } from "@/engine/blocks/game";
import { apply, applyAll, conflicts, emptyState, lessonHash, lessonKey, orderHash, refFor, type SchoolState } from "@/engine/contrib/apply";
import { cardFromConcept, gameFromChoices, moveInOrder, newContributionId } from "@/engine/contrib/build";
import { describe } from "@/engine/contrib/describe";
import { buildContribution, nextStep, SKIP, type Answer, type GuideContext, type GuidedKind } from "@/engine/contrib/guide";
import { active, emptyLog, keep, readLog, undo } from "@/engine/contrib/log";
import { contentHash } from "@/engine/contrib/hash";
import { parseContribution, type Contribution } from "@/engine/contrib/schema";
import { translatorFor } from "@/i18n/messages";

const read = (path: string): Lesson => lessonSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "content/lessons", path), "utf8")));
const reng = read("ku-kurmanji/reng.json");
const sort = read("ku-kurmanji/feki-an-heywan.json");
const author = { penName: "Mamoste Stêrk", teacherId: "t-abcdefghij" };
const meta = (id: string) => ({ v: 1 as const, id, createdAt: "2026-11-13", author, needsReview: false, madeWith: "hand" as const });

function must(input: unknown): Contribution {
  const parsed = parseContribution(input);
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  return parsed.contribution;
}

const stateWith = (...lessons: Lesson[]): SchoolState => ({
  ...emptyState(),
  lessons: Object.fromEntries(lessons.map((l) => [lessonKey(l.language, l.id), l])),
  known: { "ku-kurmanji/1": listLessons("ku-kurmanji", 1).map((e) => e.id) },
  curricula: { "ku-kurmanji/1": ["reng", "hejmar"] },
});

const addCard = must({
  ...meta("c-addcard000001"),
  kind: "lesson-edit",
  target: refFor(reng),
  ops: [{ op: "add-card", after: "c3", card: cardFromConcept(reng, "orange") ?? cardFromConcept(reng, "white") }],
});

suite("contribution schemas", () => {
  it("accept every kind made by hand", () => {
    expect(addCard.kind).toBe("lesson-edit");
    for (const c of [
      { ...meta("c-wish00000001"), kind: "wish", wish: { what: "Bigger buttons", forWhom: "teachers", why: "", howToKnow: "I can tap them", area: "phone", locale: "tr" } },
      { ...meta("c-lex000000001"), kind: "lexicon", proposal: { action: "add-word", conceptId: "red", language: "ku-kurmanji", word: "sor", reason: "x" } },
      { ...meta("c-ord000000001"), kind: "curriculum", language: "ku-kurmanji", level: 1, lessonIds: ["hejmar", "reng"], base: orderHash(["reng", "hejmar"]) },
    ])
      expect(parseContribution(c).ok).toBe(true);
  });

  it("refuse extra fields, at the top and deep inside (also inside a game or a lesson)", () => {
    const wish = { ...meta("c-wish00000001"), kind: "wish", wish: { what: "a", forWhom: "teachers", why: "", howToKnow: "b", area: "phone", locale: "tr", run: "rm -rf /" } };
    expect(parseContribution(wish).ok).toBe(false);
    expect(parseContribution({ ...meta("c-wish00000001"), kind: "wish", extra: 1, wish: { ...wish.wish, run: undefined } }).ok).toBe(false);
    const game = gameFromChoices({ idea: "collect", player: "🐱", thing: "🍎", count: 3, title: "x", texts: { got: "a", won: "b", lost: "c" }, id: "g1" });
    const sneaky = { ...game, player: { ...game.player, onload: "alert(1)" } };
    const result = parseContribution({ ...meta("c-game00000001"), kind: "game", game: sneaky });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join()).toContain("player.onload: unknown field");
    const lesson = { ...reng, items: reng.items.map((c, i) => (i === 0 ? { ...c, script: "x" } : c)) };
    expect(parseContribution({ ...meta("c-new000000001"), kind: "lesson-new", lesson: { ...lesson, id: "nu" } }).ok).toBe(false);
  });

  it("name pictures by emoji only: no URLs, paths or markup", () => {
    for (const emoji of ["javascript:alert(1)", "/content/x.png", "https://x.y/a.png", "<img>", "🍎\"onerror", "../../etc"]) {
      const c = { ...meta("c-pic000000001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "set-picture", cardId: "c1", at: { part: "prompt" }, emoji }] };
      expect([emoji, parseContribution(c).ok]).toEqual([emoji, false]);
    }
    const ok = { ...meta("c-pic000000001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "set-picture", cardId: "c1", at: { part: "prompt" }, emoji: "3️⃣" }] };
    expect(parseContribution(ok).ok).toBe(true);
  });

  it("refuse ids that are paths, oversized contributions and control characters", () => {
    const target = { ...refFor(reng), lessonId: "../../etc/passwd" };
    expect(parseContribution({ ...meta("c-path00000001"), kind: "lesson-edit", target, ops: [{ op: "remove-card", cardId: "c1" }] }).ok).toBe(false);
    const huge = { ...meta("c-big000000001"), kind: "wish", wish: { what: "x".repeat(900), forWhom: "teachers", why: "y".repeat(900), howToKnow: "z", area: "phone", locale: "tr" } };
    expect(parseContribution(huge).ok).toBe(true);
    const many = { ...meta("c-big000000002"), kind: "translation", target: refFor(reng), locale: "tr", texts: Array.from({ length: 200 }, () => ({ path: "title", text: "w".repeat(1000) })) };
    const r = parseContribution(many);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toContain("too large");
    expect(parseContribution({ ...huge, wish: { ...huge.wish, what: "a‮b" } }).ok).toBe(false);
  });
});

suite("contributions made before levels", () => {
  it("accept and ignore the age on a lesson reference, so a kept change still finds its lesson", () => {
    const old = { ...meta("c-old000000001"), kind: "lesson-edit", target: { ...refFor(reng), ageGroup: "3-6" }, ops: addCard.kind === "lesson-edit" ? addCard.ops : [] };
    const parsed = parseContribution(old);
    expect(parsed.ok).toBe(true);
    if (parsed.ok && parsed.contribution.kind === "lesson-edit") expect("ageGroup" in parsed.contribution.target).toBe(false);
  });

  it("read the age of a lesson order and of a new lesson as the level it stood for", () => {
    const order = parseContribution({ ...meta("c-old000000002"), kind: "curriculum", language: "ku-kurmanji", ageGroup: "7-10", lessonIds: ["reng"], base: orderHash(["reng"]) });
    expect(order.ok && order.contribution.kind === "curriculum" && order.contribution.level).toBe(2);
    const withoutLevel = Object.fromEntries(Object.entries(reng).filter(([key]) => key !== "level"));
    const made = parseContribution({ ...meta("c-old000000003"), kind: "lesson-new", lesson: { ...withoutLevel, id: "rengen-kevn", ageGroup: "11-15" } });
    if (!made.ok) throw new Error(made.errors.join("\n"));
    expect(made.ok && made.contribution.kind === "lesson-new" && made.contribution.lesson.level).toBe(3);
    expect(JSON.stringify(made.ok && made.contribution)).not.toContain("ageGroup");
  });

  it("read the old wish audiences as levels", () => {
    const old = parseContribution({ ...meta("c-old000000004"), kind: "wish", wish: { what: "more colours", forWhom: "children-7-10", why: "", howToKnow: "I see them", area: "lessons", locale: "tr" } });
    expect(old.ok && old.contribution.kind === "wish" && old.contribution.wish.forWhom).toBe("level-2");
  });

  it("still refuse a field that was never part of a contribution", () => {
    const bad = parseContribution({ ...meta("c-old000000005"), kind: "curriculum", language: "ku-kurmanji", level: 1, evil: true, lessonIds: ["reng"], base: orderHash(["reng"]) });
    expect(bad.ok).toBe(false);
  });
});

suite("apply", () => {
  it("adds a card after card 3 without changing the input", () => {
    const state = stateWith(reng);
    const before = JSON.stringify(state);
    const result = apply(state, addCard);
    expect(result.ok).toBe(true);
    expect(JSON.stringify(state)).toBe(before);
    if (!result.ok) return;
    const items = result.value.lessons[lessonKey("ku-kurmanji", "reng")].items;
    expect(items).toHaveLength(7);
    expect(items[3].id).toMatch(/^k-/);
    expect(items[3].options?.some((o) => o.id === items[3].correctOptionId)).toBe(true);
  });

  it("fixes a word, removes, moves and changes a picture by name; each result is a valid lesson", () => {
    const ops = [
      { op: "set-text", cardId: "c1", at: { part: "prompt" }, text: "sorê", before: "sor" },
      { op: "remove-card", cardId: "c6" },
      { op: "move-card", cardId: "c2", after: null },
      { op: "set-picture", cardId: "c1", at: { part: "option", optionId: "o1" }, emoji: "🍎" },
    ];
    const c = must({ ...meta("c-edit00000001"), kind: "lesson-edit", target: refFor(reng), ops });
    const result = apply(stateWith(reng), c);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const lesson = result.value.lessons["ku-kurmanji/reng"];
    expect(lesson.items.map((x) => x.id)).toEqual(["c2", "c1", "c3", "c4", "c5"]);
    expect(lesson.items[1].prompt.text).toBe("sorê");
    expect(lesson.items[1].options?.[0].emoji).toBe("🍎");
    expect(lesson.translations?.tr?.items?.c6).toBeUndefined();
    expect(lessonSchema.safeParse(lesson).success).toBe(true);
  });

  it("refuses unknown pictures, unknown cards, too few cards and unknown lessons", () => {
    const pic = must({ ...meta("c-bad000000001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "set-picture", cardId: "c1", at: { part: "prompt" }, emoji: "🦖" }] });
    expect(apply(stateWith(reng), pic).ok).toBe(false);
    const card = must({ ...meta("c-bad000000002"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "remove-card", cardId: "zz" }] });
    expect(apply(stateWith(reng), card).ok).toBe(false);
    const few = must({ ...meta("c-bad000000003"), kind: "lesson-edit", target: refFor(reng), ops: ["c1", "c2", "c3", "c4"].map((cardId) => ({ op: "remove-card", cardId })) });
    expect(apply(stateWith(reng), few).ok).toBe(false);
    expect(apply(emptyState(), addCard).ok).toBe(false);
  });

  it("writes translations into the layer and refuses helper text that points nowhere", () => {
    const c = must({ ...meta("c-tr0000000001"), kind: "translation", target: refFor(reng), locale: "en", texts: [{ path: "title", text: "Colours" }, { path: "items.c1.prompt", text: "red" }] });
    const result = apply(stateWith(reng), c);
    expect(result.ok && result.value.lessons["ku-kurmanji/reng"].translations?.en?.title).toBe("Colours");
    const bad = must({ ...meta("c-tr0000000002"), kind: "translation", target: refFor(reng), locale: "en", texts: [{ path: "items.zz.hint", text: "x" }] });
    expect(apply(stateWith(reng), bad).ok).toBe(false);
  });

  it("keeps lexicon proposals apart from the shared lexicon and checks them", () => {
    const add = must({ ...meta("c-lex000000001"), kind: "lexicon", proposal: { action: "correct-word", conceptId: "red", language: "ku-kurmanji", word: "sorik", before: "sor", reason: "region" } });
    const result = apply(emptyState(), add);
    expect(result.ok && result.value.lexicon).toHaveLength(1);
    const wrong = must({ ...meta("c-lex000000002"), kind: "lexicon", proposal: { action: "add-word", conceptId: "red", language: "ku-kurmanji", word: "sor", reason: "x" } });
    expect(apply(emptyState(), wrong).ok).toBe(false);
  });

  it("orders lessons only with lessons that exist, and games only with the game maker's pictures", () => {
    const order = must({ ...meta("c-ord000000001"), kind: "curriculum", language: "ku-kurmanji", level: 1, lessonIds: ["hejmar", "reng"], base: orderHash(["reng", "hejmar"]) });
    const r = apply(stateWith(reng), order);
    expect(r.ok && r.value.curricula["ku-kurmanji/1"]).toEqual(["hejmar", "reng"]);
    const ghost = must({ ...order, id: "c-ord000000002", lessonIds: ["reng", "not-a-lesson"] });
    expect(apply(stateWith(reng), ghost).ok).toBe(false);
    const game = gameFromChoices({ idea: "avoid", player: "👧", thing: "🐝", count: 2, title: "Bees", texts: { got: "a", won: "b", lost: "c" }, id: "bees" });
    expect(gameSchema.safeParse(game).success).toBe(true);
    const g = must({ ...meta("c-game00000001"), kind: "game", game });
    expect(apply(emptyState(), g).ok).toBe(true);
    const alien = must({ ...g, id: "c-game00000002", game: { ...game, player: { ...game.player, art: "🦖" } } });
    expect(apply(emptyState(), alien).ok).toBe(false);
  });

  it("applies in order and reports what no longer applies, never half-applying it", () => {
    const remove = must({ ...meta("c-rm0000000001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "remove-card", cardId: "c1" }] });
    const fix = must({ ...meta("c-fx0000000001"), kind: "lesson-edit", target: refFor(reng), ops: [{ op: "set-text", cardId: "c1", at: { part: "prompt" }, text: "x", before: "sor" }] });
    const out = applyAll(stateWith(reng), [remove, fix, addCard]);
    expect(out.applied).toEqual([remove.id, addCard.id]);
    expect(out.failed.map((f) => f.id)).toEqual([fix.id]);
  });
});

suite("conflicts", () => {
  it("notice a lesson that changed since the contribution was made, or is missing", () => {
    expect(conflicts(stateWith(reng), addCard).kind).toBe("none");
    const changed = { ...reng, title: "Rengên din" };
    expect(conflicts(stateWith(changed), addCard).kind).toBe("changed");
    expect(conflicts(emptyState(), addCard).kind).toBe("missing");
    const order = must({ ...meta("c-ord000000001"), kind: "curriculum", language: "ku-kurmanji", level: 1, lessonIds: ["hejmar", "reng"], base: orderHash(["reng", "hejmar"]) });
    expect(conflicts(stateWith(reng), order).kind).toBe("none");
    expect(conflicts({ ...stateWith(reng), curricula: { "ku-kurmanji/1": ["hejmar"] } }, order).kind).toBe("changed");
  });

  it("hash content stably whatever the key order", () => {
    expect(contentHash({ a: 1, b: [1, 2] })).toBe(contentHash({ b: [1, 2], a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
    expect(lessonHash(reng)).toMatch(/^[0-9a-f]{16}$/);
  });
});

suite("describe", () => {
  it("says what a change does in the interface language", () => {
    expect(describe(addCard, "en", reng).headline).toMatch(/^Adds 1 card \(“.+”\) to “Reng”, after card 3$/);
    expect(describe(addCard, "tr", reng).headline).toContain("Reng");
    const wish = must({ ...meta("c-wish00000001"), kind: "wish", wish: { what: "Bigger buttons", forWhom: "teachers", why: "", howToKnow: "I can tap them", area: "phone", locale: "en" } });
    const d = describe(wish, "en");
    expect(d.headline).toBe("A wish: Bigger buttons");
    expect(d.lines.join(" ")).toContain("does not change by itself");
    const model = { ...wish, needsReview: true };
    expect(describe(model, "en").lines.join(" ")).toContain("assistant");
    for (const locale of ["ku-kurmanji", "ku-sorani", "ku-zazaki", "ar", "fa"]) expect(describe(addCard, locale, reng).headline).not.toContain("contrib.");
  });
});

suite("the contribution log", () => {
  it("keeps in order, undoes, keeps again, and drops entries that no longer validate", () => {
    let log = keep(emptyLog(), addCard, "t1");
    const wish = must({ ...meta("c-wish00000001"), kind: "wish", wish: { what: "a", forWhom: "teachers", why: "", howToKnow: "b", area: "phone", locale: "en" } });
    log = keep(log, wish, "t2");
    expect(active(log).map((c) => c.id)).toEqual([addCard.id, wish.id]);
    log = undo(log, addCard.id, "t3");
    expect(active(log).map((c) => c.id)).toEqual([wish.id]);
    log = keep(log, addCard, "t4");
    expect(active(log).map((c) => c.id)).toEqual([wish.id, addCard.id]);
    const stored = JSON.parse(JSON.stringify(log));
    stored.entries.push({ seq: 99, state: "kept", at: "x", origin: "mine", contribution: { kind: "wish", evil: true } });
    const { log: back, dropped } = readLog(stored);
    expect(dropped).toBe(1);
    expect(active(back).map((c) => c.id)).toEqual([wish.id, addCard.id]);
  });
});

suite("the device overlay", () => {
  const entries = listLessons("ku-kurmanji", 1);
  it("marks changed lessons and adds lessons made on the device, in their level only", () => {
    const newLesson = { ...reng, id: "rengen-min", title: "Rengên min" };
    const made = must({ ...meta("c-new000000001"), kind: "lesson-new", lesson: newLesson });
    const tr = must({ ...meta("c-tr0000000001"), kind: "translation", target: refFor(reng), locale: "en", texts: [{ path: "title", text: "My colours" }] });
    const out = overlayEntries(entries, "ku-kurmanji", 1, [addCard, made, tr], "en");
    const r = out.find((e) => e.id === "reng")!;
    expect(r.mine).toBe(true);
    expect(r.cardCount).toBe(7);
    expect(r.translations?.en?.title).toBe("My colours");
    const mine = out.find((e) => e.id === "rengen-min")!;
    expect(mine.href).toBe("/en/studio/play?language=ku-kurmanji&id=rengen-min");
    expect(out.filter((e) => e.mine)).toHaveLength(2);
    expect(overlayEntries(listLessons("ku-kurmanji", 2), "ku-kurmanji", 2, [made], "en").some((e) => e.id === "rengen-min")).toBe(false);
    expect(overlayEntries(entries, "ku-kurmanji", 1, [], "en")).toEqual(entries);
    expect(myLessons([made]).map((l) => l.id)).toEqual(["rengen-min"]);
  });

  it("resolves a lesson, an order, games and lexicon proposals", () => {
    const o = overlayLesson(reng, [addCard]);
    expect(o.mine).toBe(true);
    expect(o.lesson.items).toHaveLength(7);
    expect(overlayLesson(sort, [addCard]).mine).toBe(false);
    const order = must({ ...meta("c-ord000000001"), kind: "curriculum", language: "ku-kurmanji", level: 1, lessonIds: ["hejmar", "reng"], base: orderHash(["reng", "hejmar"]) });
    expect(overlayOrder(["reng", "hejmar"], "ku-kurmanji", 1, [order])).toEqual({ order: ["hejmar", "reng"], mine: true });
    expect(overlayOrder(["reng", "hejmar"], "ku-kurmanji", 2, [order]).mine).toBe(false);
    const game = must({ ...meta("c-game00000001"), kind: "game", game: gameFromChoices({ idea: "reach", player: "🤖" as string, thing: "🪨", count: 3, title: "Robot", texts: { got: "a", won: "b", lost: "c" }, id: "robot" }) });
    expect(overlayGames([game])).toHaveLength(1);
    const lex = must({ ...meta("c-lex000000001"), kind: "lexicon", proposal: { action: "correct-word", conceptId: "red", language: "ku-kurmanji", word: "sorik", before: "sor", reason: "region" } });
    expect(overlayLexicon([lex])[0].proposal.action).toBe("correct-word");
  });

  it("is never used by the diploma code (signed things come from shipped content only)", () => {
    const files = (dir: string): string[] => readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]));
    for (const file of [...files("src/credentials"), ...files("src/components/diploma"), ...files("app/api/credentials")]) {
      const text = readFileSync(join(process.cwd(), file), "utf8");
      expect([file, /content\/overlay|use-overlay|engine\/contrib/.test(text)]).toEqual([file, false]);
    }
  });
});

suite("the guided path (no model)", () => {
  const t = translatorFor("tr");
  const ctx = (lesson?: Lesson, order?: string[]): GuideContext => ({
    locale: "tr",
    languages: [{ code: "ku-kurmanji", name: "Kurmancî" }],
    lessonsFor: (language, level) => listLessons(language, level).map((e) => ({ id: e.id, title: e.title })),
    lesson,
    order,
  });
  function walk(kind: GuidedKind, pick: (stepId: string, choices: string[]) => Answer | undefined, context: GuideContext): Answer[] {
    const answers: Answer[] = [];
    for (let i = 0; i < 30; i++) {
      const step = nextStep(kind, answers, context);
      if (!step) return answers;
      if (step.wait || step.dead) throw new Error(`stuck at ${step.id}`);
      const answer = pick(step.id, step.choices.map((c) => c.id)) ?? { step: step.id, choice: step.choices[0]?.id };
      answers.push(answer);
    }
    throw new Error("too many steps");
  }
  const input = (id: string) => ({ id, createdAt: "2026-11-13", author, t });

  it("finishes every kind by tapping (a typed word only where the word itself is the content)", () => {
    const edit = walk("lesson-edit", (s) => (s === "lesson" ? { step: s, choice: "reng" } : s === "change" ? { step: s, choice: "add" } : s === "position" ? { step: s, choice: "c3" } : undefined), ctx(reng));
    const built = buildContribution("lesson-edit", edit, ctx(reng), input("c-guide0000001"));
    expect(built.ok).toBe(true);
    if (built.ok) expect(apply(stateWith(reng), built.contribution).ok).toBe(true);

    const fix = walk("lesson-edit", (s, ids) => (s === "lesson" ? { step: s, choice: "reng" } : s === "change" ? { step: s, choice: "fix" } : s === "text" ? { step: s, choice: ids[0], text: ids[0] ? undefined : "sorê" } : undefined), ctx(reng));
    expect(buildContribution("lesson-edit", fix, ctx(reng), input("c-guide0000002")).ok).toBe(true);

    const pic = walk("lesson-edit", (s) => (s === "lesson" ? { step: s, choice: "reng" } : s === "change" ? { step: s, choice: "picture" } : undefined), ctx(reng));
    const picBuilt = buildContribution("lesson-edit", pic, ctx(reng), input("c-guide0000003"));
    expect(picBuilt.ok && apply(stateWith(reng), picBuilt.contribution).ok).toBe(true);

    const tr = walk("translation", (s, ids) => (s === "lesson" ? { step: s, choice: "reng" } : s.startsWith("t:") ? { step: s, choice: ids[0] ?? SKIP, text: ids[0] ? undefined : "Renkler" } : undefined), { ...ctx(reng), locale: "en" });
    const trBuilt = buildContribution("translation", tr, { ...ctx(reng), locale: "en" }, input("c-guide0000004"));
    expect(trBuilt.ok && apply(stateWith(reng), trBuilt.contribution).ok).toBe(true);

    const lex = walk("lexicon", (s) => (s === "action" ? { step: s, choice: "correct-word" } : s === "word" ? { step: s, text: "sorik" } : undefined), ctx());
    const lexBuilt = buildContribution("lexicon", lex, ctx(), input("c-guide0000005"));
    expect(lexBuilt.ok && apply(emptyState(), lexBuilt.contribution).ok).toBe(true);

    const order = walk("curriculum", (s) => (s === "order" ? { step: s, text: JSON.stringify(["hejmar", "reng"]) } : undefined), ctx(undefined, ["reng", "hejmar"]));
    const orderBuilt = buildContribution("curriculum", order, ctx(undefined, ["reng", "hejmar"]), input("c-guide0000006"));
    expect(orderBuilt.ok && apply(stateWith(reng), orderBuilt.contribution).ok).toBe(true);

    const game = walk("game", () => undefined, ctx());
    const gameBuilt = buildContribution("game", game, ctx(), input("c-guide0000007"));
    expect(gameBuilt.ok && apply(emptyState(), gameBuilt.contribution).ok).toBe(true);
    if (gameBuilt.ok && gameBuilt.contribution.kind === "game") {
      let play = startGame(gameBuilt.contribution.game);
      play = pressKey(gameBuilt.contribution.game, play, "right");
      expect(play.player.x).toBe(1);
    }

    const wish = walk("wish", () => undefined, ctx());
    const wishBuilt = buildContribution("wish", wish, ctx(), input("c-guide0000008"));
    expect(wishBuilt.ok).toBe(true);
    if (wishBuilt.ok && wishBuilt.contribution.kind === "wish") expect(wishBuilt.contribution.wish.what).toBe(t("contrib.guide.wish.what.bigger"));
  });

  it("asks one question at a time and waits for the lesson to load", () => {
    const answers: Answer[] = [
      { step: "language", choice: "ku-kurmanji" },
            { step: "lesson", choice: "reng" },
    ];
    expect(nextStep("lesson-edit", answers, ctx())?.wait).toBe(true);
    expect(nextStep("lesson-edit", answers, ctx(reng))?.id).toBe("change");
    expect(nextStep("translation", answers, { ...ctx(reng), locale: "ku-kurmanji" })?.dead).toBe(true);
  });

  it("makes cards shaped like their lesson and fresh ids", () => {
    expect(cardFromConcept(sort, "apple")?.group).toBe(sort.groups?.[0]?.id);
    expect(cardFromConcept(reng, "no-such-concept")).toBeNull();
    expect(newContributionId()).toMatch(/^c-[a-z2-7]{16}$/);
    expect(moveInOrder(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(moveInOrder(["a", "b"], "a", -1)).toEqual(["a", "b"]);
  });
});
