/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The teacher's own AI, with no API key and no central server:
 *
 *  - "endpoint": an OpenAI-compatible server the teacher runs, usually on their own computer —
 *    Ollama (http://localhost:11434/v1), LM Studio (http://localhost:1234/v1), llama.cpp server.
 *    Called directly from the browser, so the lesson text never passes through our server.
 *    Ollama needs OLLAMA_ORIGINS set to this site's origin so the browser may call it.
 *  - "webllm": an open model running inside the browser on WebGPU (@mlc-ai/web-llm, Apache-2.0).
 *    Downloaded once, then cached and usable offline. Only models with open licences are offered.
 *
 * Every path ends in the same validation (lesson-from-model.ts); every failure is reported so
 * the studio can fall back to the server and finally to structured input plus the lexicon.
 */
import { LESSON_GENERATOR_PROMPT } from "@/lib/llm/prompts/lesson-generator";
import { generateWith } from "@/lib/llm/lesson-from-model";
import type { ChatTurn, GenerateLessonInput, GenerateLessonResult } from "@/lib/llm/types";
import { AppError } from "@/lib/errors";

export type LocalAiMode = "off" | "endpoint" | "webllm";

/** Which kind of address the "endpoint" mode points at; it only changes what the settings show. */
export type LocalAiPreset = "local" | "openrouter" | "other";

export interface LocalAiConfig {
  mode: LocalAiMode;
  /** Absent in older saved settings: then it is read from the address (ai-presets.ts). */
  preset?: LocalAiPreset;
  endpoint?: string;
  model?: string;
  apiKey?: string;
  webllmModel?: string;
}

/** Small instruct models with open licences (Apache-2.0 / MIT) that WebLLM ships prebuilt. */
export const WEBLLM_MODELS = [
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 1.5B", size: "≈1 GB", licence: "Apache-2.0" },
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 0.5B", size: "≈0.4 GB", licence: "Apache-2.0" },
  { id: "Phi-3.5-mini-instruct-q4f16_1-MLC", label: "Phi-3.5 mini", size: "≈2.2 GB", licence: "MIT" },
] as const;

export const DEFAULT_ENDPOINT = "http://localhost:11434/v1";

const TIMEOUT_MS = 120_000;

/**
 * Chrome's Local Network Access: a public https page may call http://localhost (or a LAN
 * address) only if the fetch declares the target address space; the browser then asks the
 * teacher once for permission and exempts the request from mixed-content blocking.
 * Other browsers ignore the option. https://developer.chrome.com/blog/local-network-access
 */
export function addressSpaceFor(endpoint: string): "loopback" | "local" | undefined {
  let host: string;
  try {
    host = new URL(endpoint).hostname;
  } catch {
    return undefined;
  }
  if (host === "localhost" || host === "[::1]" || host.startsWith("127.")) return "loopback";
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || host.endsWith(".local")) return "local";
  return undefined;
}

function localRequestInit(endpoint: string, init: RequestInit): RequestInit {
  const space = addressSpaceFor(endpoint);
  return space ? ({ ...init, mode: "cors", targetAddressSpace: space } as RequestInit) : init;
}

function baseUrl(endpoint: string): string {
  return endpoint.trim().replace(/\/+$/, "");
}

/** OpenAI-compatible chat completion against the teacher's own endpoint. */
export async function completeWithEndpoint(config: LocalAiConfig, system: string, messages: ChatTurn[], fetchImpl: typeof fetch = fetch): Promise<string> {
  if (!config.endpoint || !config.model) throw new AppError("endpointNotSet", "local endpoint or model is not set");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(
      `${baseUrl(config.endpoint)}/chat/completions`,
      localRequestInit(config.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}) },
        body: JSON.stringify({ model: config.model, temperature: 0.3, messages: [{ role: "system", content: system }, ...messages] }),
        signal: controller.signal,
      }),
    );
    if (!response.ok) throw new AppError("endpointStatus", `local endpoint returned ${response.status}`, { status: response.status });
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new AppError("endpointNoText", "local endpoint returned no text");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The one request the settings make to an endpoint besides the chat call: listing models, and (for
 * a service the person has an account with) trading a sign-in code for their own key. It carries
 * only what the caller puts in `init`; nothing about learners ever reaches this function.
 */
export function endpointRequest(endpoint: string, path: string, init: RequestInit, fetchImpl: typeof fetch = fetch): Promise<Response> {
  return fetchImpl(`${baseUrl(endpoint)}${path}`, localRequestInit(endpoint, init));
}

/** Lists the models an endpoint offers; used by the "test connection" button. */
export async function listEndpointModels(endpoint: string, apiKey?: string, fetchImpl?: typeof fetch): Promise<string[]> {
  const response = await endpointRequest(endpoint, "/models", { headers: apiKey ? { authorization: `Bearer ${apiKey}` } : {} }, fetchImpl);
  if (!response.ok) throw new AppError("endpointStatus", `endpoint returned ${response.status}`, { status: response.status });
  const data = (await response.json()) as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => m.id).filter((id) => typeof id === "string" && id.length > 0);
}

export function webGpuAvailable(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

type WebLlmEngine = { chat: { completions: { create: (req: unknown) => Promise<{ choices: { message: { content: string | null } }[] }> } } };
let engine: { model: string; ready: Promise<WebLlmEngine> } | null = null;

/** Loads (once) and returns the in-browser engine; the library is fetched only when needed. */
export function loadWebLlm(model: string, onProgress?: (text: string, ratio: number) => void): Promise<WebLlmEngine> {
  if (engine?.model === model) return engine.ready;
  const ready = (async () => {
    if (!webGpuAvailable()) throw new AppError("webgpuUnavailable", "WebGPU is not available in this browser");
    const webllm = await import("@mlc-ai/web-llm");
    return (await webllm.CreateMLCEngine(model, {
      initProgressCallback: (report: { text: string; progress: number }) => onProgress?.(report.text, report.progress),
    })) as unknown as WebLlmEngine;
  })();
  engine = { model, ready };
  ready.catch(() => {
    if (engine?.ready === ready) engine = null;
  });
  return ready;
}

export async function completeWithWebLlm(model: string, system: string, messages: ChatTurn[], onProgress?: (text: string, ratio: number) => void): Promise<string> {
  const llm = await loadWebLlm(model, onProgress);
  const reply = await llm.chat.completions.create({ messages: [{ role: "system", content: system }, ...messages], temperature: 0.3 });
  const text = reply.choices[0]?.message?.content;
  if (!text) throw new AppError("modelNoText", "in-browser model returned no text");
  return text;
}

/** Generates a lesson with the teacher's local AI. Returns null when local AI is off. */
export async function generateLessonLocally(
  config: LocalAiConfig,
  input: GenerateLessonInput,
  options: { onProgress?: (text: string, ratio: number) => void; fetchImpl?: typeof fetch } = {},
): Promise<GenerateLessonResult | null> {
  if (config.mode === "endpoint") {
    return generateWith((s, m) => completeWithEndpoint(config, s, m, options.fetchImpl), LESSON_GENERATOR_PROMPT, input, `local:${config.model}`);
  }
  if (config.mode === "webllm") {
    const model = config.webllmModel ?? WEBLLM_MODELS[0].id;
    return generateWith((s, m) => completeWithWebLlm(model, s, m, options.onProgress), LESSON_GENERATOR_PROMPT, input, `webllm:${model}`);
  }
  return null;
}
