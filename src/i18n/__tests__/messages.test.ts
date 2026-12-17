/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "messages");
const load = (file: string) => JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<string, string>;
const en = load("en.json");
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("interface messages", () => {
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "en.json")) {
    it(`${file} has every key with the same placeholders as English`, () => {
      const messages = load(file);
      expect(Object.keys(en).filter((k) => !(k in messages))).toEqual([]);
      for (const [key, text] of Object.entries(messages)) {
        if (key in en) expect([key, placeholders(text)]).toEqual([key, placeholders(en[key])]);
      }
    });
  }

  it("Kurmanji and Zazaki do not use the English word \"offline\"; Kurmanji avoids plainly Turkish words", () => {
    for (const file of ["ku-kurmanji.json", "ku-zazaki.json"]) {
      for (const [key, text] of Object.entries(load(file))) expect([file, key, /\boffline\b/i.test(text)]).toEqual([file, key, false]);
    }
    for (const [key, text] of Object.entries(load("ku-kurmanji.json"))) {
      expect([key, /\b(puan|karne|resim|saniye|dosya|sahne)\b/i.test(text)]).toEqual([key, false]);
    }
  });
});
