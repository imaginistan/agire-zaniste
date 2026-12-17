/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The pure rules behind `npm run check:charter` (docs/CHARTER_CHECKS.md). Everything here takes
 * text in and gives findings out, so each rule is unit tested with a small file that breaks it
 * (scripts/lib/__tests__/charter.test.ts). Reading the repository is done by scripts/check-charter.ts.
 *
 * A machine can only read code. These rules look for the traces a broken promise leaves behind;
 * they cannot see intent, runtime behaviour or what a server operator does. The script says so
 * for each commitment.
 */

export interface SourceFile {
  /** Repository-relative path with forward slashes. */
  path: string;
  text: string;
}

/** Removes // and /* *\/ comments so a word in a comment is not mistaken for a call. */
export function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[\s;{}(),])\/\/[^\n]*/g, (_m, lead: string) => lead);
}

const NETWORK_PATTERNS: { what: string; pattern: RegExp }[] = [
  { what: "fetch call", pattern: /(?<![.\w$])fetch\s*\(/g },
  // fetch handed around as a value: "options.fetch ?? fetch", "fetchImpl = fetch".
  { what: "fetch used as a value", pattern: /(?:\?\?|\|\||=)\s*(?:globalThis\.|window\.|self\.)?fetch\s*(?=[;,)\s}])/g },
  { what: "XMLHttpRequest", pattern: /\bXMLHttpRequest\b/g },
  { what: "sendBeacon", pattern: /\bsendBeacon\b/g },
  { what: "WebSocket", pattern: /\bWebSocket\b/g },
  { what: "EventSource", pattern: /\bEventSource\b/g },
  { what: "Request object", pattern: /\bnew\s+Request\s*\(/g },
  { what: "form that submits", pattern: /<form\b[^>]*\b(?:action|method)\s*=/g },
  // A library that talks to the network on its own.
  { what: "network library import", pattern: /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["'](?:@octokit\/[^"']+|node:https?|https?|axios|undici|node-fetch|got|ky|ws|socket\.io[^"']*|@mlc-ai\/web-llm)["']/g },
];

export interface NetworkSite {
  line: number;
  what: string;
}

export function networkSites(file: SourceFile): NetworkSite[] {
  const code = stripComments(file.text);
  const sites: NetworkSite[] = [];
  for (const { what, pattern } of NETWORK_PATTERNS) {
    for (const m of code.matchAll(pattern)) {
      sites.push({ line: code.slice(0, m.index).split("\n").length, what });
    }
  }
  return sites.sort((a, b) => a.line - b.line);
}

export interface AllowEntry {
  file: string;
  /** One of the keys of AllowList.kinds. */
  kind: string;
  /** How many call sites the file has; a different number means someone added or removed one. */
  calls: number;
  why: string;
  /** Required when the file sends a request body and also reads learner storage: what the body may hold. */
  bodyMayContain?: string;
}

export interface AllowList {
  kinds: Record<string, string>;
  networkCalls: AllowEntry[];
  cookies: { file: string; why: string }[];
}

const LEARNER_STORAGE = /from\s+["'](?:idb-keyval|@\/lib\/storage\/[^"']+|@\/hooks\/use-(?:lesson-progress|settings|learn-language))["']/;

/** Every network call site must sit in a file the allow-list names, with the right count and a stated destination kind. */
export function networkViolations(files: SourceFile[], allow: AllowList): string[] {
  const problems: string[] = [];
  const entries = new Map(allow.networkCalls.map((e) => [e.file, e]));
  for (const e of allow.networkCalls) {
    if (!(e.kind in allow.kinds)) problems.push(`charter-allow.json: ${e.file} names the unknown destination kind "${e.kind}"`);
    if (!e.why || e.why.trim().length < 12) problems.push(`charter-allow.json: ${e.file} needs a one-line justification`);
  }
  const seen = new Set<string>();
  for (const file of files) {
    const sites = networkSites(file);
    if (sites.length === 0) continue;
    seen.add(file.path);
    const entry = entries.get(file.path);
    if (!entry) {
      problems.push(`${file.path}:${sites[0].line} has a network call (${sites[0].what}) and is not in scripts/charter-allow.json. Children's data must not leave the device: if this call is needed, add the file with its destination kind and a justification, in the same change, so a reviewer sees it.`);
      continue;
    }
    if (entry.calls !== sites.length) {
      problems.push(`${file.path} now has ${sites.length} network call site(s) but charter-allow.json says ${entry.calls}. Review the change, then update the count.`);
    }
    const code = stripComments(file.text);
    if (/\bbody\s*:/.test(code) && LEARNER_STORAGE.test(code) && !entry.bodyMayContain) {
      problems.push(`${file.path} sends a request body and also reads learner storage; charter-allow.json must say in "bodyMayContain" what the body is allowed to hold.`);
    }
  }
  for (const e of allow.networkCalls) {
    if (!seen.has(e.file)) problems.push(`charter-allow.json lists ${e.file}, which has no network call any more (or does not exist). Remove the entry.`);
  }
  return problems;
}

const COOKIE_WRITE = /\bdocument\s*\.\s*cookie\b|set-cookie|\bcookies\s*\(\s*\)\s*\.\s*set\b|\.cookies\s*\.\s*set\b|\bcookieStore\b/i;
const COOKIE_READ = /\.cookies\s*\.\s*get\b|\bcookies\s*\(\s*\)|["']cookie["']/i;

/** No learner cookie: any cookie API outside the access-gate files is a violation, and `document.cookie` is never allowed. */
export function cookieViolations(files: SourceFile[], allow: AllowList): string[] {
  const ok = new Set(allow.cookies.map((c) => c.file));
  const problems: string[] = [];
  for (const file of files) {
    const code = stripComments(file.text);
    if (/\bdocument\s*\.\s*cookie\b/.test(code)) problems.push(`${file.path} touches document.cookie; the interface sets no cookies.`);
    else if ((COOKIE_WRITE.test(code) || COOKIE_READ.test(code)) && !ok.has(file.path)) {
      problems.push(`${file.path} uses cookies and is not one of the access-gate files named in charter-allow.json.`);
    }
  }
  return problems;
}

/** Names that match an entry: exact, or a prefix when the entry ends in "*" (also "@scope/*"). */
export function matchesName(name: string, entries: readonly string[]): string | undefined {
  return entries.find((e) => (e.endsWith("*") ? name.startsWith(e.slice(0, -1)) : name === e));
}

export function denyDependencies(names: readonly string[], deny: readonly string[]): { name: string; entry: string }[] {
  const out: { name: string; entry: string }[] = [];
  for (const name of names) {
    const entry = matchesName(name, deny);
    if (entry) out.push({ name, entry });
  }
  return out;
}

/** Packages that source code imports (static, dynamic or require). */
export function importedPackages(text: string): string[] {
  const names = new Set<string>();
  for (const m of stripComments(text).matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']([^"'./][^"']*)["']/g)) {
    const spec = m[1];
    if (spec.startsWith("node:")) continue;
    const parts = spec.split("/");
    names.add(spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]);
  }
  return [...names];
}

/** A domain written in the text: "stripe.com" also matches "js.stripe.com" but not "notstripe.com". */
export function domainHits(text: string, domains: readonly string[]): string[] {
  const lower = text.toLowerCase();
  return domains.filter((d) => new RegExp(`(^|[^a-z0-9-])${d.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9-])`).test(lower));
}

/** Code patterns of payment or ad APIs that need no package (browser payment APIs, tracker globals). */
export function patternHits(text: string, patterns: readonly string[]): string[] {
  const code = stripComments(text);
  return patterns.filter((p) => new RegExp(p).test(code));
}

// ---------- licences ----------

/** Evaluates an SPDX expression: "(MIT OR GPL-3.0-or-later)" is fine when one side is allowed, "(MIT AND Zlib)" when both are. */
export function licenceAllowed(expression: string, allowed: readonly string[]): boolean {
  const tokens = expression.replace(/\(/g, " ( ").replace(/\)/g, " ) ").split(/\s+/).filter(Boolean);
  let i = 0;
  const atom = (): boolean => {
    const t = tokens[i++];
    if (t === "(") {
      const v = or();
      if (tokens[i++] !== ")") throw new Error("unbalanced licence expression");
      return v;
    }
    return allowed.includes(t.replace(/\+$/, "-or-later"));
  };
  const and = (): boolean => {
    let v = atom();
    while (tokens[i] === "AND") {
      i++;
      v = atom() && v;
    }
    return v;
  };
  const or = (): boolean => {
    let v = and();
    while (tokens[i] === "OR") {
      i++;
      v = and() || v;
    }
    return v;
  };
  if (tokens.length === 0) return false;
  try {
    const v = or();
    return i === tokens.length && v;
  } catch {
    return false;
  }
}

/** The licence a package.json declares, as one SPDX-style string, or undefined. */
export function declaredLicence(pkg: { license?: unknown; licenses?: unknown }): string | undefined {
  const one = (l: unknown): string | undefined => (typeof l === "string" ? l : l && typeof l === "object" && typeof (l as { type?: unknown }).type === "string" ? (l as { type: string }).type : undefined);
  const single = one(pkg.license);
  if (single) return single;
  if (Array.isArray(pkg.licenses)) {
    const all = pkg.licenses.map(one).filter((x): x is string => !!x);
    if (all.length) return `(${all.join(" OR ")})`;
  }
  return undefined;
}

export function licenceProblems(packages: { name: string; licence: string | undefined }[], allowed: readonly string[]): string[] {
  return packages
    .filter((p) => !p.licence || !licenceAllowed(p.licence, allowed))
    .map((p) => `${p.name}: licence ${p.licence ? `"${p.licence}"` : "not declared"} is not on the AGPL-compatible allow-list (scripts/charter-deny.json)`);
}

/** Licence strings written in a schema file (the values after "license" or in a *_LICENSES list). */
export function schemaLicences(text: string): string[] {
  const code = stripComments(text);
  const out: string[] = [];
  for (const m of code.matchAll(/(?:license\s*:\s*z\.(?:literal|enum)\s*\(|LICENSES\s*=\s*)([^;\n]*)/g)) {
    for (const s of m[1].matchAll(/"([^"]+)"/g)) out.push(s[1]);
  }
  return out;
}

// ---------- politics, names, CLA ----------

/** Regional-indicator pairs (country flags), the black, white and triangular flags, and tag-sequence flags. */
export function flagEmoji(text: string): string[] {
  return [...text.matchAll(/[\u{1F1E6}-\u{1F1FF}]{2}|[\u{1F3F4}\u{1F3F3}\u{1F6A9}\u{1F38C}]|[\u{E0020}-\u{E007F}]+/gu)].map((m) => m[0]);
}

export function claFileName(path: string): boolean {
  const base = path.split("/").pop() ?? "";
  return /^cla([^a-z]|$)/i.test(base);
}

export function claText(text: string): boolean {
  return /contributor\s+licen[sc]e\s+agreement|cla[- ]assistant|\bcla[- ]bot\b|sign\s+(the|our)\s+cla\b/i.test(text);
}

/** Message keys and route names that talk about money. */
export function moneyNames(names: readonly string[]): string[] {
  return names.filter((n) => /(^|[^a-z])(price|prices|pricing|subscribe|subscription|subscriptions|premium|paywall|checkout|billing|upgrade|purchase)([^a-z]|$)/i.test(n));
}
