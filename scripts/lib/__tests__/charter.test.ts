/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  claFileName,
  claText,
  cookieViolations,
  declaredLicence,
  denyDependencies,
  domainHits,
  flagEmoji,
  importedPackages,
  licenceAllowed,
  licenceProblems,
  moneyNames,
  networkSites,
  networkViolations,
  patternHits,
  schemaLicences,
  stripComments,
  type AllowList,
} from "../charter";
import { runCharter } from "../charter-run";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..", "..", "..");
const allow: AllowList = {
  kinds: { "same-origin-content": "files of this school" },
  networkCalls: [{ file: "src/lib/ok.ts", kind: "same-origin-content", calls: 1, why: "reads a lesson file for offline use" }],
  cookies: [{ file: "proxy.ts", why: "reads the gate cookie" }],
};
const deny = JSON.parse(await import("node:fs").then((fs) => fs.readFileSync(join(ROOT, "scripts/charter-deny.json"), "utf8"))) as Record<string, string[]>;

describe("the charter check on the real repository", () => {
  it("passes today, commitment by commitment, and says what it cannot check", () => {
    const reports = runCharter(ROOT, { skipHeaders: true });
    expect(reports.map((r) => r.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const r of reports) {
      expect(r.failures, `commitment ${r.number}`).toEqual([]);
      expect(r.checked.length, `commitment ${r.number}`).toBeGreaterThan(0);
      expect(r.cannot.length, `commitment ${r.number}`).toBeGreaterThan(40);
    }
  });
});

describe("1 and 2: free forever, no ads or trackers", () => {
  it("catches payment and tracker packages by name, scope and prefix", () => {
    const names = ["next", "stripe", "@stripe/stripe-js", "mixpanel-browser", "@sentry/nextjs", "posthog-js", "react-ga4", "left-pad", "paypal-rest-sdk"];
    const hits = denyDependencies(names, [...deny.paymentPackages, ...deny.trackerPackages]).map((h) => h.name);
    expect(hits).toEqual(["stripe", "@stripe/stripe-js", "mixpanel-browser", "@sentry/nextjs", "posthog-js", "react-ga4", "paypal-rest-sdk"]);
  });

  it("finds imports of such packages in source, in every import style", () => {
    const text = 'import s from "stripe";\nconst a = await import("@sentry/browser/replay");\nconst b = require("mixpanel");\nimport x from "./local";\nimport y from "node:fs";';
    expect(importedPackages(text).sort()).toEqual(["@sentry/browser", "mixpanel", "stripe"]);
  });

  it("finds domains as whole host names", () => {
    expect(domainHits('<script src="https://js.stripe.com/v3">', deny.paymentDomains)).toContain("stripe.com");
    expect(domainHits("const u = 'https://www.googletagmanager.com/gtm.js'", deny.trackerDomains)).toContain("googletagmanager.com");
    expect(domainHits("https://notstripe.com/x and my-segment.com", [...deny.paymentDomains, ...deny.trackerDomains])).toEqual([]);
  });

  it("finds payment APIs and tracker globals, but not in comments", () => {
    expect(patternHits("const r = new PaymentRequest(methods, details);", deny.paymentCodePatterns)).toHaveLength(1);
    expect(patternHits("window.dataLayer.push({}); gtag('config', 'G-1');", deny.trackerCodePatterns).length).toBeGreaterThanOrEqual(2);
    expect(patternHits("// gtag('config') is never used here", deny.trackerCodePatterns)).toEqual([]);
  });

  it("flags routes and message keys about money, not ordinary words", () => {
    expect(moneyNames(["pricing", "go-premium", "settings", "subscribe", "lessons.upgrade", "price.title", "spring"])).toEqual(["pricing", "go-premium", "subscribe", "lessons.upgrade", "price.title"]);
  });
});

describe("3: children's data never leaves the device", () => {
  it("sees every kind of network call, and ignores comments", () => {
    const text = [
      "// fetch('/ignored') and WebSocket in a comment",
      'await fetch("/a");',
      "const x = new XMLHttpRequest();",
      'navigator.sendBeacon("/b", data);',
      'new WebSocket("wss://x");',
      'new EventSource("/s");',
      "const f = options.fetch ?? fetch;",
      'const r = new Request("/r");',
      'const o = <form method="post" action="/api/x" />;',
      'import { Octokit } from "@octokit/rest";',
      'const m = await import("@mlc-ai/web-llm");',
    ].join("\n");
    const what = networkSites({ path: "src/x.ts", text }).map((s) => s.what);
    expect(what).toEqual(["fetch call", "XMLHttpRequest", "sendBeacon", "WebSocket", "EventSource", "fetch used as a value", "Request object", "form that submits", "network library import", "network library import"]);
    expect(networkSites({ path: "src/y.ts", text: "const prefetch = 1; refetch(); // fetch(\"x\")" })).toEqual([]);
  });

  it("fails a call site that is not in the allow-list", () => {
    const problems = networkViolations([{ path: "src/new-thing.ts", text: 'await fetch("/api/track", { method: "POST", body: name });' }], allow);
    expect(problems.join("\n")).toMatch(/src\/new-thing\.ts:1 has a network call.*not in scripts\/charter-allow\.json/);
  });

  it("fails an extra call site in an allowed file, and an entry whose file no longer calls anything", () => {
    const two = networkViolations([{ path: "src/lib/ok.ts", text: 'fetch("/a"); fetch("/b");' }], allow);
    expect(two.join("\n")).toMatch(/now has 2 network call site\(s\) but charter-allow\.json says 1/);
    expect(networkViolations([{ path: "src/lib/ok.ts", text: "export const x = 1;" }], allow).join("\n")).toMatch(/has no network call any more/);
    expect(networkViolations([{ path: "src/lib/ok.ts", text: 'fetch("/a");' }], allow)).toEqual([]);
  });

  it("fails an entry with an unknown kind or no justification", () => {
    const bad: AllowList = { ...allow, networkCalls: [{ file: "src/lib/ok.ts", kind: "anywhere", calls: 1, why: "" }] };
    const text = networkViolations([{ path: "src/lib/ok.ts", text: 'fetch("/a");' }], bad).join("\n");
    expect(text).toMatch(/unknown destination kind/);
    expect(text).toMatch(/justification/);
  });

  it("fails a request body in a file that reads learner storage unless the allow-list says what the body holds", () => {
    const text = 'import { get } from "idb-keyval";\nconst progress = await get("p");\nawait fetch("/a", { method: "POST", body: JSON.stringify(progress) });';
    expect(networkViolations([{ path: "src/lib/ok.ts", text }], allow).join("\n")).toMatch(/bodyMayContain/);
    const named: AllowList = { ...allow, networkCalls: [{ ...allow.networkCalls[0], bodyMayContain: "a salted hash only" }] };
    expect(networkViolations([{ path: "src/lib/ok.ts", text }], named)).toEqual([]);
  });

  it("fails cookies set for learners, and any document.cookie", () => {
    expect(cookieViolations([{ path: "src/ui/x.tsx", text: 'document.cookie = "a=1";' }], allow)).toHaveLength(1);
    expect(cookieViolations([{ path: "app/api/other/route.ts", text: 'return new Response("", { headers: { "set-cookie": "a=1" } });' }], allow)).toHaveLength(1);
    expect(cookieViolations([{ path: "src/ui/y.ts", text: "const c = request.cookies.get('x');" }], allow)).toHaveLength(1);
    expect(cookieViolations([{ path: "proxy.ts", text: "request.cookies.get('gate')" }], allow)).toEqual([]);
    expect(cookieViolations([{ path: "proxy.ts", text: "document.cookie" }], allow)).toHaveLength(1);
  });

  it("keeps the sign request to the hash and refuses extra fields (snapshot)", async () => {
    const { signRequestSchema } = await import("../../../src/credentials/sign-request");
    expect(Object.keys(signRequestSchema.shape).sort()).toEqual(["ageGroup", "language", "subjectId"]);
    const ok = { language: "ku-kurmanji", ageGroup: "3-6", subjectId: `urn:sha256:${"a".repeat(64)}` };
    expect(signRequestSchema.safeParse(ok).success).toBe(true);
    expect(signRequestSchema.safeParse({ ...ok, name: "Ada" }).success).toBe(false);
    expect(signRequestSchema.safeParse({ ...ok, subjectId: "Ada" }).success).toBe(false);
  });

  it("the content security policy as shipped allows no outside script and no listed domain", async () => {
    const { contentSecurityPolicy } = await import("../../../src/lib/security/headers");
    const csp = contentSecurityPolicy({ production: true, mediaHosts: [".archive.org"], connectExtra: "" });
    expect(domainHits(csp, [...deny.paymentDomains, ...deny.trackerDomains])).toEqual([]);
    expect(csp.match(/script-src ([^;]*)/)?.[1].split(" ").every((s) => s.startsWith("'"))).toBe(true);
  });
});

describe("4: licences only become more free", () => {
  const allowed = deny.agplCompatibleLicences;
  it("reads SPDX expressions", () => {
    expect(licenceAllowed("MIT", allowed)).toBe(true);
    expect(licenceAllowed("(MIT OR GPL-3.0-or-later)", allowed)).toBe(true);
    expect(licenceAllowed("(MIT AND Zlib)", allowed)).toBe(true);
    expect(licenceAllowed("(MIT AND Proprietary)", allowed)).toBe(false);
    expect(licenceAllowed("(Proprietary OR MIT)", allowed)).toBe(true);
    expect(licenceAllowed("GPL-3.0+", allowed)).toBe(true);
    for (const bad of ["CC-BY-NC-4.0", "SSPL-1.0", "BUSL-1.1", "UNLICENSED", "GPL-2.0-only", "Elastic-2.0", "", "(MIT"]) expect(licenceAllowed(bad, allowed), bad).toBe(false);
  });

  it("names the package that fails, including a missing licence", () => {
    const problems = licenceProblems(
      [
        { name: "good", licence: "MIT" },
        { name: "no-commercial", licence: "CC-BY-NC-4.0" },
        { name: "silent", licence: undefined },
      ],
      allowed,
    );
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain("no-commercial");
    expect(problems[1]).toContain("silent");
  });

  it("reads old-style licence fields", () => {
    expect(declaredLicence({ license: "ISC" })).toBe("ISC");
    expect(declaredLicence({ license: { type: "MIT" } })).toBe("MIT");
    expect(declaredLicence({ licenses: [{ type: "MIT" }, { type: "Apache-2.0" }] })).toBe("(MIT OR Apache-2.0)");
    expect(declaredLicence({})).toBeUndefined();
  });

  it("reads the content licences a schema allows", () => {
    expect(schemaLicences('license: z.literal("CC-BY-SA-4.0"),')).toEqual(["CC-BY-SA-4.0"]);
    expect(schemaLicences('export const VIDEO_LICENSES = ["CC-BY-SA-4.0", "CC-BY-NC-4.0"] as const;')).toEqual(["CC-BY-SA-4.0", "CC-BY-NC-4.0"]);
    expect(schemaLicences("// license: z.literal(\"MIT\")")).toEqual([]);
  });
});

describe("6: above politics", () => {
  it("finds flag emoji built from code points, and nothing else", () => {
    const regional = String.fromCodePoint(0x1f1e9, 0x1f1ea);
    expect(flagEmoji(`a ${regional} b`)).toEqual([regional]);
    expect(flagEmoji(String.fromCodePoint(0x1f3f4))).toHaveLength(1);
    expect(flagEmoji(String.fromCodePoint(0x1f6a9))).toHaveLength(1);
    expect(flagEmoji("Çira, a lamp. 🔥 ⭐ 🌳 🏠")).toEqual([]);
  });
});

describe("8: no copyright assignment", () => {
  it("spots CLA files and CLA text but not words like class", () => {
    for (const p of ["CLA.md", "legal/cla-individual.pdf", "CLA", "docs/CLA_corporate.txt"]) expect(claFileName(p), p).toBe(true);
    for (const p of ["src/class.ts", "docs/classroom.md", "claude.md", "src/clay.ts"]) expect(claFileName(p), p).toBe(false);
    expect(claText("Please sign the CLA before we merge.")).toBe(true);
    expect(claText("uses: cla-assistant/github-action@v2")).toBe(true);
    expect(claText("Contributor License Agreement")).toBe(true);
    expect(claText("Developer Certificate of Origin only")).toBe(false);
  });
});

describe("comments", () => {
  it("are removed without touching urls in strings", () => {
    const out = stripComments('const u = "https://example.org/a"; // note fetch("x")\n/* WebSocket */ const y = 1;');
    expect(out).toContain("https://example.org/a");
    expect(out).not.toContain("note");
    expect(out).not.toContain("WebSocket");
  });
});
