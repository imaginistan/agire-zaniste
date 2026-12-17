/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useRef, useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { useSettings } from "@/hooks/use-settings";
import { ownAccountAdvertised } from "@/i18n/advertised";
import { useLocale, useT } from "@/i18n/provider";
import { describeError } from "@/lib/errors";
import { getSettings } from "@/lib/storage/progress-store";
import { ConnectButtons, ModelPicker, OpenRouterNotice, useOpenRouter } from "@/components/teacher/openrouter-connect";
import { applyChoice, choiceOf, OWN_AI_CHOICES, PLAIN_OWN_AI_CHOICES, presetOf, type OwnAiChoice } from "@/lib/llm/ai-presets";
import { AppError } from "@/lib/errors";
import { DEFAULT_ENDPOINT, listEndpointModels, loadWebLlm, WEBLLM_MODELS, webGpuAvailable, type LocalAiConfig } from "@/lib/llm/local-ai";

/** The words of each choice in the one list; "On my own computer" is the endpoint mode's own text. */
const CHOICE_KEYS: Record<OwnAiChoice, string> = {
  off: "settings.ai.mode.off",
  local: "settings.ai.mode.endpoint",
  webllm: "settings.ai.mode.webllm",
  openrouter: "settings.ai.preset.openrouter",
  other: "settings.ai.preset.other",
};

/**
 * Settings card for the teacher's own AI. Nothing here is required: with "off" the workshop
 * uses the deployment's server, and offline it uses structured input and the lexicon.
 */
