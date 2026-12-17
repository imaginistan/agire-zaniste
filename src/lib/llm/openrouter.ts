/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * "Connect your own account" with OpenRouter (docs/DECISIONS.md #66), the pure part.
 *
 * OpenRouter documents an OAuth PKCE sign-in for browser apps (https://openrouter.ai/docs/guides/overview/auth/oauth):
 * no client registration, no secret and no server of ours. The person is sent to openrouter.ai,
 * signs in to their own account and chooses to allow a key; they come back to this page with a
 * one-time code, and the browser trades the code for a key that belongs to them. The school pays
 * nothing and sees nothing: the text goes from the browser to that service.
 *
 * Nothing here talks to the network. The one request (the trade of code for key) is sent through
 * the own-endpoint path in local-ai.ts (`endpointRequest`), so the transparent wall and the Charter
 * list see it like any other call to a teacher's own AI.
 */
import { AppError } from "@/lib/errors";

export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const AUTH_PAGE = "https://openrouter.ai/auth";
const EXCHANGE_PATH = "/auth/keys";

/** The key under which the sign-in in progress waits in sessionStorage while the person is away. */
export const PENDING_KEY = "openrouter-pkce";

const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** Standard base64url without padding (RFC 4648 §5), the form PKCE asks for. */
export function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A random code verifier: 32 random bytes as 43 characters (RFC 7636 §4.1 asks for 43 to 128). */
export function createVerifier(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  return base64Url(random(new Uint8Array(32)));
}

/** A random value that comes back unchanged on the return page, to know the return is ours. */
export function createState(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  return base64Url(random(new Uint8Array(16)));
}

/** code_challenge = BASE64URL(SHA-256(verifier)), method S256 (RFC 7636 §4.2). */
export async function challengeOf(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export interface AuthUrlInput {
  /** This page's own address without query or fragment: where OpenRouter sends the person back. */
  callbackUrl: string;
  challenge: string;
  state: string;
  /** Optional name the key gets in the person's own OpenRouter list. */
  keyLabel?: string;
}

export function buildAuthUrl({ callbackUrl, challenge, state, keyLabel }: AuthUrlInput): string {
  const url = new URL(AUTH_PAGE);
  url.searchParams.set("callback_url", callbackUrl);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", state);
  if (keyLabel) url.searchParams.set("key_label", keyLabel);
  return url.toString();
}

/** The page's address without query and fragment, the only form that is sent as callback_url. */
export function callbackUrlFor(href: string): string {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  return url.toString();
}

export type Callback = { kind: "none" } | { kind: "code"; code: string } | { kind: "error"; reason: "denied" | "state" | "missing" };

/**
 * Reads what the return page was opened with. "none" means this is an ordinary visit. A wrong or
 * missing state, an error parameter, or a missing code is an error, never a key: the code is
 * accepted only when the state is the one this device made.
 */
export function parseCallback(search: string, expectedState: string | null): Callback {
  const params = new URLSearchParams(search);
  const hasReturn = params.has("code") || params.has("error") || params.has("state");
  if (!hasReturn) return { kind: "none" };
  if (params.has("error")) return { kind: "error", reason: "denied" };
  if (!expectedState || params.get("state") !== expectedState) return { kind: "error", reason: "state" };
  const code = params.get("code");
  if (!code || code.length > 2048) return { kind: "error", reason: "missing" };
  return { kind: "code", code };
}

/** The search string without the sign-in parameters, so a reload does not try the code again. */
export function withoutReturnParams(search: string): string {
  const params = new URLSearchParams(search);
  for (const name of ["code", "state", "error", "error_description"]) params.delete(name);
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}

export interface Pending {
  verifier: string;
  state: string;
}

/** The minimal part of sessionStorage that is used, so tests need no browser. */
export interface SessionLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function savePending(storage: SessionLike, pending: Pending): void {
  storage.setItem(PENDING_KEY, JSON.stringify(pending));
}

/** The sign-in in progress, or null when there is none or it is damaged. */
export function readPending(storage: SessionLike): Pending | null {
  try {
    const raw = storage.getItem(PENDING_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Pending>;
    if (typeof value.verifier === "string" && typeof value.state === "string" && BASE64URL.test(value.verifier) && BASE64URL.test(value.state)) return { verifier: value.verifier, state: value.state };
  } catch {
    // A damaged value is the same as none.
  }
  return null;
}

export function clearPending(storage: SessionLike): void {
  storage.removeItem(PENDING_KEY);
}

/** Sends one request to the key exchange; the caller supplies the transport (local-ai.ts `endpointRequest`). */
export type ExchangeSend = (path: string, init: RequestInit) => Promise<Response>;

/**
 * Trades the one-time code for the person's own key. 400 and 403 mean the code or verifier was not
 * accepted (or the code expired after ten minutes); anything else that is not 2xx is reported with
 * its status; a failed connection is "network". The reply is not trusted: it must hold a short string `key`.
 */
export async function exchangeCode(code: string, verifier: string, send: ExchangeSend): Promise<string> {
  let response: Response;
  try {
    response = await send(EXCHANGE_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" }),
    });
  } catch {
    throw new AppError("network", "the key exchange could not reach the service");
  }
  if (!response.ok)
    throw new AppError("connectExchange", `the key exchange was refused (${response.status})`, {
      status: response.status,
    });
  let key: unknown;
  try {
    key = ((await response.json()) as { key?: unknown }).key;
  } catch {
    key = undefined;
  }
  if (typeof key !== "string" || key.length < 8 || key.length > 512 || /\s/.test(key)) throw new AppError("connectExchange", "the key exchange returned no usable key", { status: response.status });
  return key;
}
