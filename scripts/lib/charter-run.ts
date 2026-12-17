/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Reads the repository and applies the rules in charter.ts, one block per commitment of
 * GOVERNANCE.md §4. Used by scripts/check-charter.ts (the command) and by the Vitest test that
 * keeps the current code passing.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { project } from "../../config/project";
import { signRequestSchema } from "../../src/credentials/sign-request";
import { contributorSchema, ATTRIBUTIONS } from "../../src/content/schema/lesson.schema";
import { contentSecurityPolicy } from "../../src/lib/security/headers";
import {
  claFileName,
  claText,
  cookieViolations,
  declaredLicence,
  denyDependencies,
  domainHits,
  flagEmoji,
  importedPackages,
  licenceProblems,
  moneyNames,
  networkViolations,
  patternHits,
  schemaLicences,
  type AllowList,
  type SourceFile,
} from "./charter";

export interface CommitmentReport {
  number: number;
  title: string;
  /** What the machine looked at, in plain English. */
  checked: string[];
  /** What it cannot see, in plain English. */
  cannot: string;
  failures: string[];
}

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".claude", "test-results", "playwright-report", "out"]);
const TEXT = /\.(ts|tsx|mts|mjs|js|json|css|md|yml|yaml|txt|svg|html|webmanifest|cff)$/i;

function walk(root: string, dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(entry)) walk(root, full, out);
    } else out.push(relative(root, full).split(sep).join("/"));
  }
  return out;
}

const isTest = (p: string) => /(^|\/)__tests__\//.test(p) || /\.(test|spec)\.tsx?$/.test(p);

