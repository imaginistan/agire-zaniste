/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon } from "@/components/art/icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import { Button, Picture } from "@/components/ui/primitives";
import {
  COLS,
  GAME_ART,
  KEYS,
  ROWS,
  gameSchema,
  pressKey,
  startGame,
  templates,
  tick,
  type Action,
  type Condition,
  type Game,
  type GameEvent,
  type Key,
  type PlayState,
  type TemplateTexts,
  type Rule,
} from "@/engine/blocks/game";
import { useT } from "@/i18n/provider";
import { playTone } from "@/lib/audio/player";
import { asciiFileName, saveBlob } from "@/lib/storage/save-blob";
import { overlayGames } from "@/content/overlay";
import { useOverlay } from "@/content/use-overlay";

const DRAFT_KEY = "game-maker:draft";
const ART: readonly string[] = GAME_ART;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const EVENT_DEFAULT: Record<GameEvent["type"], GameEvent> = {
  start: { type: "start" },
  key: { type: "key", key: "right" },
  touch: { type: "touch", art: "🍎" },
  every: { type: "every", seconds: 1 },
  score: { type: "score", value: 5 },
};
const CONDITION_DEFAULT: Record<Condition["type"], Condition> = {
  always: { type: "always" },
  scoreAtLeast: { type: "scoreAtLeast", value: 3 },
  noneLeft: { type: "noneLeft", art: "🍎" },
};
const ACTION_DEFAULT: Record<Action["type"], Action> = {
  move: { type: "move", key: "right" },
  stepBack: { type: "stepBack" },
  score: { type: "score", amount: 1 },
  say: { type: "say", text: "" },
  removeTouched: { type: "removeTouched" },
  spawn: { type: "spawn", art: "⭐" },
  wander: { type: "wander", art: "🐝" },
  sound: { type: "sound", tone: "correct" },
  win: { type: "win" },
  lose: { type: "lose" },
};

/** A fresh action of the given kind; a new "say" block starts with the localized cheer. */
function actionDefault(type: Action["type"], cheer: string): Action {
  return type === "say" ? { type: "say", text: cheer } : ACTION_DEFAULT[type];
}

const selectClass = "rounded-lg border border-white/30 bg-[#1f2430] px-2 py-1 font-bold text-white";

function ArtSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select className={selectClass} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {ART.map((a) => (
        <option key={a} value={a}>
          {a}
        </option>
      ))}
    </select>
  );
}
function KeySelect({ value, onChange, label }: { value: Key; onChange: (v: Key) => void; label: string }) {
  const t = useT();
  const tKey = (k: Key) => t(`game.keyName.${k}`);
  return (
    <select className={selectClass} value={value} onChange={(e) => onChange(e.target.value as Key)} aria-label={label}>
      {KEYS.map((k) => (
        <option key={k} value={k}>
          {tKey(k)}
        </option>
      ))}
    </select>
  );
}
function NumberInput({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return <input type="number" className={`${selectClass} w-16`} value={value} min={min} max={max} aria-label={label} onChange={(e) => onChange(Math.min(max, Math.max(min, Math.round(Number(e.target.value) || 0))))} />;
}

/** One rule as three coloured blocks: WHEN … IF … DO … */
function RuleBlock({ rule, onChange, onRemove, index }: { rule: Rule; onChange: (r: Rule) => void; onRemove: () => void; index: number }) {
  const t = useT();
  const w = rule.when;
  const c = rule.if;
  const label = (part: string) => `${t(`game.${part}`)} (${index + 1})`;
  return (
    <li className="space-y-1" aria-label={t("game.rule", { n: index + 1 })}>
      <div className="flex flex-wrap items-center gap-2 rounded-t-xl rounded-br-xl bg-[#c2410c] px-3 py-2 text-white shadow">
        <span className="font-extrabold">{t("game.when")}</span>
        <select className={selectClass} value={w.type} aria-label={label("when")} onChange={(e) => onChange({ ...rule, when: EVENT_DEFAULT[e.target.value as GameEvent["type"]] })}>
          {(Object.keys(EVENT_DEFAULT) as GameEvent["type"][]).map((k) => (
            <option key={k} value={k}>
              {t(`game.event.${k}`)}
            </option>
          ))}
        </select>
        {w.type === "key" ? <KeySelect value={w.key} label={t("game.key")} onChange={(key) => onChange({ ...rule, when: { type: "key", key } })} /> : null}
        {w.type === "touch" ? <ArtSelect value={w.art} label={t("game.thing")} onChange={(art) => onChange({ ...rule, when: { type: "touch", art } })} /> : null}
        {w.type === "every" ? <NumberInput value={w.seconds} min={1} max={10} label={t("game.seconds")} onChange={(seconds) => onChange({ ...rule, when: { type: "every", seconds } })} /> : null}
        {w.type === "score" ? <NumberInput value={w.value} min={1} max={99} label={t("game.points")} onChange={(value) => onChange({ ...rule, when: { type: "score", value } })} /> : null}
        <button type="button" className="ms-auto rounded-md px-2 font-bold hover:bg-white/20" onClick={onRemove} aria-label={t("game.removeRule", { n: index + 1 })}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="ms-4 flex flex-wrap items-center gap-2 rounded-xl bg-[#1d4ed8] px-3 py-2 text-white shadow">
        <span className="font-extrabold">{t("game.if")}</span>
        <select className={selectClass} value={c.type} aria-label={label("if")} onChange={(e) => onChange({ ...rule, if: CONDITION_DEFAULT[e.target.value as Condition["type"]] })}>
          {(Object.keys(CONDITION_DEFAULT) as Condition["type"][]).map((k) => (
            <option key={k} value={k}>
              {t(`game.cond.${k}`)}
            </option>
          ))}
        </select>
        {c.type === "scoreAtLeast" ? <NumberInput value={c.value} min={0} max={99} label={t("game.points")} onChange={(value) => onChange({ ...rule, if: { type: "scoreAtLeast", value } })} /> : null}
        {c.type === "noneLeft" ? <ArtSelect value={c.art} label={t("game.thing")} onChange={(art) => onChange({ ...rule, if: { type: "noneLeft", art } })} /> : null}
      </div>
      <div className="ms-4 space-y-1 rounded-b-xl rounded-tr-xl bg-[#15803d] px-3 py-2 text-white shadow">
        <span className="font-extrabold">{t("game.do")}</span>
        <ol className="space-y-1">
          {rule.do.map((a, i) => {
            const setA = (next: Action) => onChange({ ...rule, do: rule.do.map((x, j) => (j === i ? next : x)) });
            return (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <select className={selectClass} value={a.type} aria-label={`${label("do")} ${i + 1}`} onChange={(e) => setA(actionDefault(e.target.value as Action["type"], t("game.tpl.cheer")))}>
                  {(Object.keys(ACTION_DEFAULT) as Action["type"][]).map((k) => (
                    <option key={k} value={k}>
                      {t(`game.action.${k}`)}
                    </option>
                  ))}
                </select>
                {a.type === "move" ? <KeySelect value={a.key} label={t("game.key")} onChange={(key) => setA({ type: "move", key })} /> : null}
                {a.type === "score" ? <NumberInput value={a.amount} min={-10} max={10} label={t("game.points")} onChange={(amount) => setA({ type: "score", amount })} /> : null}
                {a.type === "say" ? <input className={`${selectClass} min-w-28 flex-1`} value={a.text} maxLength={80} dir="auto" aria-label={t("game.text")} onChange={(e) => setA({ type: "say", text: e.target.value })} /> : null}
                {a.type === "spawn" || a.type === "wander" ? <ArtSelect value={a.art} label={t("game.thing")} onChange={(art) => setA({ ...a, art })} /> : null}
                {a.type === "sound" ? (
                  <select className={selectClass} value={a.tone} aria-label={t("game.sound")} onChange={(e) => setA({ type: "sound", tone: e.target.value as "tap" | "correct" | "wrong" })}>
                    {(["tap", "correct", "wrong"] as const).map((tone) => (
                      <option key={tone} value={tone}>
                        {t(`game.tone.${tone}`)}
                      </option>
                    ))}
                  </select>
                ) : null}
                {rule.do.length > 1 ? (
                  <button type="button" className="rounded-md px-2 hover:bg-white/20" aria-label={t("game.removeAction")} onClick={() => onChange({ ...rule, do: rule.do.filter((_, j) => j !== i) })}>
                    <Icon name="close" size={18} />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
        {rule.do.length < 8 ? (
          <button type="button" className="rounded-md border border-white/40 px-2 py-0.5 text-sm font-bold hover:bg-white/20" onClick={() => onChange({ ...rule, do: [...rule.do, { type: "say", text: "" }] })}>
            + {t("game.addAction")}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** The texts of the ready-made games, in the interface language. */
function useTemplateTexts(): TemplateTexts {
  const t = useT();
  return useMemo(
    () => ({
      collectTitle: t("game.tpl.collect.title"),
      collectEat: t("game.tpl.collect.eat"),
      cheer: t("game.tpl.cheer"),
      beesTitle: t("game.tpl.bees.title"),
      beesSting: t("game.tpl.bees.sting"),
      beesStar: t("game.tpl.bees.star"),
      robotTitle: t("game.tpl.robot.title"),
      robotWall: t("game.tpl.robot.wall"),
    }),
    [t],
  );
}

/**
 * Block-coding game maker: children place a player and things on a grid and write rules
 * ("WHEN the cat touches an apple, IF always, DO add 1 point and say 'sêv'"), then play their game.
 * Games are saved in the browser and can be shared as small JSON files.
 */
export function GameMaker() {
  const t = useT();
  const texts = useTemplateTexts();
  // Games the teacher made in the workshop and kept on this device (the device overlay).
  const myGames = overlayGames(useOverlay().contributions);
  const [game, setGame] = useState<Game | null>(null);
  const [mode, setMode] = useState<"edit" | "play">("edit");
  const [brush, setBrush] = useState<string>("🍎");
  const [play, setPlay] = useState<PlayState | null>(null);
  const [importError, setImportError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // A template opened from a link is not saved over the child's draft until they change it.
  const linkedTemplate = useRef<Game | null>(null);

  useEffect(() => {
    // A link such as ?template=robot-to-apple (from a learning track) opens that template instead of the draft.
    const asked = new URLSearchParams(window.location.search).get("template");
    const fromLink = templates(texts).find((g) => g.id === asked) ?? null;
    linkedTemplate.current = fromLink;
    (fromLink ? Promise.resolve(fromLink) : get(DRAFT_KEY))
      .then((raw) => {
        const parsed = fromLink ? { success: true as const, data: fromLink } : gameSchema.safeParse(raw);
        setGame(parsed.success ? parsed.data : templates(texts)[0]);
      })
      .catch(() => setGame(templates(texts)[0]));
  }, [texts]);
  useEffect(() => {
    if (game && game !== linkedTemplate.current) void set(DRAFT_KEY, game).catch(() => undefined);
  }, [game]);

  // Clock for "every N seconds" rules, and sounds from the last update.
  useEffect(() => {
    if (mode !== "play" || !game) return;
    const id = window.setInterval(() => setPlay((s) => (s ? tick(game, s, 0.25) : s)), 250);
    return () => window.clearInterval(id);
  }, [mode, game]);
  useEffect(() => {
    play?.sounds.forEach((tone) => void playTone(tone));
  }, [play?.sounds]);

  function startPlaying() {
    if (!game) return;
    setPlay(startGame(game, Date.now() % 100000));
    setMode("play");
  }
  function key(k: Key) {
    if (game) setPlay((s) => (s ? pressKey(game, s, k) : s));
  }
  useEffect(() => {
    if (mode !== "play") return;
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Key> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
      const k = map[e.key];
      if (k && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        if (game) setPlay((s) => (s ? pressKey(game, s, k) : s));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, game]);

  function paint(x: number, y: number) {
    if (!game) return;
    if (brush === "player") return setGame({ ...game, player: { ...game.player, x, y }, things: game.things.filter((th) => th.x !== x || th.y !== y) });
    const here = game.things.find((th) => th.x === x && th.y === y);
    if (brush === "erase" || (here && here.art === brush)) return setGame({ ...game, things: game.things.filter((th) => th !== here) });
    if (game.player.x === x && game.player.y === y) return;
    setGame({ ...game, things: [...game.things.filter((th) => th !== here), { id: uid("thing"), art: brush, x, y }] });
  }

  async function importFile(file: File) {
    setImportError(false);
    try {
      const parsed = gameSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) throw new Error("invalid");
      setGame(parsed.data);
      setMode("edit");
    } catch {
      setImportError(true);
    }
  }

  if (!game) return null;
  const view = mode === "play" && play ? { player: play.player, things: play.things } : { player: game.player, things: game.things };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-bold text-muted">
          {t("game.titleLabel")}
          <input className="cira-input rounded-xl px-3 py-2 text-base text-foreground" value={game.title} maxLength={80} dir="auto" onChange={(e) => setGame({ ...game, title: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-muted">
          {t("game.template")}
          <select
            className="cira-input rounded-xl px-3 py-2 text-base text-foreground"
            value=""
            onChange={(e) => {
              const chosen = e.target.value === "empty" ? { version: 1 as const, id: uid("game"), title: "", player: { art: "🐱", x: 0, y: 0 }, things: [], rules: [] } : (templates(texts).find((g) => g.id === e.target.value) ?? myGames.find((g) => `mine:${g.id}` === e.target.value));
              if (chosen) {
                setGame(chosen);
                setMode("edit");
              }
            }}
          >
            <option value="">…</option>
            {templates(texts).map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
            <option value="empty">{t("game.empty")}</option>
            {myGames.length > 0 ? (
              <optgroup label={t("contrib.game.mine")}>
                {myGames.map((g) => (
                  <option key={g.id} value={`mine:${g.id}`}>
                    {g.title}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("game.mode")}>
        <button type="button" role="tab" aria-selected={mode === "edit"} className={`cira-tile rounded-xl px-4 py-2 font-bold ${mode === "edit" ? "is-selected" : ""}`} onClick={() => setMode("edit")}>
          <Icon name="edit" size={18} className="me-2 inline-block align-middle" />{t("game.edit")}
        </button>
        <button type="button" role="tab" aria-selected={mode === "play"} className={`cira-tile rounded-xl px-4 py-2 font-bold ${mode === "play" ? "is-selected" : ""}`} onClick={startPlaying}>
          <Icon name="play" size={18} className="me-2 inline-block align-middle" />{t("game.play")}
        </button>
      </div>

      {mode === "play" && play ? (
        <div className="flex flex-wrap items-center gap-3 text-lg font-bold" aria-live="polite">
          <span>
            {t("game.score")}: <span className="font-mono">{play.score}</span>
          </span>
          {play.said ? (
            <span className="rounded-xl bg-panel border border-line px-3 py-1 text-foreground" dir="auto">
              {play.said}
            </span>
          ) : null}
          {play.status === "won" ? <span className="text-success-ink"><Icon name="star" size={18} className="inline align-text-bottom" /> {t("game.won")}</span> : null}
          {play.status === "lost" ? <span className="text-danger-ink">{t("game.lost")}</span> : null}
          {play.status !== "playing" ? (
            <Button variant="secondary" onClick={startPlaying}>
              ↺ {t("game.again")}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-1 rounded-card border border-border bg-[#14223f] p-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }} role="group" aria-label={t("game.board")} dir="ltr">
        {Array.from({ length: ROWS }, (_, y) =>
          Array.from({ length: COLS }, (_, x) => {
            const isPlayer = view.player.x === x && view.player.y === y;
            const thing = view.things.find((th) => th.x === x && th.y === y);
            const art = isPlayer ? game.player.art : thing?.art;
            return (
              <button
                key={`${x}-${y}`}
                type="button"
                aria-label={`${x + 1},${y + 1}${art ? ` ${art}` : ""}`}
                disabled={mode === "play"}
                onClick={() => paint(x, y)}
                className={`flex aspect-square items-center justify-center rounded-md ${isPlayer ? "bg-[var(--panel-2)] ring-2 ring-[var(--signal)]" : "bg-white/5"} disabled:cursor-default`}
              >
                {art ? <Picture emoji={art} className="text-2xl" /> : null}
              </button>
            );
          }),
        )}
      </div>

      {mode === "play" ? (
        <div className="mx-auto grid w-48 grid-cols-3 gap-2" dir="ltr" role="group" aria-label={t("game.arrows")}>
          <span />
          <Button onClick={() => key("up")} aria-label={t("game.keyName.up")}><Icon name="arrowUp" size={22} /></Button>
          <span />
          <Button onClick={() => key("left")} aria-label={t("game.keyName.left")}><Icon name="arrowLeft" size={22} /></Button>
          <Button onClick={() => key("down")} aria-label={t("game.keyName.down")}><Icon name="arrowDown" size={22} /></Button>
          <Button onClick={() => key("right")} aria-label={t("game.keyName.right")}><Icon name="arrowRight" size={22} /></Button>
        </div>
      ) : (
        <>
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-muted">{t("game.brush")}</legend>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={brush === "player"} onClick={() => setBrush("player")} className={`cira-tile rounded-xl px-2 py-1 text-sm font-bold ${brush === "player" ? "is-selected" : ""}`}>
                <Icon name="star" size={16} className="me-2 inline-block align-middle" />{t("game.player")}
              </button>
              {ART.map((a) => (
                <button key={a} type="button" aria-pressed={brush === a} onClick={() => setBrush(a)} className={`cira-tile rounded-xl p-1 ${brush === a ? "is-selected" : ""}`} aria-label={`${t("game.place")} ${a}`}>
                  <Picture emoji={a} className="text-2xl" />
                </button>
              ))}
              <button type="button" aria-pressed={brush === "erase"} onClick={() => setBrush("erase")} className={`cira-tile rounded-xl px-2 py-1 text-sm font-bold ${brush === "erase" ? "is-selected" : ""}`}>
                ⌫ {t("game.erase")}
              </button>
            </div>
            <label className="mt-2 flex items-center gap-2 text-sm font-bold text-muted">
              {t("game.playerLooks")}
              <ArtSelect value={game.player.art} label={t("game.playerLooks")} onChange={(art) => setGame({ ...game, player: { ...game.player, art } })} />
            </label>
          </fieldset>

          <section aria-labelledby="rules-heading" className="space-y-3">
            <h2 id="rules-heading" className="text-2xl font-extrabold">
              {t("game.rules")}
            </h2>
            <p className="text-sm text-muted">{t("game.rulesHint")}</p>
            <ol className="space-y-4">
              {game.rules.map((rule, i) => (
                <RuleBlock
                  key={rule.id}
                  index={i}
                  rule={rule}
                  onChange={(next) => setGame({ ...game, rules: game.rules.map((r) => (r.id === rule.id ? next : r)) })}
                  onRemove={() => setGame({ ...game, rules: game.rules.filter((r) => r.id !== rule.id) })}
                />
              ))}
            </ol>
            <Button
              variant="secondary"
              disabled={game.rules.length >= 30}
              onClick={() => setGame({ ...game, rules: [...game.rules, { id: uid("rule"), when: { type: "key", key: "right" }, if: { type: "always" }, do: [{ type: "move", key: "right" }] }] })}
            >
              + {t("game.addRule")}
            </Button>
          </section>

          <section className="cira-card flex flex-wrap items-center gap-2 rounded-card p-3">
            <Button variant="ghost" onClick={() => saveBlob(new Blob([JSON.stringify(game, null, 2)], { type: "application/json" }), `${asciiFileName(game.title, "agire-game")}.json`)}>
              <Icon name="download" size={18} className="me-2 inline-block align-middle" />{t("game.export")}
            </Button>
            <Button variant="ghost" onClick={() => fileInput.current?.click()}>
              <Icon name="upload" size={18} className="me-2 inline-block align-middle" />{t("game.import")}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label={t("game.import")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importFile(f);
                e.target.value = "";
              }}
            />
            {importError ? <p className="w-full text-sm text-danger-ink">{t("game.importFailed")}</p> : null}
          </section>
        </>
      )}
    </div>
  );
}
