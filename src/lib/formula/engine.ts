/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Loads KaTeX on the first formula a person actually sees, and keeps it. Nothing of KaTeX is in
 * the first page load: the library is a separate chunk (dynamic import) and its stylesheet and
 * fonts are this school's own files under /fonts/katex/ (woff2 only, see docs/DECISIONS.md), which
 * the service worker keeps, so formulas also work offline. No other address is ever asked.
 *
 * The state is a small external store, read with useSyncExternalStore by the Formula component.
 */
import type { KatexApi } from "@/lib/formula/render";

export const FORMULA_STYLESHEET = "/fonts/katex/katex.css";

let engine: KatexApi | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function subscribeEngine(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The loaded KaTeX, or null while it is loading (or if it could not be loaded). */
export function engineSnapshot(): KatexApi | null {
  return engine;
}

function loadStylesheet(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const existing = document.querySelector<HTMLLinkElement>("link[data-formula-css]");
  if (existing) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FORMULA_STYLESHEET;
    link.setAttribute("data-formula-css", "");
    // A missing stylesheet (offline, never visited) must not stop the formula: it still shows, unstyled.
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

/** Starts loading once; calling it again while loading, or after success, does nothing. */
export function ensureEngine(): void {
  if (engine || loading) return;
  loading = Promise.all([import("katex"), loadStylesheet()])
    .then(([module]) => {
      engine = module.default;
    })
    .catch(() => {
      // Offline and never cached: the formula stays as its TeX source. A later formula tries again.
    })
    .finally(() => {
      loading = null;
      listeners.forEach((listener) => listener());
    });
}