export function runCharter(root: string, options: { skipHeaders?: boolean } = {}): CommitmentReport[] {
  const read = (p: string) => readFileSync(join(root, p), "utf8");
  const json = <T,>(p: string) => JSON.parse(read(p)) as T;
  const deny = json<Record<string, string[]>>("scripts/charter-deny.json");
  const allow = json<AllowList>("scripts/charter-allow.json");
  const pkg = json<{ license?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string>; optionalDependencies?: Record<string, string> }>("package.json");
  const lock = json<{ packages: Record<string, { dev?: boolean; optional?: boolean; license?: string }> }>("package-lock.json");

  const everything = walk(root, root);
  const file = (p: string): SourceFile => ({ path: p, text: read(p) });
  const code = (dirs: string[], exts = /\.(ts|tsx|js|mjs)$/) =>
    everything.filter((p) => dirs.some((d) => (d.endsWith("/") ? p.startsWith(d) : p === d)) && exts.test(p) && !isTest(p)).map(file);
  /** What ships to a browser or runs on the server: no tests, no scripts. */
  const shipped = code(["src/", "app/", "config/", "proxy.ts", "next.config.ts", "public/sw.js"]);

  const directNames = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {}), ...Object.keys(pkg.optionalDependencies ?? {})];
  const allNames = [...new Set([...directNames, ...Object.keys(lock.packages).filter(Boolean).map((p) => p.replace(/^.*node_modules\//, ""))])];

  const reports: CommitmentReport[] = [];
  const add = (r: CommitmentReport) => reports.push(r);
  const importsOf = (files: SourceFile[]) => files.flatMap((f) => importedPackages(f.text).map((name) => ({ file: f.path, name })));
  const csp = contentSecurityPolicy({ production: true, mediaHosts: project.mediaHosts, connectExtra: "" });

  // 1. Free for children, forever
  {
    const failures: string[] = [];
    for (const { name, entry } of denyDependencies(allNames, deny.paymentPackages)) failures.push(`dependency "${name}" is a payment or subscription package (matches "${entry}")`);
    for (const { file: f, name } of importsOf(shipped)) {
      const hit = denyDependencies([name], deny.paymentPackages)[0];
      if (hit) failures.push(`${f} imports the payment package "${name}"`);
    }
    for (const f of shipped) {
      for (const d of domainHits(f.text, deny.paymentDomains)) failures.push(`${f.path} names the payment domain ${d}`);
      for (const p of patternHits(f.text, deny.paymentCodePatterns)) failures.push(`${f.path} uses a payment or in-app purchase API (${p})`);
    }
    for (const d of domainHits(csp, deny.paymentDomains)) failures.push(`the Content-Security-Policy allows the payment domain ${d}`);
    const routes = everything.filter((p) => p.startsWith("app/") && /\.(tsx?|mdx)$/.test(p)).flatMap((p) => p.split("/").slice(1, -1));
    for (const n of moneyNames([...new Set(routes)])) failures.push(`route folder "${n}" is about price or subscription`);
    for (const n of moneyNames(Object.keys(json<Record<string, string>>("messages/en.json")))) failures.push(`message key "${n}" is about price or subscription`);
    add({
      number: 1,
      title: "Free for children, forever",
      checked: [
        `no payment, subscription or in-app-purchase package among the ${allNames.length} packages in package.json and the lock file (stripe, paypal, paddle, lemon squeezy, revenuecat, mollie, adyen and more)`,
        "no source file imports one, names a payment domain or calls a browser payment API",
        "the Content-Security-Policy does not allow a payment domain",
        "no app route and no interface message key is about price, pricing, subscription, premium, paywall, checkout, billing, upgrade or purchase",
      ],
      cannot: "whether a future page quietly asks for money in words, links to an outside shop, or a deployment adds its own fee. A person reading the pull request has to catch those.",
      failures,
    });
  }

  // 2. No advertising, no sale of data
  {
    const failures: string[] = [];
    for (const { name, entry } of denyDependencies(allNames, deny.trackerPackages)) failures.push(`dependency "${name}" is an advertising, analytics or tracking package (matches "${entry}")`);
    for (const { file: f, name } of importsOf(shipped)) {
      if (denyDependencies([name], deny.trackerPackages)[0]) failures.push(`${f} imports the tracker package "${name}"`);
    }
    for (const f of shipped) {
      for (const d of domainHits(f.text, deny.trackerDomains)) failures.push(`${f.path} names the advertising or tracking domain ${d}`);
      for (const p of patternHits(f.text, deny.trackerCodePatterns)) failures.push(`${f.path} calls a tracker (${p})`);
    }
    for (const d of domainHits(csp, deny.trackerDomains)) failures.push(`the Content-Security-Policy allows the tracking domain ${d}`);
    const scripts = (csp.match(/script-src ([^;]*)/)?.[1] ?? "").split(" ").filter((s) => s && !s.startsWith("'"));
    if (scripts.length > 0) failures.push(`the Content-Security-Policy lets scripts load from ${scripts.join(", ")}; only this school's own scripts are allowed`);
    const sw = everything.includes("public/sw.js") ? read("public/sw.js") : "";
    for (const d of domainHits(sw, [...deny.trackerDomains, ...deny.paymentDomains])) failures.push(`public/sw.js names ${d}`);
    add({
      number: 2,
      title: "No advertising, no sale of data",
      checked: [
        "no ad, analytics, session-replay or tracking package among the packages in package.json and the lock file (google analytics, tag manager, facebook pixel, segment, mixpanel, amplitude, hotjar, sentry, posthog, plausible, matomo and more)",
        "no source file or the service worker imports one, names an ad or tracker domain, or calls a tracker global (gtag, fbq, dataLayer, posthog, mixpanel)",
        "the Content-Security-Policy (src/lib/security/headers.ts, as built for production) names none of them and allows no outside script host",
      ],
      cannot: "a sale or trade of data that happens outside the code (a server operator reading logs, a deployment adding a tracker through its host), or a tracker whose name and domain are not on the list. The list is a floor, not a proof.",
      failures,
    });
  }

  // 3. Children's data never leaves the device
  {
    const failures: string[] = [];
    failures.push(...networkViolations(shipped.filter((f) => !f.path.startsWith("config/")), allow));
    failures.push(...cookieViolations(shipped, allow));
    const shape = Object.keys(signRequestSchema.shape).sort().join(",");
    if (shape !== "ageGroup,language,subjectId") failures.push(`the sign request now has the fields [${shape}]; it may only carry ageGroup, language and subjectId (a salted hash). Adding a field needs a Charter review.`);
    const extra = signRequestSchema.safeParse({ language: "x", ageGroup: "3-6", subjectId: `urn:sha256:${"0".repeat(64)}`, name: "Ada" });
    if (extra.success) failures.push("the sign request schema accepts an extra field (name); it must be a strict object that refuses anything but the hash");
    add({
      number: 3,
      title: "Children's data never leaves the device",
      checked: [
        `every place in src/, app/ and the service worker that can reach a network (fetch, XMLHttpRequest, sendBeacon, WebSocket, EventSource, new Request, a submitting form, an HTTP library) is listed in scripts/charter-allow.json with its file, the number of call sites, a destination kind and a justification; a new or removed call site fails (${allow.networkCalls.length} files are listed)`,
        "a file that sends a request body and also reads learner storage must say in the allow-list what the body may hold",
        "no document.cookie anywhere; cookie code only in the four access-gate files, and Set-Cookie only in app/api/unlock",
        "the diploma sign request accepts exactly language, age group and a salted name hash, and refuses any extra field (a snapshot test)",
      ],
      cannot: "what is actually in a request body at run time. The scan sees that a call exists and where it is, not what a variable holds; a reviewer reading the allow-list entry and the diff has to confirm that no learner data goes into an allowed call. It also cannot see a host that logs the IP address of a request, or a browser extension.",
      failures,
    });
  }

  // 4. Licences only become more free
  {
    const failures: string[] = [];
    const licenceText = read("LICENSE");
    if (!/GNU AFFERO GENERAL PUBLIC LICENSE/.test(licenceText) || !/Version 3, 19 November 2007/.test(licenceText)) failures.push("LICENSE is not the GNU Affero General Public License, version 3");
    if (pkg.license !== "AGPL-3.0-or-later") failures.push(`package.json license is "${pkg.license}", not AGPL-3.0-or-later`);
    if (project.codeLicense !== "AGPL-3.0-or-later") failures.push(`config/project.ts codeLicense is "${project.codeLicense}"`);
    if (project.contentLicense !== "CC-BY-SA-4.0") failures.push(`config/project.ts contentLicense is "${project.contentLicense}"`);
    const coreSchemas = ["lesson", "book", "lexicon"];
    for (const p of everything.filter((q) => /^src\/content\/schema\/[^/]+\.ts$/.test(q) && !isTest(q))) {
      const found = schemaLicences(read(p));
      const name = p.split("/").pop()!.replace(".schema.ts", "");
      for (const l of found) {
        const allowed = coreSchemas.includes(name) ? ["CC-BY-SA-4.0"] : ["CC-BY-SA-4.0", "CC-BY-4.0", "CC0-1.0"];
        if (!allowed.includes(l)) failures.push(`${p} allows the content licence "${l}"; lessons, books and lexicons must be CC-BY-SA-4.0, other media only CC-BY-SA-4.0, CC-BY-4.0 or CC0-1.0`);
      }
      if (coreSchemas.includes(name) && !found.includes("CC-BY-SA-4.0")) failures.push(`${p} no longer states CC-BY-SA-4.0 as the content licence`);
    }
    const missing: string[] = [];
    const packages: { name: string; licence: string | undefined }[] = [];
    for (const [p, v] of Object.entries(lock.packages)) {
      if (!p || v.dev) continue;
      const manifest = join(root, p, "package.json");
      if (!existsSync(manifest)) {
        if (v.optional) missing.push(p.replace(/^.*node_modules\//, ""));
        else failures.push(`${p}: production package is not installed; run npm ci before the check`);
        continue;
      }
      packages.push({ name: p.replace(/^.*node_modules\//, ""), licence: declaredLicence(JSON.parse(readFileSync(manifest, "utf8"))) });
    }
    failures.push(...licenceProblems(packages, deny.agplCompatibleLicences));
    add({
      number: 4,
      title: "Licences only become more free",
      checked: [
        "LICENSE is AGPL-3.0, package.json and config/project.ts say AGPL-3.0-or-later and CC-BY-SA-4.0",
        "the lesson, book and lexicon schemas accept only CC-BY-SA-4.0; the video and track schemas only free licences",
        `all ${packages.length} production packages (everything npm installs for the running school, read from node_modules) declare a licence on the AGPL-compatible allow-list${missing.length ? `; ${missing.length} optional platform builds are not installed on this machine and were skipped` : ""}`,
      ],
      cannot: "whether a licence text in a package matches what it declares, whether a lesson's own words are really the author's to give, or whether a future licence chosen by the community vote (GOVERNANCE.md §5) is at least as protective. People decide those.",
      failures,
    });
  }

  // 5. The founders are always credited
  {
    const failures: string[] = [];
    if (!options.skipHeaders) {
      const run = spawnSync(process.execPath, [join(root, "scripts/check-headers.mjs")], { cwd: root, encoding: "utf8" });
      if (run.status !== 0) failures.push(`npm run check:headers fails: ${(run.stdout + run.stderr).trim().split("\n").slice(0, 6).join(" | ")}`);
    }
    const config = read("config/project.ts");
    const names = ["Esat Kaya", "Ahmet Argiş"];
    for (const n of names) if (!new RegExp(`founderName: process\\.env\\.NEXT_PUBLIC_FOUNDER_NAME \\?\\? "[^"]*${n}`).test(config)) failures.push(`config/project.ts no longer names ${n} as the default founder`);
    if (!existsSync(join(root, "LICENSE-ADDITIONAL-TERMS.md"))) failures.push("LICENSE-ADDITIONAL-TERMS.md is missing");
    else for (const n of names) if (!read("LICENSE-ADDITIONAL-TERMS.md").includes(n)) failures.push(`LICENSE-ADDITIONAL-TERMS.md does not name ${n}`);
    add({
      number: 5,
      title: "The founders are always credited",
      checked: [
        "every file in src/, app/, config/, scripts/ starts with the attribution header (npm run check:headers is run from here)",
        "config/project.ts still names Esat Kaya and Ahmet Argiş, and LICENSE-ADDITIONAL-TERMS.md exists and names both",
      ],
      cannot: "whether the credit is shown where people can see it, or kept in a fork. That is the licence's job and, in the end, a court's.",
      failures,
    });
  }

  // 6. The core stays above politics
  {
    const failures: string[] = [];
    const scan = everything.filter((p) => /^(src|app|config|content|messages|public)\//.test(p) && TEXT.test(p) && !p.startsWith("public/fonts/") && !p.startsWith("scripts/lib/__tests__/"));
    for (const p of scan) {
      const hits = flagEmoji(read(p));
      if (hits.length) failures.push(`${p} contains a flag emoji (${hits.length}); the core carries no flags`);
    }
    add({
      number: 6,
      title: "The core stays above politics",
      checked: [`no flag emoji (country, black, white, red or triangular flags) in ${scan.length} text files of src/, app/, config/, content/, messages/ and public/`],
      cannot: "almost everything. Whether a picture, a word, a lesson or a list is political is a judgement about meaning and context, and no machine can make it. There is deliberately no list of party, organisation or movement names here: inventing one would itself be a political act. Reviewers and language stewards carry this commitment.",
      failures,
    });
  }

  // 7. Teachers may stay unnamed
  {
    const failures: string[] = [];
    const required = Object.entries(contributorSchema.shape)
      .filter(([, schema]) => !schema.safeParse(undefined).success)
      .map(([key]) => key)
      .sort();
    if (required.join(",") !== "name") failures.push(`the contributor schema requires [${required.join(", ")}]; only "name" (a display name that may be a pen name) may be required, never a legal name, e-mail or account`);
    for (const forbidden of ["email", "legalName", "realName", "phone", "address", "accountId", "userId"]) {
      if (forbidden in contributorSchema.shape) failures.push(`the contributor schema has a "${forbidden}" field`);
    }
    for (const option of ["pseudonym", "collective"]) if (!(ATTRIBUTIONS as readonly string[]).includes(option)) failures.push(`attribution no longer offers "${option}"`);
    const publish = read("src/components/studio/publish-section.tsx");
    for (const option of ["pseudonym", "collective"]) if (!publish.includes(option)) failures.push(`the publish form (src/components/studio/publish-section.tsx) no longer offers "${option}"`);
    const bodyKeys = read("app/api/studio/publish/route.ts");
    for (const forbidden of ["email", "legalName", "idDocument"]) if (new RegExp(`\\b${forbidden}\\b`).test(bodyKeys)) failures.push(`the publish route asks for "${forbidden}"`);
    add({
      number: 7,
      title: "Teachers may stay unnamed",
      checked: [
        "the contributor schema requires only a display name; it has no e-mail, legal name, phone, address or account field",
        "the attribution choices still include a pen name and the anonymous teacher collective, in the schema and in the publish form",
        "the publish route does not ask for an e-mail or legal name",
      ],
      cannot: "whether a teacher's own text or recording gives them away, what a deployment's server logs about them, or whether the hosting platform of the pull request demands an account. A teacher who needs to be safe should read the privacy notes in the studio.",
      failures,
    });
  }

  // 8. No copyright assignment, ever
  {
    const failures: string[] = [];
    for (const p of everything.filter((q) => !q.startsWith("content/") )) if (claFileName(p)) failures.push(`${p} looks like a contributor licence agreement`);
    const docOk = (p: string) => /\.md$/.test(p) || p.startsWith("docs/") || p.startsWith("messages/") || p === "scripts/check-charter.ts" || p.startsWith("scripts/lib/") || p.startsWith("scripts/charter-") || p === "package-lock.json" || p === "CITATION.cff";
    for (const p of everything.filter((q) => TEXT.test(q) && !docOk(q) && !isTest(q))) {
      if (claText(read(p))) failures.push(`${p} mentions a contributor licence agreement or a CLA service`);
    }
    for (const n of denyDependencies(allNames, ["cla-assistant*", "@cla-assistant/*", "cla-bot*", "clabot*"])) failures.push(`dependency "${n.name}" is a CLA tool`);
    const dco = ".github/workflows/dco.yml";
    if (!existsSync(join(root, dco))) failures.push(`${dco} is missing`);
    else if (!/Signed-off-by/.test(read(dco))) failures.push(`${dco} no longer checks for Signed-off-by`);
    if (!existsSync(join(root, "DCO.txt"))) failures.push("DCO.txt is missing");
    add({
      number: 8,
      title: "No copyright assignment, ever",
      checked: [
        "no file in the repository is named CLA*, and no workflow or code mentions a contributor licence agreement or a CLA service (documents that state the promise are allowed to say the words)",
        "the DCO workflow (.github/workflows/dco.yml) exists and checks every commit for a Signed-off-by line, and DCO.txt exists",
      ],
      cannot: "what a maintainer asks a contributor by e-mail, in a chat or on another platform, or terms a future organisation adds outside this repository.",
      failures,
    });
  }

  return reports;
}
