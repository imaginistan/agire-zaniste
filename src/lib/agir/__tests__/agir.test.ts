/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { utf8 } from "@/credentials/encoding";
import { sameSignature } from "@/engine/light-signature";
import { AGIR_ENVELOPE_FILE, buildManifest, checkFiles, isSafePackagePath, packageDigest, passOn, agirEnvelopeSchema, type AgirEnvelope } from "@/lib/agir/manifest";
import { isSound, openAgir, packAgir } from "@/lib/agir/pack";
import { generateAgirKey, signManifest, verifySignature } from "@/lib/agir/sign";

const story = () =>
  new Map<string, Uint8Array>([
    ["lessons/ku-kurmanji/pisik.json", utf8(JSON.stringify({ id: "pisik", title: "Pisîka biçûk" }))],
    ["audio/pisik-1.ogg", new Uint8Array([79, 103, 103, 83, 0, 2, 0, 0, 1, 2, 3, 4])],
  ]);
const author = { penName: "Mamoste Stêrk" };
const title = { "ku-kurmanji": "Pisîka biçûk û stêrk" };

async function signedPackage() {
  const files = story();
  const key = await generateAgirKey();
  const envelope = await signManifest(await buildManifest({ title, author, files }), key.privateKey);
  return { files, key, envelope, zip: await packAgir(envelope, files) };
}

/** Rewrites a packed zip the way a damaged or hostile copy would look. */
async function tamper(zipBytes: Uint8Array, change: (zip: JSZip, envelope: AgirEnvelope) => Promise<void> | void): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(zipBytes);
  const envelope = JSON.parse(await zip.file(AGIR_ENVELOPE_FILE)!.async("string")) as AgirEnvelope;
  await change(zip, envelope);
  return zip.generateAsync({ type: "uint8array" });
}

describe("agir manifest", () => {
  it("gives the same digest for the same content, whatever the order of the files", async () => {
    const a = await buildManifest({ title, author, files: story() });
    const b = await buildManifest({ title, author, files: new Map([...story()].reverse()) });
    expect(await packageDigest(a)).toBe(await packageDigest(b));
    expect(a.files.map((f) => f.path)).toEqual(["audio/pisik-1.ogg", "lessons/ku-kurmanji/pisik.json"]);
  });

  it("changes the digest and the seal when one letter of a lesson changes", async () => {
    const changed = story();
    changed.set("lessons/ku-kurmanji/pisik.json", utf8(JSON.stringify({ id: "pisik", title: "Pisîka biçûk!" })));
    const a = await packageDigest(await buildManifest({ title, author, files: story() }));
    const b = await packageDigest(await buildManifest({ title, author, files: changed }));
    expect(a).not.toBe(b);
    expect(sameSignature(a, b)).toBe(false);
  });

  it("carries no time, device or place", async () => {
    const { envelope } = await signedPackage();
    const text = JSON.stringify(envelope).toLowerCase();
    for (const word of ["date", "time", "created", "device", "location", "lat", "ip"]) expect(Object.keys(envelope.manifest)).not.toContain(word);
    expect(text).not.toMatch(/20\d\d-\d\d-\d\d/);
  });

  it("refuses paths that could escape the package folder", () => {
    for (const path of ["../secret", "/etc/passwd", "a/../../b", "C:\\x", "a\\b", "a//b", "a/./b", "dir/", "", AGIR_ENVELOPE_FILE, "a\u0000b"]) {
      expect(isSafePackagePath(path), JSON.stringify(path)).toBe(false);
    }
    for (const path of ["lessons/ku-kurmanji/3-6/reng.json", "content/audio/kmr/reng/c1-o2.webm", "x.json", "A_b-1.PNG"]) expect(isSafePackagePath(path), path).toBe(true);
  });

  it("refuses percent-encoding, hidden segments and anything outside the allow-list", () => {
    for (const path of [
      "content/audio/%2e%2e/%2e%2e/icons/x.png",
      "content/audio/%2E%2E/x.png",
      "content/audio/..%2fx.png",
      "content/audio/x.png?y",
      "content/audio/x.png#y",
      "content/audio/.hidden.png",
      "content/audio/a b.ogg",
      "lessons/ku-sorani/وانە.json",
      "content/audio/x\u202e.png",
      "content/audio/x\t.png",
      "content/audio/x:y.png",
    ]) {
      expect(isSafePackagePath(path), JSON.stringify(path)).toBe(false);
    }
  });

  it("refuses duplicate paths and unknown licences", async () => {
    const manifest = await buildManifest({ title, author, files: story() });
    const twice = { ...manifest, files: [...manifest.files, { ...manifest.files[0], path: manifest.files[0].path.toUpperCase() }] };
    expect(agirEnvelopeSchema.safeParse({ manifest: twice, hops: 0 }).success).toBe(false);
    expect(agirEnvelopeSchema.safeParse({ manifest: { ...manifest, license: "CC-BY-NC-4.0" }, hops: 0 }).success).toBe(false);
  });

  it("names exactly what is wrong with a set of files", async () => {
    const manifest = await buildManifest({ title, author, files: story() });
    const files = story();
    files.set("audio/pisik-1.ogg", new Uint8Array([79, 103, 103, 83, 0, 2, 0, 0, 9, 9, 9, 9]));
    files.delete("lessons/ku-kurmanji/pisik.json");
    files.set("extra.txt", utf8("x"));
    expect(await checkFiles(manifest, files)).toEqual([
      { kind: "changed", path: "audio/pisik-1.ogg" },
      { kind: "missing", path: "lessons/ku-kurmanji/pisik.json" },
      { kind: "unlisted", path: "extra.txt" },
    ]);
  });

  it("counts hearths without touching the signed part", async () => {
    const { envelope } = await signedPackage();
    const further = passOn(passOn(envelope));
    expect(further.hops).toBe(2);
    expect(await verifySignature(further)).toBe("valid");
    expect(await packageDigest(further.manifest)).toBe(await packageDigest(envelope.manifest));
  });
});

