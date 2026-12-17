/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Security headers for every route (applied in next.config.ts). Pure, so the policy is tested.
 *
 * Content-Security-Policy, directive by directive:
 *  - script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval': pages are statically generated and
 *    Next.js inlines its bootstrap and RSC payload as inline scripts. Nonces would need every
 *    page rendered per request (no static lessons, no offline copies), so 'unsafe-inline' stays
 *    (docs/DECISIONS.md #58). No remote script host is allowed. 'wasm-unsafe-eval' lets the
 *    in-browser model (WebLLM) compile WebAssembly; it does not allow eval() of JavaScript.
 *  - connect-src: this school, any https address and the teacher's own AI on this computer or
 *    the local network by name (localhost, 127.0.0.1, *.local; CSP cannot name IPv6 literals). Needed because the
 *    teacher's endpoint, WebLLM's model downloads and other schools' issuer keys (/verify) can be
 *    anywhere; the transparent wall in the service worker still refuses all of them on a child's
 *    device. Extra sources (for example an endpoint on a LAN IP) come from CSP_CONNECT_EXTRA.
 *  - img-src / media-src: this school, data: and blob: (recordings, drafts, saved videos) and the
 *    Agir TV media hosts (config/project.ts mediaHosts).
 *  - frame-ancestors 'none': no other site can frame the app (teacher-mode toggle, studio).
 * HSTS is sent in production only (it is ignored over http and would pin localhost).
 */

export interface HeaderOptions {
  production: boolean;
  /** config/project.ts mediaHosts: "archive.org", ".archive.org" (a leading dot = subdomains). */
  mediaHosts: readonly string[];
  /** Extra connect-src sources, space or comma separated (CSP_CONNECT_EXTRA). */
  connectExtra?: string;
}

const HOST_PATTERN = /^\.?[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

/** Media host entries as CSP sources: ".archive.org" → "https://*.archive.org". */
export function mediaSources(hosts: readonly string[]): string[] {
  return hosts
    .map((h) => h.trim().toLowerCase())
    .filter((h) => HOST_PATTERN.test(h))
    .map((h) => (h.startsWith(".") ? `https://*${h}` : `https://${h}`));
}

const SOURCE_PATTERN = /^(https?|wss?):\/\/[a-z0-9.*-]+(:(\d+|\*))?$/i;

export function connectExtraSources(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => SOURCE_PATTERN.test(s));
}

export function contentSecurityPolicy(options: HeaderOptions): string {
  const media = mediaSources(options.mediaHosts);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", ...(options.production ? [] : ["'unsafe-eval'"])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...media],
    "media-src": ["'self'", "data:", "blob:", ...media],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      "blob:",
      "data:",
      "https:",
      "http://localhost:*",
      "http://127.0.0.1:*",
      "http://*.local:*",
      ...(options.production ? [] : ["ws:"]),
      ...connectExtraSources(options.connectExtra),
    ],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** Policy for files under /content/: a sandboxed document with no script, ever. */
export const CONTENT_FILE_POLICY = "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'";

export function securityHeaders(options: HeaderOptions): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "no-referrer" },
    // The recorder uses the microphone; nothing uses the camera, location or payment.
    { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ...(options.production ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}
