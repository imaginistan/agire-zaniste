/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Minimal in-memory rate limiter for the API routes (per client address, per route, sliding
 * 10-minute window). Enough for a small community server; a shared store would be needed for
 * multi-instance deployments.
 *
 * The client address is never taken blindly from X-Forwarded-For, which any client can set.
 * In order of preference (see clientAddress):
 *   1. CLIENT_IP_HEADER: a header that this deployment's own proxy or platform overwrites
 *      (for example "cf-connecting-ip", "fly-client-ip", or "x-real-ip" set by your nginx);
 *   2. on Vercel (VERCEL=1), the platform's x-vercel-forwarded-for / x-real-ip;
 *   3. TRUSTED_PROXY_HOPS=n: the address n entries from the right of X-Forwarded-For, the one
 *      the outermost of your n proxies saw;
 *   4. otherwise one global bucket per route with a larger allowance, so a forged header buys
 *      nothing.
 */
const WINDOW_MS = 10 * 60 * 1000;
/** A global bucket serves everybody at once, so it allows this many times the per-client limit. */
export const GLOBAL_FACTOR = 10;
const hits = new Map<string, number[]>();

type AddressEnv = Record<string, string | undefined>;

const ADDRESS = /^[0-9A-Fa-f:.]{2,45}$/;

function cleanAddress(value: string | null | undefined): string | null {
  const first = value?.split(",")[0]?.trim();
  return first && ADDRESS.test(first) ? first : null;
}

/** The client's address as far as this deployment can trust it, or null when it cannot. */
export function clientAddress(headers: Headers, env: AddressEnv = process.env): string | null {
  const header = env.CLIENT_IP_HEADER?.trim().toLowerCase();
  if (header) return cleanAddress(headers.get(header));
  if (env.VERCEL === "1") return cleanAddress(headers.get("x-vercel-forwarded-for")) ?? cleanAddress(headers.get("x-real-ip"));
  const hops = Number(env.TRUSTED_PROXY_HOPS ?? "0");
  if (Number.isInteger(hops) && hops > 0) {
    const chain = (headers.get("x-forwarded-for") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (chain.length < hops) return null;
    return cleanAddress(chain[chain.length - hops]);
  }
  return null;
}

/** The bucket key and allowance for this request. */
export function rateLimitKey(headers: Headers, bucket: string, max: number, env: AddressEnv = process.env): { key: string; max: number } {
  const address = clientAddress(headers, env);
  return address ? { key: `${bucket}:${address}`, max } : { key: `${bucket}:*global*`, max: max * GLOBAL_FACTOR };
}

function recent(key: string, now: number): number[] {
  return (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
}

function tooMany(): Response {
  return Response.json({ error: "too many requests, try again later" }, { status: 429, headers: { "retry-after": "600" } });
}

function prune(now: number) {
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
}

/** Counts this request; returns a 429 response when the bucket is full. */
export function rateLimit(request: Request, bucket: string, max: number, env: AddressEnv = process.env): Response | null {
  const { key, max: allowed } = rateLimitKey(request.headers, bucket, max, env);
  const now = Date.now();
  const list = recent(key, now);
  if (list.length >= allowed) return tooMany();
  list.push(now);
  hits.set(key, list);
  prune(now);
  return null;
}

/** Like rateLimit, but only failures count: check with `blocked`, then `fail` after a wrong guess. */
export function failureLimiter(
  request: Request,
  bucket: string,
  max: number,
  env: AddressEnv = process.env,
): { blocked: () => Response | null; fail: () => void } {
  const { key, max: allowed } = rateLimitKey(request.headers, bucket, max, env);
  return {
    blocked: () => (recent(key, Date.now()).length >= allowed ? tooMany() : null),
    fail: () => {
      const now = Date.now();
      hits.set(key, [...recent(key, now), now]);
      prune(now);
    },
  };
}
