/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The science lab's experiments, built on Matter.js (MIT, a small 2D physics engine). Each builder
 * returns a ready world plus readings in plain numbers, so the same code runs on screen and in
 * the unit tests (headless, step by step). Units: the stage is 800×450; 60 steps are one second.
 */
import Matter from "matter-js";

const { Bodies, Body, Composite, Constraint, Engine, Events } = Matter;

export const WIDTH = 800;
export const HEIGHT = 450;
export const GROUND_Y = 420;
export const STEP_MS = 1000 / 60;

export const PLANETS = { earth: 1, moon: 0.165, mars: 0.38 } as const;
export type Planet = keyof typeof PLANETS;
export const EXPERIMENTS = ["gravity", "collision", "balance"] as const;
export type ExperimentId = (typeof EXPERIMENTS)[number];

export interface LabBody {
  body: Matter.Body;
  /** Emoji drawn on the body (woven art where available). */
  art: string;
  /** Message key of the body's name. */
  label: string;
  color: string;
}

export interface Lab {
  engine: Matter.Engine;
  bodies: LabBody[];
  /** Simulated seconds since the start. */
  time: () => number;
  step: () => void;
}

function base(planet: Planet = "earth"): { engine: Matter.Engine; ground: Matter.Body; lab: Omit<Lab, "bodies"> } {
  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = PLANETS[planet];
  const ground = Bodies.rectangle(WIDTH / 2, GROUND_Y + 30, WIDTH * 2, 60, { isStatic: true, label: "ground", friction: 0.8 });
  Composite.add(engine.world, ground);
  let steps = 0;
  return {
    engine,
    ground,
    lab: {
      engine,
      time: () => steps * (STEP_MS / 1000),
      step: () => {
        Engine.update(engine, STEP_MS);
        steps++;
      },
    },
  };
}

// ── Gravity: does a heavy stone fall faster than a light ball? Not without air. ──
export interface GravityLab extends Lab {
  /** Seconds until each body first touched the ground (null while falling). */
  landed: Record<string, number | null>;
}

export function gravityLab(options: { planet?: Planet; air?: boolean } = {}): GravityLab {
  const { engine, ground, lab } = base(options.planet);
  const air = options.air ?? false;
  const drop = 80;
  const stone = Bodies.circle(220, drop, 26, { density: 0.02, frictionAir: air ? 0.001 : 0, restitution: 0.1, label: "stone" });
  const ball = Bodies.circle(400, drop, 26, { density: 0.0008, frictionAir: air ? 0.012 : 0, restitution: 0.5, label: "ball" });
  // Bottoms start level, so only falling decides who lands first.
  const feather = Bodies.rectangle(580, drop + 21, 70, 10, { density: 0.0002, frictionAir: air ? 0.09 : 0, restitution: 0, label: "feather" });
  Composite.add(engine.world, [stone, ball, feather]);
  const landed: Record<string, number | null> = { stone: null, ball: null, feather: null };
  Events.on(engine, "collisionStart", (event) => {
    for (const pair of event.pairs) {
      const other = pair.bodyA === ground ? pair.bodyB : pair.bodyB === ground ? pair.bodyA : null;
      if (other && other.label in landed && landed[other.label] === null) landed[other.label] = lab.time();
    }
  });
  return {
    ...lab,
    landed,
    bodies: [
      { body: stone, art: "🪨", label: "lab.body.stone", color: "#8d8279" },
      { body: ball, art: "⚽", label: "lab.body.ball", color: "#d4513f" },
      { body: feather, art: "🪶", label: "lab.body.feather", color: "#f3e6cc" },
    ],
  };
}

// ── Collision: a cart hits another; what happens depends on their masses. ──
export const CART_MASSES = { light: 0.5, same: 1, heavy: 3 } as const;
export type CartMass = keyof typeof CART_MASSES;

export interface CollisionLab extends Lab {
  speeds: () => { left: number; right: number };
}

