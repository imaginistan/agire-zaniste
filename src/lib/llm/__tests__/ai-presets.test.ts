/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { applyChoice, applyPreset, choiceOf, disconnect, isOpenRouter, OWN_AI_CHOICES, PLAIN_OWN_AI_CHOICES, presetOf } from "@/lib/llm/ai-presets";
import { DEFAULT_ENDPOINT, listEndpointModels, type LocalAiConfig } from "@/lib/llm/local-ai";
import { OPENROUTER_BASE } from "@/lib/llm/openrouter";

describe("helper presets", () => {
  it("reads the preset from older settings that have none", () => {
    expect(presetOf({ mode: "endpoint" })).toBe("local");
    expect(presetOf({ mode: "endpoint", endpoint: "http://localhost:11434/v1/" })).toBe("local");
    expect(presetOf({ mode: "endpoint", endpoint: "https://openrouter.ai/api/v1" })).toBe("openrouter");
    expect(presetOf({ mode: "endpoint", endpoint: "https://llm.example.org/v1" })).toBe("other");
    expect(presetOf({ mode: "endpoint", endpoint: "https://llm.example.org/v1", preset: "local" })).toBe("local");
  });
  it("fills the address of each preset", () => {
    const start: LocalAiConfig = { mode: "endpoint" };
    expect(applyPreset(start, "openrouter")).toMatchObject({ preset: "openrouter", endpoint: OPENROUTER_BASE });
    expect(applyPreset({ ...start, preset: "openrouter", endpoint: OPENROUTER_BASE }, "local")).toMatchObject({ preset: "local", endpoint: DEFAULT_ENDPOINT });
    expect(applyPreset(start, "other")).toMatchObject({ preset: "other", endpoint: "" });
  });
  it("never carries a key or model from one preset to another", () => {
    const connected: LocalAiConfig = { mode: "endpoint", preset: "openrouter", endpoint: OPENROUTER_BASE, apiKey: "sk-or-v1-abcdef123456", model: "some/model" };
    for (const to of ["local", "other"] as const) {
      const next = applyPreset(connected, to);
      expect(next.apiKey).toBeUndefined();
      expect(next.model).toBeUndefined();
    }
    const local: LocalAiConfig = { mode: "endpoint", endpoint: DEFAULT_ENDPOINT, model: "qwen2.5:3b", apiKey: "mine" };
    const toOr = applyPreset(local, "openrouter");
    expect(toOr.apiKey).toBeUndefined();
    expect(toOr.model).toBeUndefined();
  });
  it("keeps everything when the same preset is chosen again, and keeps the mode", () => {
    const c: LocalAiConfig = { mode: "endpoint", preset: "other", endpoint: "https://x/v1", apiKey: "k", model: "m" };
    expect(applyPreset(c, "other")).toEqual(c);
    expect(applyPreset({ ...c, mode: "webllm" }, "local").mode).toBe("webllm");
  });
  it("disconnect forgets the key and the model and keeps the address", () => {
    const c: LocalAiConfig = { mode: "endpoint", preset: "openrouter", endpoint: OPENROUTER_BASE, apiKey: "k", model: "m", webllmModel: "w" };
    expect(disconnect(c)).toEqual({ mode: "endpoint", preset: "openrouter", endpoint: OPENROUTER_BASE, webllmModel: "w" });
  });
  it("knows the key may only go to OpenRouter's own address", () => {
    expect(isOpenRouter({ mode: "endpoint", preset: "openrouter", endpoint: OPENROUTER_BASE })).toBe(true);
    expect(isOpenRouter({ mode: "endpoint", preset: "openrouter", endpoint: "https://evil.example/v1" })).toBe(false);
    expect(isOpenRouter({ mode: "endpoint", preset: "local", endpoint: OPENROUTER_BASE })).toBe(false);
  });
});

describe("the one list of choices in the settings", () => {
  it("lists five exclusive choices, the first three being what the card always had", () => {
    expect(OWN_AI_CHOICES).toEqual(["off", "local", "webllm", "openrouter", "other"]);
    expect(PLAIN_OWN_AI_CHOICES).toEqual(["off", "local", "webllm"]);
  });
  it("reads the choice from the stored mode and preset, so older settings keep working", () => {
    expect(choiceOf({ mode: "off" })).toBe("off");
    expect(choiceOf({ mode: "webllm", preset: "openrouter" })).toBe("webllm");
    expect(choiceOf({ mode: "endpoint" })).toBe("local");
    expect(choiceOf({ mode: "endpoint", endpoint: "https://openrouter.ai/api/v1" })).toBe("openrouter");
    expect(choiceOf({ mode: "endpoint", preset: "other", endpoint: "" })).toBe("other");
  });
  it("off and in-the-browser only set the mode, as they did before presets", () => {
    const own: LocalAiConfig = { mode: "endpoint", preset: "other", endpoint: "https://x/v1", model: "m", apiKey: "k" };
    expect(applyChoice(own, "off")).toEqual({ ...own, mode: "off" });
    expect(applyChoice(own, "webllm")).toEqual({ ...own, mode: "webllm" });
    expect(applyChoice({ mode: "off" }, "webllm")).toEqual({ mode: "webllm", endpoint: DEFAULT_ENDPOINT });
  });
  it("an own-address choice sets mode endpoint and the preset, from any other choice", () => {
    expect(applyChoice({ mode: "off" }, "local")).toEqual({ mode: "endpoint", preset: "local", endpoint: DEFAULT_ENDPOINT });
    expect(applyChoice({ mode: "webllm" }, "openrouter")).toMatchObject({ mode: "endpoint", preset: "openrouter", endpoint: OPENROUTER_BASE });
    expect(applyChoice({ mode: "off" }, "other")).toMatchObject({ mode: "endpoint", preset: "other", endpoint: "" });
    for (const choice of ["local", "openrouter", "other"] as const) expect(choiceOf(applyChoice({ mode: "off" }, choice))).toBe(choice);
  });
  it("coming back to the same choice keeps the address, model and key; another choice forgets them", () => {
    const own: LocalAiConfig = { mode: "off", preset: "local", endpoint: DEFAULT_ENDPOINT, model: "qwen2.5:3b", apiKey: "mine" };
    expect(applyChoice(own, "local")).toEqual({ ...own, mode: "endpoint" });
    const toOr = applyChoice(own, "openrouter");
    expect(toOr.apiKey).toBeUndefined();
    expect(toOr.model).toBeUndefined();
  });
});

describe("the model list of a service", () => {
  it("shows only the ids the service returns, with the key as a bearer token", async () => {
    let seen: { url: string; auth: string | null } | null = null;
    const f = (async (url: string, init?: RequestInit) => {
      seen = { url, auth: new Headers(init?.headers).get("authorization") };
      return new Response(JSON.stringify({ data: [{ id: "a/one", pricing: { prompt: "0.1" } }, { id: "b/two" }, { nope: 1 }] }));
    }) as unknown as typeof fetch;
    expect(await listEndpointModels(OPENROUTER_BASE, "sk-or-v1-abcdef123456", f)).toEqual(["a/one", "b/two"]);
    expect(seen).toEqual({ url: "https://openrouter.ai/api/v1/models", auth: "Bearer sk-or-v1-abcdef123456" });
  });
});
