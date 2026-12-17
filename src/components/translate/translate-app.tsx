/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

/**
 * The workbench's two places: the start screen (projects on this device, a new translation, a
 * project file) and one open project. Which one is shown is kept in the address's #fragment, so a
 * reload returns to the same project and nothing about it is sent anywhere.
 */
import { useCallback, useSyncExternalStore } from "react";
import { StartScreen } from "@/components/translate/start-screen";
import { Workbench } from "@/components/translate/workbench";
import type { Book } from "@/content/schema/book.schema";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readHash = () => window.location.hash;
const serverHash = () => "";

/** "#p=<project id>" opens a project; anything else is the start screen. */
function projectIdOf(hash: string): string | null {
  const id = new URLSearchParams(hash.replace(/^#/, "")).get("p");
  return id && /^t-[a-z2-7]{12}$/.test(id) ? id : null;
}

export function TranslateApp({ books }: { books: Book[] }) {
  const hash = useSyncExternalStore(subscribe, readHash, serverHash);
  const id = projectIdOf(hash);
  const open = useCallback((projectId: string | null) => {
    window.location.hash = projectId ? `p=${projectId}` : "";
  }, []);
  return id ? <Workbench key={id} id={id} books={books} onClose={() => open(null)} /> : <StartScreen books={books} onOpen={open} />;
}
