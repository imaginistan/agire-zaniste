/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Single source of truth for project identity.
 *
 * Every place that shows the project name or the founders reads it from here;
 * nothing else in the code base hard-codes it. A deployment can override the
 * values with NEXT_PUBLIC_* environment variables (inlined at build time), for
 * example to show its own issuer name — the founder attribution must stay
 * (LICENSE-ADDITIONAL-TERMS.md).
 */

const repoOwner = process.env.NEXT_PUBLIC_REPO_OWNER ?? "imaginistan";
const repoName = process.env.NEXT_PUBLIC_REPO_NAME ?? "agire-zaniste";
const projectName = process.env.NEXT_PUBLIC_PROJECT_NAME ?? "Agirê Zanistê";

export const project = {
  /** Human-readable project name shown in the UI, manifest and diplomas. */
  name: projectName,
  /** URL-safe short name used for package name, cache names and file names. */
  slug: process.env.NEXT_PUBLIC_PROJECT_SLUG ?? "agire-zaniste",
  /**
   * Optional one-line description that replaces the translated tagline (message "project.tagline")
   * in every language. Leave unset to show the tagline in the interface language.
   */
  taglineOverride: process.env.NEXT_PUBLIC_PROJECT_TAGLINE || undefined,
  /** Founder attribution (preserved under AGPLv3 §7(b), see LICENSE-ADDITIONAL-TERMS.md). */
  founderName: process.env.NEXT_PUBLIC_FOUNDER_NAME ?? "Esat Kaya & Ahmet Argiş",
  founderUrl: process.env.NEXT_PUBLIC_FOUNDER_URL ?? "",
  /**
   * The collective the school is made in, shown as a quiet "by …" signature under the founders'
   * line in the footer. It stands beside the founder attribution and never replaces it. A fork that
   * is not part of the collective sets NEXT_PUBLIC_COLLECTIVE_URL="" and the signature is not drawn.
   */
  collectiveName: process.env.NEXT_PUBLIC_COLLECTIVE_NAME ?? "Imaginistan",
  collectiveUrl: process.env.NEXT_PUBLIC_COLLECTIVE_URL ?? "https://imaginistan.org",
  /** GitHub repository that receives teacher pull requests. */
  repoOwner,
  repoName,
  repoUrl: `https://github.com/${repoOwner}/${repoName}`,
  /** Base URL of this deployment; used for diploma verification links and the issuer id. */
  issuerUrl: (process.env.NEXT_PUBLIC_ISSUER_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Name of the organisation that issues diplomas on this deployment. */
  issuerName: process.env.NEXT_PUBLIC_ISSUER_NAME ?? process.env.NEXT_PUBLIC_PROJECT_NAME ?? "Agirê Zanistê",
  /**
   * Shared author name for teachers who choose not to appear by name or pseudonym
   * in permanent records (Zenodo, git history). Protects teachers at risk.
   */
  teacherCollective: process.env.NEXT_PUBLIC_TEACHER_COLLECTIVE ?? `${projectName} teacher collective`,
  /**
   * Set only when a deployment chooses its own collective name: it is then shown as is. Otherwise
   * the interface shows the name in the interface language (message "project.teacherCollective");
   * `teacherCollective` above stays the one stable name written into permanent records.
   */
  teacherCollectiveOverride: process.env.NEXT_PUBLIC_TEACHER_COLLECTIVE || undefined,
  /** Zenodo community that groups every lesson DOI (https://zenodo.org/communities/<id>). */
  zenodoCommunity: process.env.NEXT_PUBLIC_ZENODO_COMMUNITY ?? "agire-zaniste",
  codeLicense: "AGPL-3.0-or-later",
  contentLicense: "CC-BY-SA-4.0",
  /**
   * Hosts Agirê TV may stream from, besides this deployment's own /content/tv files. Media files
   * are played directly (no embeds, no third-party scripts, no referrer). A leading dot allows
   * subdomains. Add PeerTube instances with NEXT_PUBLIC_MEDIA_HOSTS="peertube.example.org,…".
   */
  mediaHosts: [".archive.org", "archive.org", ...(process.env.NEXT_PUBLIC_MEDIA_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean)],
  /** Bump when the service worker cache layout changes. */
  cacheVersion: "v1",
} as const;

export type ProjectConfig = typeof project;
