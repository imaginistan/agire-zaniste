/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Opens a pull request that adds a lesson (JSON + audio files) to the content
 * repository. Server-side only: needs GITHUB_TOKEN (fine-grained PAT with
 * "Contents: write" and "Pull requests: write" on the target repo).
 *
 * Flow: default branch → new branch → blobs → tree → commit → ref → PR.
 */
import { Octokit } from "@octokit/rest";
import { project } from "@config/project";
import type { Lesson } from "@/content/schema/lesson.schema";
import { assertPathComponent, oneLine, packageLesson, signOffLine, pullRequestBody } from "@/lib/github/package-lesson";
import { assertServer } from "@/lib/security/server-only";

assertServer("lib/github/publish-lesson");

export interface PublishResult {
  prUrl: string;
  prNumber: number;
  branch: string;
}

export function isPublishConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env.GITHUB_TOKEN && !!project.repoOwner;
}

export async function publishLesson(draft: Lesson, env: NodeJS.ProcessEnv = process.env): Promise<PublishResult> {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is not configured");
  const octokit = new Octokit({ auth: env.GITHUB_TOKEN });
  const owner = env.GITHUB_REPO_OWNER ?? project.repoOwner;
  const repo = env.GITHUB_REPO_NAME ?? project.repoName;

  const { lesson, files } = packageLesson(draft);
  const audioCount = Object.keys(files).filter((f) => f.startsWith("content/audio/")).length;

  const { data: repoData } = await octokit.repos.get({ owner, repo });
  const base = repoData.default_branch;
  const { data: baseRef } = await octokit.git.getRef({ owner, repo, ref: `heads/${base}` });
  const baseSha = baseRef.object.sha;

  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const branch = `content/${assertPathComponent(lesson.language, "language")}/${assertPathComponent(lesson.id, "name")}-${stamp}`;
  const title = oneLine(lesson.title);
  const contributor = oneLine(lesson.contributor.name);
  await octokit.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: baseSha });

  const tree = await Promise.all(
    Object.entries(files).map(async ([filePath, content]) => {
      const { data: blob } = await octokit.git.createBlob({ owner, repo, content, encoding: "base64" });
      return { path: filePath, mode: "100644" as const, type: "blob" as const, sha: blob.sha };
    }),
  );
  const { data: newTree } = await octokit.git.createTree({ owner, repo, base_tree: baseSha, tree });
  const { data: commit } = await octokit.git.createCommit({
    owner,
    repo,
    message: `content(${lesson.language}): add "${title}" (level ${lesson.level})\n\nContributor: ${contributor}\nLicence: ${lesson.license}\n\n${signOffLine(lesson)}`,
    tree: newTree.sha,
    parents: [baseSha],
  });
  await octokit.git.updateRef({ owner, repo, ref: `heads/${branch}`, sha: commit.sha });

  const { data: pr } = await octokit.pulls.create({
    owner,
    repo,
    title: `content(${lesson.language}): add "${title}" (level ${lesson.level}) by ${contributor}`,
    head: branch,
    base,
    body: pullRequestBody(lesson, audioCount),
  });
  return { prUrl: pr.html_url, prNumber: pr.number, branch };
}
