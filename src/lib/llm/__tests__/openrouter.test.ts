/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import {
  OPENROUTER_BASE,
  PENDING_KEY,
  base64Url,
  buildAuthUrl,
  callbackUrlFor,
  challengeOf,
  clearPending,
  createState,
  createVerifier,
  exchangeCode,
  parseCallback,
  readPending,
  savePending,
  withoutReturnParams,
  type SessionLike,
} from "@/lib/llm/openrouter";

// RFC 7636, Appendix B: the octets, the verifier made from them, and the challenge.
const OCTETS = [116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121];
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

function memory(): SessionLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe("PKCE helpers (RFC 7636)", () => {
  it("encodes the RFC's octets as its verifier, without padding", () => {
    expect(base64Url(new Uint8Array(OCTETS))).toBe(VERIFIER);
    expect(base64Url(new Uint8Array([251, 255, 254]))).toBe("-__-");
    expect(base64Url(new Uint8Array([1]))).toBe("AQ");
  });
  it("derives the RFC's challenge from its verifier (S256)", async () => {
    expect(await challengeOf(VERIFIER)).toBe(CHALLENGE);
  });
  it("makes a 43-character verifier and a state from the random source it is given", () => {
    expect(createVerifier(() => new Uint8Array(OCTETS))).toBe(VERIFIER);
    expect(createVerifier()).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(createVerifier()).not.toBe(createVerifier());
    expect(createState()).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});

describe("authorisation URL", () => {
  it("sends the callback, the S256 challenge, the state and the label, and no secret", () => {
    const url = new URL(buildAuthUrl({ callbackUrl: "https://school.example/en/settings", challenge: CHALLENGE, state: "st4te", keyLabel: "Agirê Zanistê" }));
    expect(url.origin + url.pathname).toBe("https://openrouter.ai/auth");
    expect(url.searchParams.get("callback_url")).toBe("https://school.example/en/settings");
    expect(url.searchParams.get("code_challenge")).toBe(CHALLENGE);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("state")).toBe("st4te");
    expect(url.searchParams.get("key_label")).toBe("Agirê Zanistê");
    expect([...url.searchParams.keys()].sort()).toEqual(["callback_url", "code_challenge", "code_challenge_method", "key_label", "state"]);
    expect(url.toString()).not.toContain(VERIFIER);
  });
  it("leaves the label out when there is none", () => {
    const url = new URL(buildAuthUrl({ callbackUrl: "http://localhost:3000/en/settings", challenge: CHALLENGE, state: "s" }));
    expect(url.searchParams.has("key_label")).toBe(false);
  });
  it("uses the page's own address without query or fragment as the callback", () => {
    expect(callbackUrlFor("https://school.example/tr/settings?code=old&x=1#top")).toBe("https://school.example/tr/settings");
  });
});

describe("the return from OpenRouter", () => {
  it("is nothing for an ordinary visit", () => {
    expect(parseCallback("", null)).toEqual({ kind: "none" });
    expect(parseCallback("?tab=a", "s")).toEqual({ kind: "none" });
  });
  it("accepts a code only with the state this device made", () => {
    expect(parseCallback("?code=abc123&state=s1", "s1")).toEqual({ kind: "code", code: "abc123" });
  });
  it("refuses a different, missing or unexpected state", () => {
    expect(parseCallback("?code=abc&state=other", "s1")).toEqual({ kind: "error", reason: "state" });
    expect(parseCallback("?code=abc", "s1")).toEqual({ kind: "error", reason: "state" });
    expect(parseCallback("?code=abc&state=s1", null)).toEqual({ kind: "error", reason: "state" });
  });
  it("refuses a return without a code", () => {
    expect(parseCallback("?state=s1", "s1")).toEqual({ kind: "error", reason: "missing" });
    expect(parseCallback("?code=&state=s1", "s1")).toEqual({ kind: "error", reason: "missing" });
    expect(parseCallback(`?code=${"a".repeat(3000)}&state=s1`, "s1")).toEqual({ kind: "error", reason: "missing" });
  });
  it("reports an error parameter as a refusal, even with a code beside it", () => {
    expect(parseCallback("?error=access_denied&state=s1", "s1")).toEqual({ kind: "error", reason: "denied" });
    expect(parseCallback("?error=x&code=abc&state=s1", "s1")).toEqual({ kind: "error", reason: "denied" });
  });
  it("takes the sign-in parameters out of the address and keeps the rest", () => {
    expect(withoutReturnParams("?code=a&state=b")).toBe("");
    expect(withoutReturnParams("?x=1&code=a&state=b&error=e&error_description=d")).toBe("?x=1");
  });
});

describe("the sign-in in progress (sessionStorage)", () => {
  it("is kept, read back and cleared", () => {
    const s = memory();
    expect(readPending(s)).toBeNull();
    savePending(s, { verifier: VERIFIER, state: "st4te" });
    expect(readPending(s)).toEqual({ verifier: VERIFIER, state: "st4te" });
    clearPending(s);
    expect(readPending(s)).toBeNull();
  });
  it("treats damaged values as none", () => {
    const s = memory();
    s.setItem(PENDING_KEY, "{not json");
    expect(readPending(s)).toBeNull();
    s.setItem(PENDING_KEY, JSON.stringify({ verifier: "has space", state: "ok" }));
    expect(readPending(s)).toBeNull();
    s.setItem(PENDING_KEY, JSON.stringify({ verifier: 5, state: "ok" }));
    expect(readPending(s)).toBeNull();
  });
});

describe("trading the code for a key (stubbed transport)", () => {
  const send = (reply: () => Response | Promise<Response>) => {
    const seen: { path: string; init: RequestInit }[] = [];
    return { seen, send: async (path: string, init: RequestInit) => (seen.push({ path, init }), reply()) };
  };
  it("posts the code, the verifier and S256, and returns the key", async () => {
    const t = send(() => new Response(JSON.stringify({ key: "sk-or-v1-abcdef123456" })));
    expect(await exchangeCode("the-code", VERIFIER, t.send)).toBe("sk-or-v1-abcdef123456");
    expect(t.seen[0].path).toBe("/auth/keys");
    expect(t.seen[0].init.method).toBe("POST");
    expect(JSON.parse(String(t.seen[0].init.body))).toEqual({ code: "the-code", code_verifier: VERIFIER, code_challenge_method: "S256" });
    expect(JSON.stringify(t.seen[0].init.headers)).not.toMatch(/authorization/i);
  });
  it("reports a 400 and a 403 as a refused exchange with the status", async () => {
    for (const status of [400, 403]) {
      const t = send(() => new Response(JSON.stringify({ error: "x" }), { status }));
      const error = await exchangeCode("c", VERIFIER, t.send).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("connectExchange");
      expect((error as AppError).vars).toEqual({ status });
    }
  });
  it("reports a failed connection as a network error", async () => {
    const t = send(() => {
      throw new TypeError("Failed to fetch");
    });
    const error = await exchangeCode("c", VERIFIER, t.send).catch((e: unknown) => e);
    expect((error as AppError).code).toBe("network");
  });
  it("does not trust a reply without a usable key", async () => {
    for (const body of ["{}", JSON.stringify({ key: 7 }), JSON.stringify({ key: "short" }), JSON.stringify({ key: "has a space in it" }), "not json"]) {
      const t = send(() => new Response(body));
      expect(((await exchangeCode("c", VERIFIER, t.send).catch((e: unknown) => e)) as AppError).code).toBe("connectExchange");
    }
  });
  it("goes to OpenRouter's documented address through the own-endpoint path", async () => {
    const { endpointRequest } = await import("@/lib/llm/local-ai");
    let url = "";
    const f = (async (u: string) => ((url = u), new Response(JSON.stringify({ key: "sk-or-v1-abcdef123456" })))) as unknown as typeof fetch;
    expect(await exchangeCode("c", VERIFIER, (path, init) => endpointRequest(OPENROUTER_BASE, path, init, f))).toBe("sk-or-v1-abcdef123456");
    expect(url).toBe("https://openrouter.ai/api/v1/auth/keys");
  });
});
