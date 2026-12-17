/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Opens one pull request with a teacher's contributions (server only, needs GITHUB_TOKEN), the
 * same way a single lesson is published (src/lib/github/publish-lesson.ts): new branch, blobs,
 * tree, commit with a DCO sign-off in the teacher's pen name, pull request.
 */
import { Octokit } from "@octokit/rest";
import { project } from "@config/project";
import type { ContributionPullRequest } from "@/lib/contrib/pull-request";
import type { ContributionAuthor } from "@/engine/contrib/schema";
import { oneLine, type PublishResultLike } from "@/lib/contrib/publish-types";
import { assertServer } from "@/lib/security/server-only";

assertServer("lib/contrib/publish");

/** DCO sign-off for contributions: the pen name and the anonymous teacher id, at a reserved domain. */
export function contributionSignOff(author: ContributionAuthor): string {
  return `Signed-off-by: ${oneLine(author.penName)} <${author.teacherId ?? "teacher-collective"}@${project.slug}.invalid>`;
}

export async function publishContributions(pr: ContributionPullRequest, author: ContributionAuthor, env: NodeJS.ProcessEnv = process.env): Promise<PublishResultLike> {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is not configured");
  const octokit = new Octokit({ auth: env.GITHUB_TOKEN });
  const owner = env.GITHUB_REPO_OWNER ?? project.repoOwner;
  const repo = env.GITHUB_REPO_NAME ?? project.repoName;
  const { data: repoData } = await octokit.repos.get({ owner, repo });
  const base = repoData.default_branch;
  const { data: baseRef } = await octokit.git.getRef({ owner, repo, ref: `heads/${base}` });
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const branch = `contributions/${stamp}-${Math.random().toString(36).slice(2, 8)}`;
  await octokit.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: baseRef.object.sha });
  const tree = await Promise.all(
    Object.entries(pr.files).map(async ([path, content]) => {
      const { data: blob } = await octokit.git.createBlob({ owner, repo, content, encoding: "base64" });
      return { path, mode: "100644" as const, type: "blob" as const, sha: blob.sha };
    }),
  );
  const { data: newTree } = await octokit.git.createTree({ owner, repo, base_tree: baseRef.object.sha, tree });
  const { data: commit } = await octokit.git.createCommit({
    owner,
    repo,
    message: `${pr.title}\n\nLicence: CC-BY-SA-4.0\n\n${contributionSignOff(author)}`,
    tree: newTree.sha,
    parents: [baseRef.object.sha],
  });
  await octokit.git.updateRef({ owner, repo, ref: `heads/${branch}`, sha: commit.sha });
  const { data: pull } = await octokit.pulls.create({ owner, repo, title: pr.title, head: branch, base, body: pr.body });
  return { prUrl: pull.html_url, prNumber: pull.number, branch };
}