export function collisionLab(options: { right?: CartMass; speed?: number } = {}): CollisionLab {
  const { engine, lab } = base("earth");
  const make = (x: number, label: string) =>
    Bodies.rectangle(x, GROUND_Y - 30, 90, 60, { label, friction: 0, frictionAir: 0, frictionStatic: 0, restitution: 1, inertia: Infinity, chamfer: { radius: 8 } });
  const left = make(150, "cart-left");
  const right = make(470, "cart-right");
  Body.setMass(left, 4);
  Body.setMass(right, 4 * CART_MASSES[options.right ?? "same"]);
  Composite.add(engine.world, [left, right]);
  // Walls keep the carts on the stage.
  Composite.add(engine.world, [
    Bodies.rectangle(-30, HEIGHT / 2, 60, HEIGHT * 2, { isStatic: true, restitution: 1, label: "wall" }),
    Bodies.rectangle(WIDTH + 30, HEIGHT / 2, 60, HEIGHT * 2, { isStatic: true, restitution: 1, label: "wall" }),
  ]);
  Body.setVelocity(left, { x: options.speed ?? 6, y: 0 });
  return {
    ...lab,
    speeds: () => ({ left: Math.round(left.velocity.x * 10) / 10, right: Math.round(right.velocity.x * 10) / 10 }),
    bodies: [
      { body: left, art: "🚗", label: "lab.body.cartLeft", color: "#4a74b0" },
      { body: right, art: "🚗", label: "lab.body.cartRight", color: "#e0622a" },
    ],
  };
}

// ── Balance: a seesaw on a pivot; weights at different distances. ──
export const SEAT_SPACING = 50;
export const PIVOT = { x: WIDTH / 2, y: 300 };
export const PIVOT_OFFSET = 60;

export interface BalanceLab extends Lab {
  /** Adds a weight of `mass` (1–3) at seat -4…4 (negative is left of the pivot). */
  addWeight: (seat: number, mass: number) => void;
  /** Plank angle in degrees; positive means the right side went down. */
  angle: () => number;
  /** Turning effect: Σ mass × seat (right minus left); 0 means balanced. */
  torque: () => number;
}

export function balanceLab(): BalanceLab {
  const { engine, lab } = base("earth");
  const plank = Bodies.rectangle(PIVOT.x, PIVOT.y + PIVOT_OFFSET, 9 * SEAT_SPACING + 20, 14, { label: "plank", density: 0.0005, friction: 0.9, frictionAir: 0.02, collisionFilter: { group: -1 } });
  // Like a real balance beam, the pivot sits a little above the plank's centre of mass: equal
  // turning effects then bring the plank back to level instead of leaving it wherever it tipped.
  const pivot = Constraint.create({ pointA: { ...PIVOT }, bodyB: plank, pointB: { x: 0, y: -PIVOT_OFFSET }, length: 0, stiffness: 1 });
  // The stand is drawn on screen only: the plank hangs from the pivot and touches nothing else.
  Composite.add(engine.world, [plank, pivot]);
  const bodies: LabBody[] = [{ body: plank, art: "", label: "lab.body.plank", color: "#9a6b43" }];
  const placed: { seat: number; mass: number }[] = [];
  const addWeight = (seat: number, mass: number) => {
    const s = Math.max(-4, Math.min(4, Math.round(seat)));
    const m = Math.max(1, Math.min(3, Math.round(mass)));
    const size = 22 + m * 6;
    // The weight hangs on a hook at its place, like on a real balance: it moves with the plank and
    // cannot slide, so its turning effect is exactly mass × distance.
    const dx = s * SEAT_SPACING;
    const a = plank.angle;
    const lift = 7 + size / 2;
    const x = plank.position.x + dx * Math.cos(a) + lift * Math.sin(a);
    const y = plank.position.y + dx * Math.sin(a) - lift * Math.cos(a);
    const weight = Bodies.rectangle(x, y, size, size, { label: `weight-${m}`, angle: a, friction: 1, restitution: 0, collisionFilter: { group: -1 } });
    Body.setMass(weight, m);
    const hook = Constraint.create({ bodyA: plank, pointA: { x: dx, y: -lift }, bodyB: weight, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1 });
    const keepUpright = Constraint.create({ bodyA: plank, pointA: { x: dx + size / 2, y: -lift }, bodyB: weight, pointB: { x: size / 2, y: 0 }, length: 0, stiffness: 1 });
    Composite.add(engine.world, [weight, hook, keepUpright]);
    placed.push({ seat: s, mass: m });
    bodies.push({ body: weight, art: "", label: `lab.body.weight${m}`, color: m === 1 ? "#d99a14" : m === 2 ? "#e0622a" : "#a8281f" });
  };
  return {
    ...lab,
    bodies,
    addWeight,
    angle: () => Math.round(((plank.angle * 180) / Math.PI) * 10) / 10,
    torque: () => placed.reduce((sum, w) => sum + w.mass * w.seat, 0),
  };
}

export function runFor(lab: Lab, seconds: number): void {
  const steps = Math.round(seconds / (STEP_MS / 1000));
  for (let i = 0; i < steps; i++) lab.step();
}
