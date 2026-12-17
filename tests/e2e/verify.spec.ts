/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { expect, test } from "@playwright/test";
import { buildCredential, prepareSubject } from "../../src/credentials/credential";
import { toBase64Url } from "../../src/credentials/encoding";
import { publicKeyFromPrivate, signCredential } from "../../src/credentials/sign";
import { encodeDiplomaPayload } from "../../src/credentials/verify";

// page.route must see the issuer-key request, which a service worker would otherwise answer.
test.use({ serviceWorkers: "block" });

const destpek = {
  language: { code: "ku-kurmanji", name: "Kurmancî" },
  level: 1 as const,
  title: "Destpêk",
  cefr: { targetCode: "pre-A1" as const, provisional: true },
  lessons: [{ id: "reng", title: "Reng" }],
};

async function forgedLink(issuerUrl: string, claimedName: string) {
  const privateKey = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const { salt, subjectId } = await prepareSubject("Rojîn Demir");
  const credential = await signCredential(buildCredential({ subjectId, module: destpek, issuer: { url: issuerUrl, name: claimedName } }), privateKey);
  return { encoded: await encodeDiplomaPayload({ v: 2, credential, learnerName: "Rojîn Demir", salt }), publicKey: await publicKeyFromPrivate(privateKey) };
}

test("a diploma signed by an unknown issuer is never shown as valid, nor under the name it claims", async ({ page }) => {
  const { encoded, publicKey } = await forgedLink("https://evil.example", "Agirê Zanistê");
  await page.route("https://evil.example/.well-known/issuer.json", (route) =>
    route.fulfill({ json: { id: "https://evil.example/.well-known/issuer.json", publicKey }, headers: { "access-control-allow-origin": "*" } }),
  );
  await page.goto(`/verify#c=${encoded}`);
  await expect(page.getByText(/Signature intact, but this school does not know the issuer/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Valid/)).toHaveCount(0);
  await expect(page.locator("[data-issuer-trusted='no']")).toHaveText("Not confirmed (evil.example)");
  await expect(page.getByText("Rojîn Demir")).toBeVisible();
});

test("a diploma that claims this school but carries another key is not valid", async ({ page, baseURL }) => {
  // The build's own issuer id: the verify page reads the key from this origin, never from the diploma.
  const own = (await (await page.request.get("/.well-known/issuer.json")).json()) as { url: string };
  const { encoded } = await forgedLink(own.url, "Anything");
  await page.goto(`${baseURL}/verify#c=${encoded}`);
  await expect(page.getByText(/Could not fetch the issuer's public key|Invalid: the signature/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Valid/)).toHaveCount(0);
});

test("without a code the studio API is closed, says so, and the unlock route redirects nowhere", async ({ request }) => {
  const status = (await (await request.get("/api/studio/status")).json()) as Record<string, unknown>;
  expect(status).toEqual({ studio: "not-configured", wrongCode: false, llm: false, github: false });
  const generate = await request.post("/api/studio/generate", { data: { messages: [{ role: "user", content: "hi" }] } });
  expect(generate.status()).toBe(503);
  const unlock = await request.post("/api/unlock", { form: { code: "x", next: "/\\evil.example" }, maxRedirects: 0 });
  expect(unlock.status()).toBe(404);
  const sign = await request.post("/api/credentials/sign", { data: { language: "ku-kurmanji", ageGroup: "3-6", subjectId: `urn:sha256:${"a".repeat(64)}`, issuer: { name: "Evil" } } });
  expect([400, 503]).toContain(sign.status());
});

test("pages carry the security headers and content files are sandboxed", async ({ request }) => {
  const page = await request.get("/ku-kurmanji");
  expect(page.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(page.headers()["x-content-type-options"]).toBe("nosniff");
  expect(page.headers()["permissions-policy"]).toContain("microphone=(self)");
  const file = await request.get("/content/assets/README.md");
  expect(file.headers()["content-security-policy"]).toMatch(/^sandbox/);
});