describe("agir signature", () => {
  it("verifies its own signature and rejects a changed manifest or another key", async () => {
    const { envelope } = await signedPackage();
    expect(await verifySignature(envelope)).toBe("valid");
    expect(await verifySignature({ ...envelope, manifest: { ...envelope.manifest, author: { penName: "Someone else" } } })).toBe("invalid");
    const other = await generateAgirKey();
    expect(await verifySignature({ ...envelope, signature: { ...envelope.signature!, publicKey: other.publicKey } })).toBe("invalid");
    expect(await verifySignature({ manifest: envelope.manifest, hops: 0 })).toBe("unsigned");
  });
});

describe("agir package", () => {
  it("packs and opens a package intact", async () => {
    const { zip, files, envelope } = await signedPackage();
    const opened = await openAgir(zip);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(isSound(opened)).toBe(true);
    expect(opened.signature).toBe("valid");
    expect(opened.digest).toBe(await packageDigest(envelope.manifest));
    expect([...opened.files.keys()].sort()).toEqual([...files.keys()].sort());
    expect(opened.files.get("audio/pisik-1.ogg")).toEqual(files.get("audio/pisik-1.ogg"));
  });

  it("packs the same content to the same bytes, with no clock inside", async () => {
    const files = story();
    const manifest = await buildManifest({ title, author, files });
    const a = await packAgir({ manifest, hops: 0 }, files);
    const b = await packAgir({ manifest, hops: 0 }, story());
    expect(a).toEqual(b);
  });

  it("refuses to pack files that do not match the manifest", async () => {
    const manifest = await buildManifest({ title, author, files: story() });
    const wrong = story();
    wrong.set("audio/pisik-1.ogg", new Uint8Array([1]));
    await expect(packAgir({ manifest, hops: 0 }, wrong)).rejects.toThrow(/do not match/);
  });

  it("does not light a package whose file was changed on the way", async () => {
    const { zip } = await signedPackage();
    const damaged = await tamper(zip, (z) => void z.file("lessons/ku-kurmanji/pisik.json", JSON.stringify({ id: "pisik", title: "changed" })));
    const opened = await openAgir(damaged);
    expect(opened.ok && isSound(opened)).toBe(false);
    if (!opened.ok) return;
    expect(opened.problems.map((p) => p.path)).toEqual(["lessons/ku-kurmanji/pisik.json"]);
    expect(opened.files.has("lessons/ku-kurmanji/pisik.json")).toBe(false);
    expect(opened.files.has("audio/pisik-1.ogg")).toBe(true);
  });

  it("does not light a package whose manifest was rewritten to hide a change", async () => {
    const { zip } = await signedPackage();
    const forged = await tamper(zip, async (z, envelope) => {
      const body = utf8(JSON.stringify({ id: "pisik", title: "forged" }));
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", body))].map((b) => b.toString(16).padStart(2, "0")).join("");
      envelope.manifest.files = envelope.manifest.files.map((f) => (f.path.endsWith("pisik.json") ? { ...f, sha256: digest, bytes: body.length } : f));
      z.file("lessons/ku-kurmanji/pisik.json", body);
      z.file(AGIR_ENVELOPE_FILE, JSON.stringify(envelope));
    });
    const opened = await openAgir(forged);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.problems).toEqual([]);
    expect(opened.signature).toBe("invalid");
    expect(isSound(opened)).toBe(false);
  });

  it("reports files that were slipped in and never hands them over", async () => {
    const { zip } = await signedPackage();
    const stuffed = await tamper(zip, (z) => void z.file("extra/run-me.js", "alert(1)"));
    const opened = await openAgir(stuffed);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.problems).toEqual([{ kind: "unlisted", path: "extra/run-me.js" }]);
    expect(opened.files.has("extra/run-me.js")).toBe(false);
    expect(isSound(opened)).toBe(false);
  });

  it("stops inflating a file that is larger than the package says", async () => {
    const { zip } = await signedPackage();
    const bomb = await tamper(zip, (z) => void z.file("audio/pisik-1.ogg", new Uint8Array(5 * 1024 * 1024)));
    const opened = await openAgir(bomb);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.problems).toEqual([{ kind: "size", path: "audio/pisik-1.ogg" }]);
    expect(opened.files.has("audio/pisik-1.ogg")).toBe(false);
  });

  it("explains files that are not Agir packages", async () => {
    expect(await openAgir(utf8("not a zip"))).toEqual({ ok: false, reason: "not-a-zip" });
    const empty = await new JSZip().file("hello.txt", "hi").generateAsync({ type: "uint8array" });
    expect(await openAgir(empty)).toEqual({ ok: false, reason: "no-envelope" });
    const junk = await new JSZip().file(AGIR_ENVELOPE_FILE, "{\"manifest\":1}").generateAsync({ type: "uint8array" });
    expect(await openAgir(junk)).toEqual({ ok: false, reason: "bad-envelope" });
  });
});
