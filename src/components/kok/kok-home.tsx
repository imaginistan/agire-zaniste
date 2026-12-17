/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { project } from "@config/project";
import { getLanguage } from "@/content/registry";
import { KokEntrance } from "@/components/kok/kok-entrance";
import { KokMark } from "@/components/kok/kok-mark";
import { ShellMenu } from "@/components/ui/shell-menu";
import { PathHomeEntry } from "@/components/path/path-home-entry";
import {
  KOK_GATES,
  STUDY_SEASON,
  STUDY_VERB,
  isGrowingLocale,
  searchItems,
  type KokGate,
  type SearchItem,
} from "@/engine/kok/gates";
import { entranceDecision, type EntranceLocale } from "@/engine/kok/entrance";
import { INK } from "@/engine/kok/ink";
import { keepLocale, keptLocale } from "@/lib/storage/locale-choice";
import { hexToRgb, seasonOf } from "@/engine/kok/tokens";
import { useLearnLanguage } from "@/hooks/use-learn-language";
import type { UiLocale } from "@/i18n/config";
import { useT } from "@/i18n/provider";

/** The mark of the school, drawn in the current ink with the ember inside. */
const RESULTS_SHOWN = 12;

function Ink({ svg }: { svg: string }) {
  return <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function stored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse storage; the tree then simply grows from a fresh seed each time.
  }
}

/** The seed the tree grows from: made once on this device, never sent anywhere. */
function deviceSeed(): string {
  const known = stored("kok-seed");
  if (known) return known;
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  store("kok-seed", fresh);
  return fresh;
}

/** The list-or-tree choice lives on the device; this lets the page follow it without a second render pass. */
const listListeners = new Set<() => void>();
function subscribeList(listener: () => void): () => void {
  listListeners.add(listener);
  return () => listListeners.delete(listener);
}
function setListView(on: boolean): void {
  store("kok-list", on ? "1" : "0");
  listListeners.forEach((listener) => listener());
}

/** The bare address's decision (entrance, straight to the kept language, or nothing), as a stable string. */
const doorListeners = new Set<() => void>();
function subscribeDoor(listener: () => void): () => void {
  doorListeners.add(listener);
  return () => doorListeners.delete(listener);
}
function doorKey(locale: UiLocale): string {
  const decision = entranceDecision(window.location.pathname, keptLocale(), locale);
  return decision.kind === "go" ? `go:${decision.href}` : decision.kind;
}

function isDark(): boolean {
  const forced = document.documentElement.getAttribute("data-scheme");
  if (forced === "dark" || forced === "light") return forced === "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function token(element: Element, name: string): string {
  return getComputedStyle(element).getPropertyValue(name).trim() || "#888888";
}

/**
 * The entrance (docs/design/KOK.md): a tree that grows from this device's seed, five gates on its
 * crown, and under the ground a band with the question and the way back to where you left off.
 * The canvas is only a picture; every gate is a real link, and the list view needs no canvas.
 */