export function LocalAiCard() {
  const t = useT();
  const locale = useLocale();
  // Where the account words are not translated into this interface language the list is the three
  // choices it always had, and everything behind them behaves as it did (docs/DECISIONS.md).
  const accounts = ownAccountAdvertised(locale);
  const choices = accounts ? OWN_AI_CHOICES : PLAIN_OWN_AI_CHOICES;
  const { settings, update } = useSettings();
  const config: LocalAiConfig = settings?.localAi ?? { mode: "off" };
  const [models, setModels] = useState<string[] | null>(null);
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "error"; text?: string }>({ kind: "idle" });

  // Each change is merged into the latest stored config, one at a time, so quick typing in
  // several fields never overwrites an earlier field with a stale value.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const origin = typeof window !== "undefined" ? window.location.origin : "https://…";
  const change = (fn: (current: LocalAiConfig) => LocalAiConfig) => {
    queue.current = queue.current.then(async () => {
      const current: LocalAiConfig = (await getSettings()).localAi ?? { mode: "off" };
      await update({ localAi: fn(current) });
    });
  };
  const save = (patch: Partial<LocalAiConfig>) => change((current) => ({ ...current, ...patch }));
  const preset = accounts ? presetOf(config) : "local";
  // Without the account choices an own-address setting is just "my computer", whatever preset it was saved with.
  const chosen = accounts ? choiceOf(config) : config.mode === "endpoint" ? "local" : config.mode;
  const account = useOpenRouter({ config, teacherMode: !!settings?.teacherMode, enabled: accounts, change, onModels: setModels });

  function choose(choice: OwnAiChoice) {
    if (accounts && choice !== "off" && choice !== "webllm") {
      setModels(null);
      setState({ kind: "idle" });
    }
    change((current) => applyChoice(current, choice));
  }

  async function testEndpoint() {
    setState({ kind: "busy", text: t("settings.ai.testing") });
    try {
      if (!(config.endpoint ?? DEFAULT_ENDPOINT).trim()) throw new AppError("endpointNotSet", "no address");
      const found = await listEndpointModels(config.endpoint ?? DEFAULT_ENDPOINT, config.apiKey);
      setModels(found);
      // On a service with an account nothing is chosen for the person: the list is the service's own.
      if (preset !== "openrouter" && !config.model && found[0]) save({ model: found[0] });
      setState({ kind: "ok", text: t("settings.ai.connected", { count: found.length }) });
    } catch (e) {
      setState({ kind: "error", text: t("settings.ai.unreachable", { message: describeError(e, t) }) });
    }
  }

  async function prepareWebLlm() {
    setState({ kind: "busy", text: t("settings.ai.downloading") });
    try {
      await loadWebLlm(config.webllmModel ?? WEBLLM_MODELS[0].id, (_text, ratio) => setState({ kind: "busy", text: t("settings.ai.downloadProgress", { percent: Math.round(ratio * 100) }) }));
      setState({ kind: "ok", text: t("settings.ai.webllmReady") });
    } catch (e) {
      setState({ kind: "error", text: describeError(e, t) });
    }
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="font-bold">{t("settings.ai.title")}</h2>
        <p className="text-sm text-muted">{t("settings.ai.intro")}</p>
      </div>
      <div className={`grid gap-2 ${accounts ? "" : "sm:grid-cols-3"}`} role="radiogroup" aria-label={t("settings.ai.title")} data-ai-choices>
        {choices.map((choice) => (
          <label key={choice} className={`cira-tile flex cursor-pointer items-start gap-2 rounded-xl p-2 text-sm ${chosen === choice ? "is-selected" : ""}`}>
            <input type="radio" name="local-ai" checked={chosen === choice} onChange={() => choose(choice)} className="mt-1 h-5 w-5" data-choice={choice} />
            <span>
              <span className="block font-bold">{t(CHOICE_KEYS[choice])}</span>
              <span className="block text-muted">{t(`${CHOICE_KEYS[choice]}Hint`)}</span>
            </span>
          </label>
        ))}
      </div>

      {config.mode === "endpoint" ? (
        <div className="space-y-2">
          {preset === "openrouter" ? (
            <>
              <OpenRouterNotice />
              <label className="block text-sm">
                <span className="font-bold">{t("settings.ai.or.address")}</span>
                <input value={config.endpoint ?? ""} readOnly dir="ltr" className="cira-input mt-1 w-full px-3 py-2 font-mono text-sm" />
              </label>
              <ConnectButtons connected={account.connected} onConnect={() => void account.connect()} onDisconnect={account.disconnect} />
              {models && models.length > 0 ? <ModelPicker models={models} current={config.model} onPick={(id) => save({ model: id })} /> : null}
            </>
          ) : (
            <label className="block text-sm">
              <span className="font-bold">{t("settings.ai.endpoint")}</span>
              <input value={config.endpoint ?? DEFAULT_ENDPOINT} onChange={(e) => save({ endpoint: e.target.value })} dir="ltr" className="cira-input mt-1 w-full px-3 py-2 font-mono text-sm" />
            </label>
          )}
          <label className="block text-sm">
            <span className="font-bold">{t("settings.ai.model")}</span>
            <input
              value={config.model ?? ""}
              onChange={(e) => save({ model: e.target.value })}
              dir="ltr"
              placeholder={preset === "openrouter" ? "" : "qwen2.5:3b"}
              className="cira-input mt-1 w-full px-3 py-2 font-mono text-sm"
              data-model-input
            />
          </label>
          {preset !== "openrouter" && models && models.length ? (
            <div className="flex flex-wrap gap-2">
              {models.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => save({ model: m })}
                  className={`rounded-full border px-3 py-1 font-mono text-xs ${config.model === m ? "border-[var(--signal)] text-success-ink" : "border-border text-muted"}`}
                >
                  {m}
                </button>
              ))}
            </div>
          ) : null}
          <label className="block text-sm">
            <span className="font-bold">{t("settings.ai.apiKey")}</span>
            <input
              value={config.apiKey ?? ""}
              onChange={(e) => save({ apiKey: e.target.value || undefined })}
              dir="ltr"
              type="password"
              autoComplete="off"
              className="cira-input mt-1 w-full px-3 py-2 font-mono text-sm"
              data-api-key
            />
          </label>
          {preset === "openrouter" ? <p className="text-xs text-muted">{t("settings.ai.or.manualKey")}</p> : null}
          {preset === "local" ? (
            <details className="console rounded-lg p-3 text-sm">
              <summary className="cursor-pointer font-sans font-bold text-foreground">{t("settings.ai.guide.title")}</summary>
              <ol className="mt-2 list-decimal space-y-2 ps-5 font-sans text-foreground">
                <li>
                  {t("settings.ai.guide.install")}
                  <code className="mt-1 block whitespace-pre-wrap rounded bg-black/40 p-2 font-mono text-xs text-[var(--signal)]" dir="ltr">
                    ollama pull qwen2.5:3b
                  </code>
                </li>
                <li>
                  {t("settings.ai.guide.origins", { origin })}
                  <code className="mt-1 block whitespace-pre-wrap rounded bg-black/40 p-2 font-mono text-xs text-[var(--signal)]" dir="ltr">
                    {`# Windows (PowerShell)\nsetx OLLAMA_ORIGINS "${origin}"\n\n# macOS\nlaunchctl setenv OLLAMA_ORIGINS "${origin}"\n\n# Linux (systemd)\nsudo systemctl edit ollama\n#   [Service]\n#   Environment="OLLAMA_ORIGINS=${origin}"\nsudo systemctl daemon-reload`}
                  </code>
                </li>
                <li>{t("settings.ai.guide.restart")}</li>
                <li>{t("settings.ai.guide.permission")}</li>
                <li>{t("settings.ai.guide.lmstudio")}</li>
              </ol>
            </details>
          ) : null}
          {preset !== "openrouter" ? <p className="text-xs text-muted">{t("settings.ai.endpointHint")}</p> : null}
          <Button variant="secondary" onClick={() => void testEndpoint()}>
            {t("settings.ai.test")}
          </Button>
        </div>
      ) : null}

      {config.mode === "webllm" ? (
        <div className="space-y-2">
          {!webGpuAvailable() ? <p className="rounded-lg border border-[var(--neon-red)] p-2 text-sm text-danger-ink">{t("settings.ai.noWebgpu")}</p> : null}
          <div className="grid gap-2">
            {WEBLLM_MODELS.map((m) => (
              <label key={m.id} className={`cira-tile flex cursor-pointer items-center gap-2 rounded-xl p-2 text-sm ${(config.webllmModel ?? WEBLLM_MODELS[0].id) === m.id ? "is-selected" : ""}`}>
                <input type="radio" name="webllm-model" checked={(config.webllmModel ?? WEBLLM_MODELS[0].id) === m.id} onChange={() => save({ webllmModel: m.id })} className="h-5 w-5" />
                <span className="font-bold">{m.label}</span>
                <span className="ms-auto font-mono text-xs text-muted" dir="ltr">
                  {m.size} · {m.licence}
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted">{t("settings.ai.webllmHint")}</p>
          <p className="rounded-lg border border-[rgb(255_201_60/0.45)] bg-[var(--panel-2)] p-2 text-xs">{t("settings.ai.webllmSource")}</p>
          <Button variant="secondary" disabled={!webGpuAvailable()} onClick={() => void prepareWebLlm()}>
            {t("settings.ai.download")}
          </Button>
        </div>
      ) : null}

      {(() => {
        const shown = account.status.text ? account.status : state;
        return shown.text ? (
          <p role="status" data-ai-status={shown.kind} className={`text-sm ${shown.kind === "error" ? "text-danger-ink" : shown.kind === "ok" ? "text-success-ink" : "text-muted"}`}>
            {shown.text}
          </p>
        ) : null;
      })()}
      <p className="text-xs text-muted">{t("settings.ai.privacy")}</p>
    </Card>
  );
}
