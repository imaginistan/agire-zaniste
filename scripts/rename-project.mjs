/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Replaces the literal placeholders in static files once the project name is final.
 *
 * Usage:
 *   node scripts/rename-project.mjs "Real Name" real-slug [--founder "Founder Name"] [--owner github-owner]
 *
 * It rewrites `[PROJECT_NAME]`, `project-name-placeholder`, and optionally
 * `[FOUNDER_NAME]` / `[REPO_OWNER]` in every text file of the repository
 * (except node_modules, .next and .git) and lists the files it touched.
 * Requires a clean `git status` so the change can be reviewed and reverted.
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const [newName, newSlug] = positional;
if (!newName || !newSlug) {
  console.error('Usage: node scripts/rename-project.mjs "Real Name" real-slug [--founder "Name"] [--owner github-owner]');
  process.exit(2);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(newSlug)) {
  console.error("slug must be lowercase letters, digits and dashes");
  process.exit(2);
}

try {
  const status = execSync("git status --porcelain", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString();
  if (status.trim() !== "") {
    console.error("rename-project: working tree is not clean; commit or stash first so the rename can be reviewed.");
    process.exit(1);
  }
} catch {
  console.warn("rename-project: not a git repository, continuing without the clean-tree check.");
}

const replacements = [
  ["[PROJECT_NAME]", newName],
  ["project-name-placeholder", newSlug],
];
const founder = flag("founder");
if (founder) replacements.push(["[FOUNDER_NAME]", founder]);
const owner = flag("owner");
if (owner) {
  replacements.push(["[REPO_OWNER]", owner]);
  // After the owner was first set to the planned organisation name, change it everywhere at once.
  replacements.push(["github.com/agire-zaniste/", `github.com/${owner}/`]);
  replacements.push(['NEXT_PUBLIC_REPO_OWNER ?? "agire-zaniste"', `NEXT_PUBLIC_REPO_OWNER ?? "${owner}"`]);
}

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "out", "coverage"]);
const TEXT_EXT = new Set([
  ".ts", ".tsx", ".mjs", ".js", ".json", ".md", ".cff", ".yml", ".yaml", ".css", ".html", ".txt", ".svg", "",
]);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (TEXT_EXT.has(extname(entry)) && entry !== "rename-project.mjs" && entry !== "package-lock.json") out.push(full);
  }
  return out;
}

let touched = 0;
for (const file of walk(ROOT)) {
  const before = readFileSync(file, "utf8");
  let after = before;
  for (const [from, to] of replacements) after = after.split(from).join(to);
  if (after !== before) {
    writeFileSync(file, after);
    touched++;
    console.log(`updated ${file.slice(ROOT.length + 1)}`);
  }
}
console.log(`rename-project: ${touched} file(s) updated. Review with \`git diff\`, then commit.`);
