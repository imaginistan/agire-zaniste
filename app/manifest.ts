/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { MetadataRoute } from "next";
import { project } from "@config/project";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { bcp47Of } from "@/i18n/format";
import { translatorFor } from "@/i18n/messages";
import { projectTagline } from "@/i18n/project-text";

/** Web app manifest, generated from config/project.ts so the name is set in one place. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: project.name,
    short_name: project.name.length > 12 ? project.slug : project.name,
    description: projectTagline(translatorFor(DEFAULT_LOCALE)),
    id: "/",
    start_url: `/${DEFAULT_LOCALE}`,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f1f4f5",
    theme_color: "#f1f4f5",
    lang: bcp47Of(DEFAULT_LOCALE),
    categories: ["education", "kids"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
