/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/provider";

/** Registers /sw.js and offers a reload when a new version is waiting. */
export function ServiceWorkerRegistrar() {
  const t = useT();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const userAcceptedUpdate = useRef(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let cancelled = false;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        const track = (worker: ServiceWorker | null) => {
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller && !cancelled) setWaiting(worker);
          });
        };
        if (registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting);
        track(registration.installing);
        registration.addEventListener("updatefound", () => track(registration.installing));
      })
      .catch(() => undefined);
    // Hand the worker the scripts this first visit loads, so the page also opens offline. Files
    // that were still on their way when the worker took control are named as they arrive; the
    // worker skips what it already keeps.
    let pending: string[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      timer = undefined;
      const urls = pending;
      pending = [];
      if (urls.length === 0) return;
      navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: "KEEP_STATIC", urls })).catch(() => undefined);
    };
    const observer =
      typeof PerformanceObserver === "undefined"
        ? null
        : new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              try {
                const path = new URL(entry.name).pathname;
                if (path.startsWith("/_next/static/") || path.startsWith("/fonts/katex/")) pending.push(entry.name);
              } catch {
                // Not a URL we keep.
              }
            }
            if (pending.length > 0 && timer === undefined) timer = setTimeout(flush, 400);
          });
    try {
      observer?.observe({ type: "resource", buffered: true });
    } catch {
      // Without resource timing the worker still keeps what passes through it.
    }
    // Reload only when the user accepted an update; a first-time install also fires
    // controllerchange (clients.claim) and must not interrupt a lesson in progress.
    const onControllerChange = () => {
      if (!userAcceptedUpdate.current) return;
      userAcceptedUpdate.current = false;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      cancelled = true;
      observer?.disconnect();
      if (timer !== undefined) clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div className="no-print fixed bottom-20 start-4 z-40 md:bottom-4 flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-lg">
      <span>{t("pwa.updateAvailable")}</span>
      <button type="button" className="rounded-xl bg-primary px-3 py-1.5 text-primary-foreground" onClick={() => {
          userAcceptedUpdate.current = true;
          waiting.postMessage({ type: "SKIP_WAITING" });
        }}>
        {t("pwa.reload")}
      </button>
    </div>
  );
}
