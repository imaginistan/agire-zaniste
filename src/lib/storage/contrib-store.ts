/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The device's contributions (browser only, IndexedDB): the ordered log of what the teacher kept,
 * whether the screens show "my school" or the shipped version, and the key this device signs its
 * contribution packages with. Nothing here talks to a server. Every write tells open screens (this
 * tab and others) to read the overlay again.
 */
import { get, set } from "idb-keyval";
import { emptyLog, keep, readLog, undo, type ContributionLog, type LogEntry } from "@/engine/contrib/log";
import type { Contribution } from "@/engine/contrib/schema";
import { generateAgirKey, type AgirKeyPair } from "@/lib/agir/sign";

const LOG_KEY = "contrib:log";
const VIEW_KEY = "contrib:view";
const KEY_KEY = "contrib:agir-key";
export const CONTRIB_EVENT = "contrib-changed";
const CHANNEL = "contrib";

export type OverlayView = "mine" | "shipped";

function announce() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CONTRIB_EVENT));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage("changed");
    channel.close();
  }
}

/** Calls `listener` whenever the log or the view changes, here or in another tab. Returns the unsubscribe. */
export function onContributionsChanged(listener: () => void): () => void {
  window.addEventListener(CONTRIB_EVENT, listener);
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL) : null;
  channel?.addEventListener("message", listener);
  return () => {
    window.removeEventListener(CONTRIB_EVENT, listener);
    channel?.close();
  };
}

export async function loadLog(): Promise<ContributionLog> {
  return readLog(await get(LOG_KEY)).log;
}

async function write(log: ContributionLog) {
  await set(LOG_KEY, log);
  announce();
  return log;
}

export async function keepContribution(contribution: Contribution, origin: LogEntry["origin"] = "mine"): Promise<ContributionLog> {
  return write(keep(await loadLog(), contribution, new Date().toISOString(), origin));
}

export async function undoContribution(id: string): Promise<ContributionLog> {
  return write(undo(await loadLog(), id, new Date().toISOString()));
}

export async function clearLog(): Promise<void> {
  await write(emptyLog());
}

export async function getView(): Promise<OverlayView> {
  return (await get(VIEW_KEY)) === "shipped" ? "shipped" : "mine";
}

export async function setView(view: OverlayView): Promise<void> {
  await set(VIEW_KEY, view);
  announce();
}

/** The Ed25519 key this device signs its contribution packages with; made on first use, never sent. */
export async function deviceAgirKey(): Promise<AgirKeyPair> {
  const stored = await get<AgirKeyPair>(KEY_KEY);
  if (stored?.privateKey && stored.publicKey) return stored;
  const fresh = await generateAgirKey();
  await set(KEY_KEY, fresh);
  return fresh;
}