export function KokHome({ locale, items }: { locale: UiLocale; items: SearchItem[] }) {
  const t = useT();
  const router = useRouter();
  // Read so the page follows the address: "/" is the door, "/<locale>" the tree.
  usePathname();
  const door = useSyncExternalStore(
    subscribeDoor,
    () => doorKey(locale),
    () => "none",
  );
  const { language } = useLearnLanguage();
  const learning = language ? getLanguage(language) : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const list = useSyncExternalStore(
    subscribeList,
    () => stored("kok-list") === "1",
    () => false,
  );
  const [question, setQuestion] = useState("");
  const searching = question.trim().length > 0;
  const found = useMemo(() => searchItems(items, question, Number.POSITIVE_INFINITY), [items, question]);
  // A long answer shows its first part and says so; nothing is cut off silently.
  const results = found.slice(0, RESULTS_SHOWN);
  const input = useRef<HTMLInputElement>(null);
  const treeShown = !list && !searching;

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage || !treeShown) return;
    let alive = true;
    let hide: (() => void) | undefined;
    let rebuild: (() => void) | undefined;
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    // The entrance shows the school's tree fully grown for everyone. A person's own tree, sized by the
    // work they have done, belongs to their learning record, not to the door.
    const works = 40;
    void import("@/engine/kok/tree").then(({ KOK }) => {
      if (!alive) return;
      const gates = () => Array.from(stage.querySelectorAll<HTMLElement>(".gate"));
      KOK.init({
        stage,
        canvases: Array.from(stage.querySelectorAll("canvas")),
        params: () => ({
          seed: deviceSeed(),
          works,
          mode: "standart",
          season: STUDY_SEASON[seasonOf(new Date())],
          dark: isDark(),
        }),
        measure: () => ({
          T: topRef.current?.offsetHeight ?? 66,
          B: stage.clientHeight,
          sizes: gates().map((gate) => ({ w: gate.offsetWidth, h: gate.offsetHeight })),
        }),
        placeGates: (rects: { l: number; t: number }[]) =>
          gates().forEach((gate, index) => {
            gate.style.left = `${Math.round(rects[index].l)}px`;
            gate.style.top = `${Math.round(rects[index].t)}px`;
          }),
        band: () => hexToRgb(token(root, "--soil")),
        topInk: () => hexToRgb("#f6f3ec"),
        verbColours: () => {
          const colours: Record<string, string> = { fruit: token(root, "--v-fruit") };
          for (const gate of KOK_GATES) colours[STUDY_VERB[gate]] = token(root, `--v-${gate}`);
          return colours;
        },
      });
      // Coming back to the entrance (Back, the mark, a gate's trail) mounts new canvases and gates.
      // init() forgets the engine's cached tree (the one change made to tree.js, DECISIONS #68), so
      // show() always sizes the new canvases, places the gates and grows the tree on them.
      KOK.show();
      hide = () => KOK.hide();
      rebuild = () => KOK.build(true);
      scheme.addEventListener("change", rebuild);
    });
    return () => {
      alive = false;
      if (rebuild) scheme.removeEventListener("change", rebuild);
      hide?.();
    };
  }, [treeShown]);

  // A returning visitor at the bare address goes straight to the language kept on this device.
  useEffect(() => {
    if (door.startsWith("go:")) router.replace(door.slice(3));
  }, [door, router]);

  const choose = (code: EntranceLocale) => {
    keepLocale(code);
    doorListeners.forEach((listener) => listener());
  };

  const gateHref = (gate: KokGate) => `/${locale}/gate/${gate}`;

  const toggleList = () => setListView(!list);

  return (
    <div
      ref={rootRef}
      className={`kok kok-home${list ? " listview" : ""}${searching ? " searching" : ""}${door.startsWith("go:") ? " at-door" : ""}`}
      data-season={seasonOf(new Date())}
    >
      {door === "entrance" ? <KokEntrance highlighted={locale} onChosen={choose} /> : null}
      <div className="hm-top" ref={topRef}>
        <Link className="brand on-sky" href={`/${locale}`} aria-label={`${project.name}, ${t("kok.entrance")}`}>
          <KokMark />
          <span aria-hidden="true">{project.name}</span>
        </Link>
        <span className="hm-right">
          <ShellMenu locale={locale} />
        </span>
      </div>

      <section className="stage" ref={stageRef} aria-label={t("kok.entrance")}>
        <canvas aria-hidden="true" />
        <canvas aria-hidden="true" />
        <canvas aria-hidden="true" />
        <nav className="gates" id="kok-gates" tabIndex={-1} aria-label={t("kok.gates")}>
          {KOK_GATES.map((gate) => (
            <Link key={gate} className="gate" href={gateHref(gate)} data-v={STUDY_VERB[gate]}>
              <span>{t(`kok.gate.${gate}`)}</span>
            </Link>
          ))}
        </nav>
      </section>

      <section className="hm-list" aria-labelledby="kok-list-h">
        <div className="hl-in">
          <h2 id="kok-list-h" className="vh">
            {t("kok.gates")}
          </h2>
          <ul className="gate-list">
            {KOK_GATES.map((gate) => (
              <li key={gate}>
                <Link href={gateHref(gate)} data-v={STUDY_VERB[gate]}>
                  <Ink svg={INK.twig(STUDY_VERB[gate])} />
                  <span className="gl-t">
                    <b>{t(`kok.gate.${gate}`)}</b>
                    <span>{t(`kok.lead.${gate}`)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band" aria-label={t("kok.ask")}>
        <div className="band-in">
          <form role="search" className="ask" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
            <h1 className="vh">{t("kok.ask")}</h1>
            <label className="vh" htmlFor="kok-q">
              {t("kok.ask")} {t("kok.askHint")}
            </label>
            <div className="ask-row">
              <div className={`ask-box${searching ? " has-q" : ""}`}>
                <Ink svg={INK.icon("search", '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/>')} />
                <input
                  ref={input}
                  id="kok-q"
                  type="search"
                  placeholder={t("kok.ask")}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  enterKeyHint="search"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="x q-clear"
                  onClick={() => {
                    setQuestion("");
                    input.current?.focus();
                  }}
                  aria-label={t("kok.clear")}
                >
                  <svg className="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path
                      d="M6 6 L18 18 M18 6 L6 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="none"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </form>
          <p className="res-status" role="status" aria-live="polite">
            {searching
              ? found.length > RESULTS_SHOWN
                ? t("kok.resultsFirst", { shown: RESULTS_SHOWN, count: found.length })
                : found.length > 0
                  ? t("kok.results", { count: found.length })
                  : t("kok.noResults")
              : ""}
          </p>
          <div className="band-rest">
            <div className="resume">
              {learning ? (
                <>
                  <div className="rs-t">
                    <p className="eyebrow">{t("kok.resume.eyebrow")}</p>
                    <p className="rs-h" lang={learning.bcp47} dir={learning.dir}>
                      {learning.name}
                    </p>
                    <PathHomeEntry locale={locale} />
                  </div>
                  <Link
                    className="btn btn-primary"
                    href={`/${locale}/learn/${learning.code}`}
                    data-continue={learning.code}
                  >
                    {t("kok.resume.cta")}
                  </Link>
                </>
              ) : (
                <>
                  <div className="rs-t">
                    <p className="eyebrow">{t("kok.first.eyebrow")}</p>
                    <p className="rs-h">{t("kok.first.title")}</p>
                    <p className="rs-s">{t("kok.first.sub")}</p>
                    <PathHomeEntry locale={locale} />
                  </div>
                  <Link className="btn btn-primary" href={gateHref("learn")}>
                    {t("kok.first.cta")}
                  </Link>
                </>
              )}
            </div>
            <div className="band-foot">
              <button type="button" className="linkbtn" onClick={toggleList} aria-pressed={list}>
                {list ? t("kok.view.tree") : t("kok.view.list")}
              </button>
              <span>{t("kok.promise")}</span>
            </div>
          </div>
          {isGrowingLocale(locale) ? (
            <p className="rs-s" data-growing="">
              {t("kok.growing")}
            </p>
          ) : null}
        </div>
      </section>

      {searching && results.length > 0 ? (
        <div className="hm-results">
          <ul className="gate-list hl-in">
            {results.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>
                  <Ink svg={INK.glyph(STUDY_VERB[item.gate ?? "learn"], { fill: true, cls: "row-g" })} />
                  <span className="gl-t">
                    <b lang={item.lang} dir={item.dir}>
                      {item.title}
                    </b>
                    <span>{item.where}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
