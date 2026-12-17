/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The three kinds of address the helper's own-endpoint mode can point at, and what choosing one
 * does to the saved settings. Pure, so the rules are tested: above all, a key made for one service
 * is never kept when the address moves to another one.
 */
import { DEFAULT_ENDPOINT, type LocalAiConfig, type LocalAiPreset } from "@/lib/llm/local-ai";
import { OPENROUTER_BASE } from "@/lib/llm/openrouter";

/**
 * What the settings list shows, one list of mutually exclusive choices. The stored shape is
 * unchanged: "off" and "webllm" are a mode, the other three are mode "endpoint" plus a preset.
 */
export type OwnAiChoice = "off" | "local" | "webllm" | "openrouter" | "other";

/** The list's order. Where the account choices are not translated, only the first three are shown. */
export const OWN_AI_CHOICES: OwnAiChoice[] = ["off", "local", "webllm", "openrouter", "other"];
export const PLAIN_OWN_AI_CHOICES: OwnAiChoice[] = ["off", "local", "webllm"];

const same = (a: string | undefined, b: string) => (a ?? "").trim().replace(/\/+$/, "") === b;

/** The preset in force: the saved one, or (for settings saved before presets) read from the address. */
export function presetOf(config: LocalAiConfig): LocalAiPreset {
  if (config.preset) return config.preset;
  if (!config.endpoint || same(config.endpoint, DEFAULT_ENDPOINT)) return "local";
  if (same(config.endpoint, OPENROUTER_BASE)) return "openrouter";
  return "other";
}

/** The choice in force: the mode, or (for the own-address mode) the preset. */
export function choiceOf(config: LocalAiConfig): OwnAiChoice {
  if (config.mode === "off" || config.mode === "webllm") return config.mode;
  return presetOf(config);
}

/**
 * The settings after the person picks a choice from the list. "Off" and "In this browser" only
 * set the mode (as before presets existed); the other three set mode "endpoint" and the preset,
 * and moving between presets forgets the key and model made for the one that was left.
 */
export function applyChoice(config: LocalAiConfig, choice: OwnAiChoice): LocalAiConfig {
  if (choice === "off" || choice === "webllm") return { ...config, mode: choice, endpoint: config.endpoint ?? DEFAULT_ENDPOINT };
  const next = applyPreset(config, choice);
  return { ...next, mode: "endpoint", endpoint: next.endpoint ?? DEFAULT_ENDPOINT };
}

/**
 * The settings after the person picks a preset. The address, the model and the key belong
 * together: leaving a preset forgets the model and the key that were made for it.
 */
export function applyPreset(config: LocalAiConfig, preset: LocalAiPreset): LocalAiConfig {
  const current = presetOf(config);
  if (current === preset) return { ...config, preset };
  const { apiKey: _key, model: _model, ...rest } = config;
  void _key;
  void _model;
  if (preset === "local") return { ...rest, preset, endpoint: DEFAULT_ENDPOINT };
  if (preset === "openrouter") return { ...rest, preset, endpoint: OPENROUTER_BASE };
  return { ...rest, preset, endpoint: "" };
}

/** Forgets the connected account: the key and the model chosen with it; the address stays. */
export function disconnect(config: LocalAiConfig): LocalAiConfig {
  const { apiKey: _key, model: _model, ...rest } = config;
  void _key;
  void _model;
  return rest;
}

/** True when this address is OpenRouter's, the only one the sign-in key may be sent to. */
export function isOpenRouter(config: LocalAiConfig): boolean {
  return presetOf(config) === "openrouter" && same(config.endpoint, OPENROUTER_BASE);
}
