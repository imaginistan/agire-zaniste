/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { NextConfig } from "next";
import { UI_LOCALES } from "./src/i18n/config";
import { project } from "./config/project";
import { CONTENT_FILE_POLICY, securityHeaders } from "./src/lib/security/headers";

const production = process.env.NODE_ENV === "production";
if (production && !process.env.NEXT_PUBLIC_ISSUER_URL) {
  console.warn("⚠ NEXT_PUBLIC_ISSUER_URL is not set: diplomas will name http://localhost:3000 as their issuer.");
}

const nextConfig: NextConfig = {
  // Classic rendering model: lesson pages are fully static (generateStaticParams),
  // API routes are dynamic. Cache Components would add build-time constraints the
  // project does not need yet (see docs/DECISIONS.md).
  cacheComponents: false,
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Files read at runtime by route handlers must be traced for standalone/serverless deploys.
  outputFileTracingIncludes: {
    "/content/*": ["./content/**/*"],
    "/api/*": ["./content/**/*", "./src/lib/llm/prompts/**/*"],
  },
  async redirects() {
    return [
      // "/" is answered in proxy.ts: it follows the browser language (src/i18n/negotiate.ts).
      // The community unit is called Çira in every locale (docs/design/CIRA.md); old links still work.
      { source: `/:locale(${UI_LOCALES.join("|")})/hearth`, destination: "/:locale/cira", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({ production, mediaHosts: project.mediaHosts, connectExtra: process.env.CSP_CONNECT_EXTRA }),
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/content/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
          // Content files are data, never pages: opened directly (an SVG, a Markdown file), they get a
          // sandbox with no script. This entry comes last so it replaces the app-wide policy here.
          { key: "Content-Security-Policy", value: CONTENT_FILE_POLICY },
        ],
      },
    ];
  },
};

export default nextConfig;
