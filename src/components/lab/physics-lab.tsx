/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
import { Icon } from "@/components/art/icon";
import Matter from "matter-js";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { drawArt } from "@/components/media-studio/render";
import {
  CART_MASSES,
  GROUND_Y,
  HEIGHT,
  PIVOT,
  PLANETS,
  SEAT_SPACING,
  STEP_MS,
  WIDTH,
  balanceLab,
  collisionLab,
  gravityLab,
  type BalanceLab,
  type CartMass,
  type CollisionLab,
  type ExperimentId,
  type GravityLab,
  type Lab,
  type Planet,
} from "@/engine/lab/experiments";
import { LOCALE_META } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { useLocale, useT } from "@/i18n/provider";
import { formatDigits, type NumeralSystem } from "@/i18n/script/transliterate";

type AnyLab = GravityLab | CollisionLab | BalanceLab;

function draw(ctx: CanvasRenderingContext2D, lab: Lab, experiment: ExperimentId, numerals: NumeralSystem) {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#0b1020");
  sky.addColorStop(1, "#14223f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Measuring grid, like graph paper in a lab notebook.
  ctx.strokeStyle = "rgba(61,255,160,0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GROUND_Y);
    ctx.stroke();
  }
  for (let y = GROUND_Y; y > 0; y -= 50) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#4f7326";
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  for (let x = 0; x < WIDTH; x += 20) {
    ctx.fillStyle = (x / 20) % 2 ? "#a8281f" : "#d99a14";
    ctx.fillRect(x, GROUND_Y, 10, 5);
  }
  if (experiment === "balance") {
    // A post with the pivot pin on top; the beam hangs from the pin on a short rod.
    ctx.fillStyle = "#5e3a21";
    ctx.fillRect(PIVOT.x - 8, PIVOT.y, 16, GROUND_Y - PIVOT.y);
    ctx.fillRect(PIVOT.x - 50, GROUND_Y - 10, 100, 10);
    const plank = lab.bodies[0]?.body;
    if (plank) {
      ctx.strokeStyle = "#d99a14";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(PIVOT.x, PIVOT.y);
      ctx.lineTo(plank.position.x, plank.position.y);
      ctx.stroke();
    }
  }
  for (const item of lab.bodies) {
    const b = item.body;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    b.vertices.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)));
    ctx.closePath();
    ctx.fill();
    if (item.art) {
      const size = Math.min(b.bounds.max.x - b.bounds.min.x, b.bounds.max.y - b.bounds.min.y, 64);
      drawArt(ctx, item.art, b.position.x, b.position.y, Math.max(size, 30), (b.angle * 180) / Math.PI);
    }
  }
  if (experiment === "balance") {
    ctx.fillStyle = "#f3e6cc";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    const plank = lab.bodies[0].body;
    for (let s = -4; s <= 4; s++) {
      const x = plank.position.x + s * SEAT_SPACING * Math.cos(plank.angle);
      const y = plank.position.y + s * SEAT_SPACING * Math.sin(plank.angle);
      ctx.fillText(formatDigits(String(Math.abs(s)), numerals), x, y + 28);
    }
    ctx.fillStyle = "#3dffa0";
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Pocket physics lab: gravity in air and in a vacuum (on Earth, the Moon or Mars), carts that
 * collide, and a seesaw to balance. The stage can be touched: bodies can be picked up and dropped.
 */
export function PhysicsLab() {
  const t = useT();
  const locale = useLocale();
  const [experiment, setExperiment] = useState<ExperimentId>("gravity");
  const [planet, setPlanet] = useState<Planet>("earth");
  const [air, setAir] = useState(false);
  const [cart, setCart] = useState<CartMass>("same");
  const [weight, setWeight] = useState(1);
  const [running, setRunning] = useState(false);
  const [readings, setReadings] = useState<Record<string, number | null>>({});
  const [lab, setLab] = useState<AnyLab>(() => gravityLab());
  const canvas = useRef<HTMLCanvasElement>(null);
  const grab = useRef<Matter.Constraint | null>(null);

  function rebuild(next: { experiment?: ExperimentId; planet?: Planet; air?: boolean; cart?: CartMass }, run: boolean) {
    const e = next.experiment ?? experiment;
    const fresh = e === "gravity" ? gravityLab({ planet: next.planet ?? planet, air: next.air ?? air }) : e === "collision" ? collisionLab({ right: next.cart ?? cart }) : balanceLab();
    setLab(fresh);
    setReadings({});
    setRunning(run || e === "balance");
  }

  // Physics advances on the clock (fixed 60 Hz steps, catching up after a slow moment), drawing on
  // animation frames. Keeping them apart means a browser that slows down animation frames (WebKit in
  // the background, battery savers) still runs the experiment at the right speed.
  useEffect(() => {
    const current = lab;
    let last = performance.now();
    const clock = window.setInterval(() => {
      const now = performance.now();
      const due = Math.min(30, Math.floor((now - last) / STEP_MS));
      if (running) for (let i = 0; i < due; i++) current.step();
      last += due * STEP_MS;
      if ("landed" in current) setReadings({ ...current.landed });
      else if ("speeds" in current) setReadings(current.speeds());
      else setReadings({ angle: current.angle(), torque: current.torque() });
    }, 50);
    return () => window.clearInterval(clock);
  }, [running, lab]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const frame = () => {
      draw(ctx, lab, experiment, LOCALE_META[locale].numerals);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [experiment, lab, locale]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WIDTH, y: ((e.clientY - r.top) / r.height) * HEIGHT };
  }
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const current = lab;
    const p = point(e);
    const [body] = Matter.Query.point(current.bodies.map((b) => b.body).filter((b) => !b.isStatic && b.label !== "plank"), p);
    if (!body) return;
    const c = Matter.Constraint.create({ pointA: p, bodyB: body, pointB: { x: p.x - body.position.x, y: p.y - body.position.y }, stiffness: 0.1, damping: 0.1, length: 0 });
    Matter.Composite.add(current.engine.world, c);
    grab.current = c;
    setRunning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (grab.current) grab.current.pointA = point(e);
  }
  function onPointerUp() {
    if (grab.current) Matter.Composite.remove(lab.engine.world, grab.current);
    grab.current = null;
  }

  const balance = experiment === "balance" && "addWeight" in lab ? lab : null;
  const angle = readings.angle ?? 0;
  const tilt = Math.abs(angle) < 2 ? "balanced" : angle > 0 ? "right" : "left";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("lab.experiments")}>
        {(["gravity", "collision", "balance"] as const).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={experiment === id} onClick={() => {
              setExperiment(id);
              rebuild({ experiment: id }, false);
            }} className={`cira-tile rounded-xl px-4 py-2 font-bold ${experiment === id ? "is-selected" : ""}`}>
            {t(`lab.exp.${id}`)}
          </button>
        ))}
      </div>
      <p className="text-muted">{t(`lab.goal.${experiment}`)}</p>

      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={t(`lab.exp.${experiment}`)}
        className="aspect-video w-full touch-none rounded-card border border-border"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />

      {experiment === "gravity" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("lab.planet")}>
            {(Object.keys(PLANETS) as Planet[]).map((p) => (
              <button key={p} type="button" aria-pressed={planet === p} onClick={() => {
                setPlanet(p);
                rebuild({ planet: p }, false);
              }} className={`cira-tile rounded-xl px-3 py-2 text-sm font-bold ${planet === p ? "is-selected" : ""}`}>
                {t(`lab.planet.${p}`)}
              </button>
            ))}
            <label className="cira-tile flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold">
              <input type="checkbox" checked={air} onChange={(e) => {
                setAir(e.target.checked);
                rebuild({ air: e.target.checked }, false);
              }} /> {t("lab.air")}
            </label>
          </div>
          <Button onClick={() => rebuild({}, true)}><Icon name="arrowDown" size={18} className="me-2 inline-block align-middle" />{t("lab.drop")}</Button>
          <ul className="grid gap-1 text-sm" aria-live="polite" aria-label={t("lab.readings")}>
            {(["stone", "ball", "feather"] as const).map((k) => (
              <li key={k}>
                {t(`lab.body.${k}`)}: <span className="font-mono" dir="ltr">{readings[k] != null ? t("unit.seconds", { value: formatNumber(readings[k] as number, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }) : "…"}</span>
              </li>
            ))}
          </ul>
          {readings.stone != null && readings.ball != null ? <p className="cira-card rounded-xl p-3">{t(air ? "lab.explain.air" : "lab.explain.vacuum")}</p> : null}
        </div>
      ) : null}

      {experiment === "collision" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("lab.rightCart")}>
            {(Object.keys(CART_MASSES) as CartMass[]).map((m) => (
              <button key={m} type="button" aria-pressed={cart === m} onClick={() => {
                setCart(m);
                rebuild({ cart: m }, false);
              }} className={`cira-tile rounded-xl px-3 py-2 text-sm font-bold ${cart === m ? "is-selected" : ""}`}>
                {t(`lab.mass.${m}`)}
              </button>
            ))}
          </div>
          <Button onClick={() => rebuild({}, true)}><Icon name="arrowRight" size={18} className="me-2 inline-block align-middle" />{t("lab.push")}</Button>
          <p className="text-sm" aria-live="polite">
            {t("lab.speeds", { left: readings.left ?? 0, right: readings.right ?? 0 })}
          </p>
          <p className="cira-card rounded-xl p-3">{t(`lab.explain.cart.${cart}`)}</p>
        </div>
      ) : null}

      {experiment === "balance" && balance ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("lab.weight")}>
            {[1, 2, 3].map((m) => (
              <button key={m} type="button" aria-pressed={weight === m} onClick={() => setWeight(m)} className={`cira-tile rounded-xl px-3 py-2 text-sm font-bold ${weight === m ? "is-selected" : ""}`}>
                {t("lab.kg", { count: m })}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-9 gap-1" role="group" aria-label={t("lab.seat")} dir="ltr">
            {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((s) => (
              <button
                key={s}
                type="button"
                disabled={s === 0}
                onClick={() => {
                  balance.addWeight(s, weight);
                  setRunning(true);
                }}
                aria-label={t(s < 0 ? "lab.seatLeft" : "lab.seatRight", { n: Math.abs(s) })}
                className="cira-tile rounded-lg py-2 text-sm font-bold disabled:opacity-30"
              >
                {s === 0 ? "▲" : Math.abs(s)}
              </button>
            ))}
          </div>
          <p className="text-lg font-bold" aria-live="polite">
            {t(`lab.tilt.${tilt}`)} <span className="font-mono text-sm text-muted" dir="ltr">({angle}°)</span>
          </p>
          <p className="cira-card rounded-xl p-3">{t("lab.explain.balance")}</p>
          <Button variant="ghost" onClick={() => rebuild({}, true)}>
            ↺ {t("lab.reset")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
