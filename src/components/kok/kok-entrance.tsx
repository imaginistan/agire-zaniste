/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { project } from "@config/project";
import { KokMark } from "@/components/kok/kok-mark";
import { entranceLanguages, nextRoot, type EntranceLocale } from "@/engine/kok/entrance";
import { STUDY_SEASON } from "@/engine/kok/gates";
import { INK } from "@/engine/kok/ink";
import { hexToRgb, seasonOf, studyPalette } from "@/engine/kok/tokens";
import { LOCALE_META, type UiLocale } from "@/i18n/config";
import { translatorFor } from "@/i18n/messages";
import { useT } from "@/i18n/provider";

const SPROUT = '<path d="M12 21v-8.5"/><path class="g" d="M12 13.5C11.2 10 8.3 8.4 4.5 8.8c.3 3.6 3.2 5.4 7.5 4.7z"/><path class="g" d="M12 12.5c.6-3.9 3.6-6 7.5-5.6-.2 3.9-3.3 6.1-7.5 5.6z"/>';
const LIST = '<path d="M8 6.5h12M8 12h12M8 17.5h12"/><path d="M4 6.5h.5M4 12h.5M4 17.5h.5"/>';
const LANGS = entranceLanguages();

function Ink({ svg }: { svg: string }) {
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function storedValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function seed(): string {
  // The tree's own seed, made once on this device (kok-home.tsx); the roots grow from the same one.
  return storedValue("kok-seed") ?? "kok";
}

function isDark(): boolean {
  const forced = document.documentElement.getAttribute("data-scheme");
  if (forced === "dark" || forced === "light") return forced === "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const reduceQuery = "(prefers-reduced-motion: reduce)";
function subscribeReduce(listener: () => void): () => void {
  const query = window.matchMedia(reduceQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

interface Scene {
  paint(): void;
  start(): void;
  stop(): void;
  finish(): void;
  highlight(index: number, amount: number): void;
  along(index: number, u: number): number[];
}

/**
 * The language entrance under the ground (docs/design/KOK.md, the study's ENT): a seed with the
 * mark and the name, roots running to the seven interface languages written in their own names and
 * scripts. The canvas is only a picture; every language is a real link in a nav, usable before the
 * roots have grown, and the list view needs no canvas at all. Choosing climbs up the chosen root
 * into the tree of that language; with reduced motion it simply fades.
 */
export function KokEntrance({ highlighted, onChosen }: { highlighted: UiLocale; onChosen: (code: EntranceLocale) => void }) {
  const t = useT();
  const [mounted, setMounted] = useState(false);
  const [asList, setAsList] = useState(() => typeof window !== "undefined" && storedValue("kok-list") === "1");
  const [chosen, setChosen] = useState<EntranceLocale | null>(null);
  const [climbing, setClimbing] = useState(false);
  const reduce = useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(reduceQuery).matches,
    () => false,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLParagraphElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const busyRef = useRef<{ raf: number; timer: number; code: EntranceLocale } | null>(null);
  const onChosenRef = useRef(onChosen);

  useEffect(() => {
    onChosenRef.current = onChosen;
  }, [onChosen]);

  // A portal needs the document: the entrance appears right after the first client render.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // While the entrance is open, everything behind it is inert and the page does not scroll.
  useEffect(() => {
    if (!mounted) return;
    const root = rootRef.current;
    const others = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== root && !el.contains(root));
    others.forEach((el) => (el.inert = true));
    document.documentElement.classList.add("ent-open");
    // The browser's language is highlighted and holds the focus: Enter takes it, the arrows walk the roots.
    root?.querySelector<HTMLAnchorElement>(`.ln-b[data-locale="${highlighted}"]`)?.focus({ preventScroll: true });
    return () => {
      others.forEach((el) => (el.inert = false));
      document.documentElement.classList.remove("ent-open");
    };
  }, [mounted, highlighted]);

  // The roots: placed by the engine, drawn on two canvases, grown once; again after a resize.
  useEffect(() => {
    const root = rootRef.current;
    if (!mounted || !root || asList) return;
    let alive = true;
    let timer = 0;
    let frame = 0;
    let removeResize: (() => void) | undefined;
    void import("@/engine/kok/tree").then(({ KOK }) => {
      if (!alive) return;
      const draw = () => {
        if (!alive || busyRef.current) return;
        const W = root.clientWidth;
        const H = root.clientHeight;
        if (!W || !H) return;
        const portrait = H > W * 1.05;
        const items = Array.from(root.querySelectorAll<HTMLElement>(".ln"));
        const sizes = items.map((li) => {
          const b = li.querySelector<HTMLElement>(".ln-b")!;
          return { w: b.offsetWidth, h: b.offsetHeight };
        });
        const lay = KOK.layoutRoots({ W, H, top: 60, bottom: H - (portrait ? (W < 380 ? 104 : 96) : 92), sizes, rng: KOK.makeRng(`${seed()}|ent`) });
        lay.rects.forEach((q: { l: number; t: number }, i: number) => {
          items[i].style.left = `${Math.round(q.l)}px`;
          items[i].style.top = `${Math.round(q.t)}px`;
        });
        const mark = markRef.current;
        if (mark) {
          mark.style.top = `${Math.round(lay.sy - 34 - mark.offsetHeight)}px`;
          mark.style.left = `${Math.round(lay.sx - W / 2)}px`;
        }
        const [bg, art] = Array.from(root.querySelectorAll("canvas"));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const ext = Math.round(H * 0.8);
        bg.width = W;
        bg.height = H + ext;
        bg.style.width = `${W}px`;
        bg.style.height = `${H + ext}px`;
        bg.style.top = `${-ext}px`;
        art.width = Math.round(W * dpr);
        art.height = Math.round(H * dpr);
        art.style.width = `${W}px`;
        art.style.height = `${H}px`;
        sceneRef.current?.stop();
        const season = seasonOf(new Date());
        const dark = isDark();
        const palette = studyPalette(season, dark);
        const scene: Scene = KOK.rootScene({
          bg,
          art,
          W,
          H,
          ext,
          dpr,
          pal: { ...palette, season: STUDY_SEASON[season], ink: dark ? palette.bone : palette.inkDark },
          soil: hexToRgb(getComputedStyle(root).getPropertyValue("--soil").trim() || "#3a2d22"),
          seed: seed(),
          layout: lay,
          items: LANGS.map((l) => ({ state: l.state })),
          reduce: window.matchMedia(reduceQuery).matches,
        });
        sceneRef.current = scene;
        scene.paint();
        scene.start();
        root.dataset.drawn = "1";
      };
      // The links are usable at once; the soil and the roots come on the next frame.
      frame = requestAnimationFrame(draw);
      const onResize = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          draw();
          sceneRef.current?.finish();
        }, 150);
      };
      window.addEventListener("resize", onResize);
      removeResize = () => window.removeEventListener("resize", onResize);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      removeResize?.();
      sceneRef.current?.stop();
      sceneRef.current = null;
    };
  }, [mounted, asList]);

  // A tap or a key during the climb lands at once.
  useEffect(() => {
    if (!climbing) return;
    const land = (event: Event) => {
      if (event instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      event.preventDefault();
      arrive();
    };
    document.addEventListener("pointerdown", land, true);
    document.addEventListener("keydown", land, true);
    return () => {
      document.removeEventListener("pointerdown", land, true);
      document.removeEventListener("keydown", land, true);
    };
  }, [climbing]);

  useEffect(
    () => () => {
      const busy = busyRef.current;
      if (busy) {
        cancelAnimationFrame(busy.raf);
        window.clearTimeout(busy.timer);
      }
    },
    [],
  );

  function arrive() {
    const busy = busyRef.current;
    if (!busy) return;
    cancelAnimationFrame(busy.raf);
    window.clearTimeout(busy.timer);
    busyRef.current = null;
    sceneRef.current?.stop();
    onChosenRef.current(busy.code);
  }

  function light(index: number) {
    rootRef.current?.querySelectorAll(".ln").forEach((li, i) => li.classList.toggle("on", i === index));
    if (!busyRef.current) sceneRef.current?.highlight(index, index < 0 ? 0 : 0.35);
  }

  function choose(code: EntranceLocale) {
    const root = rootRef.current;
    const world = worldRef.current;
    if (!root || busyRef.current) return;
    const index = LANGS.findIndex((l) => l.code === code);
    setChosen(code);
    const scene = sceneRef.current;
    if (reduce || asList || !scene || !world) {
      // No climb: a short fade, then the tree.
      busyRef.current = { raf: 0, timer: window.setTimeout(arrive, reduce ? 170 : 310), code };
      root.style.transition = `opacity ${reduce ? 160 : 300}ms linear`;
      root.style.opacity = "0";
      return;
    }
    setClimbing(true);
    const A = 420;
    const B = 820;
    const C = 600;
    const t0 = performance.now();
    const start = scene.along(index, 0);
    // The light at the top of the screen, where the tree's trunk will stand.
    const target: [number, number] = [root.clientWidth / 2, root.clientHeight * 0.14];
    scene.finish();
    light(index);
    let highlighted = false;
    const step = (now: number) => {
      const t = now - t0;
      if (!highlighted) {
        scene.highlight(index, Math.min(1, t / A));
        if (t >= A) highlighted = true;
      }
      const u = t > A ? ease(clamp01((t - A) / B)) : 0;
      const p = scene.along(index, u);
      const q = [start[0] + (target[0] - start[0]) * u, start[1] + (target[1] - start[1]) * u];
      const v = clamp01((t - (A + B * 0.5)) / (B * 0.5 + C));
      let y = 0;
      if (v > 0) {
        root.classList.add("rising");
        y = Math.max(0, -8 + (target[1] - 2) * Math.min(1, Math.pow(v, 1.4) / 0.86));
        root.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
        root.style.opacity = String(1 - clamp01((v - 0.74) / 0.26));
      }
      if (t > A) world.style.transform = `translate3d(${(q[0] - p[0]).toFixed(1)}px,${(q[1] - p[1] - y).toFixed(1)}px,0)`;
      if (t >= A + B + C) {
        arrive();
        return;
      }
      if (busyRef.current) busyRef.current.raf = requestAnimationFrame(step);
    };
    busyRef.current = { raf: requestAnimationFrame(step), timer: 0, code };
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const links = Array.from(rootRef.current?.querySelectorAll<HTMLAnchorElement>(".ln-b") ?? []);
    const next = nextRoot(links.indexOf(document.activeElement as HTMLAnchorElement), event.key, links.length);
    if (next === null) return;
    event.preventDefault();
    links[next].focus();
  }

  if (!mounted) return null;

  return createPortal(
    <div
      ref={rootRef}
      className={`kok ent first${asList ? " as-list" : ""}${chosen ? " choosing" : ""}`}
      data-entrance=""
      data-climb={chosen ? (climbing ? "climb" : "fade") : undefined}
      data-season={seasonOf(new Date())}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ent-h"
    >
      <div className="ent-world" ref={worldRef}>
        <canvas className="ent-bg" aria-hidden="true" />
        <canvas className="ent-art" aria-hidden="true" />
        <p className="ent-mark" ref={markRef} lang={LOCALE_META["ku-kurmanji"].htmlLang}>
          <KokMark />
          <span>{project.name}</span>
        </p>
        <nav className="ent-group" aria-labelledby="ent-h" onKeyDown={onKeyDown} onFocus={(e) => light(LANGS.findIndex((l) => l.code === (e.target as HTMLElement).dataset.locale))}>
          <h1 id="ent-h" className="vh">
            {t("kok.ent.choose")}
          </h1>
          <ul className="ent-langs">
            {LANGS.map((l, i) => {
              const own = translatorFor(l.code);
              const meta = LOCALE_META[l.code];
              const grow = l.state === "grow";
              return (
                <li key={l.code} className={`ln ln-${l.state}${l.code === highlighted ? " on" : ""}${l.code === chosen ? " chosen" : ""}`} onPointerEnter={(e) => e.pointerType === "mouse" && light(i)}>
                  <a
                    className="ln-b"
                    href={`/${l.code}`}
                    data-locale={l.code}
                    lang={meta.htmlLang}
                    dir={meta.dir}
                    aria-describedby={grow ? `ln-n-${l.code}` : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      choose(l.code);
                    }}
                  >
                    <span className="ln-n">{meta.name}</span>
                    {grow ? (
                      <span className="ln-sp" aria-hidden="true">
                        <Ink svg={INK.icon("sprout", SPROUT)} />
                      </span>
                    ) : null}
                    <span className="ln-st">
                      <span className="vh">, </span>
                      {own(grow ? "kok.lang.growing" : "kok.lang.complete")}
                    </span>
                  </a>
                  {grow ? (
                    <p className="ln-note" id={`ln-n-${l.code}`} lang={meta.htmlLang} dir={meta.dir}>
                      <span className="ln-ni" aria-hidden="true">
                        <Ink svg={INK.icon("sprout", SPROUT)} />
                      </span>
                      <span className="ln-l">{own("kok.growing")}</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      <div className="ent-hz" aria-hidden="true" />
      <button
        type="button"
        className="ent-listbtn"
        aria-pressed={asList}
        onClick={() => {
          try {
            window.localStorage.setItem("kok-list", asList ? "0" : "1");
          } catch {
            // The view simply is not remembered.
          }
          setAsList(!asList);
        }}
      >
        <Ink svg={INK.icon("list", LIST)} />
        <span>{asList ? t("kok.view.tree") : t("kok.view.list")}</span>
      </button>
    </div>,
    document.body,
  );
}
