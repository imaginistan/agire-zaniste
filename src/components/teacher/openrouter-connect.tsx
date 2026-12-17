/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import { project } from "@config/project";
import { describeError, AppError } from "@/lib/errors";
import { disconnect as forgetAccount, isOpenRouter } from "@/lib/llm/ai-presets";
import { endpointRequest, listEndpointModels, type LocalAiConfig } from "@/lib/llm/local-ai";
import {
  OPENROUTER_BASE,
  buildAuthUrl,
  callbackUrlFor,
  challengeOf,
  clearPending,
  createState,
  createVerifier,
  exchangeCode,
  parseCallback,
  readPending,
  savePending,
  withoutReturnParams,
} from "@/lib/llm/openrouter";

type Status = { kind: "idle" | "busy" | "ok" | "error"; text?: string };

/**
 * The "connect your own OpenRouter account" part of the helper settings (docs/DECISIONS.md #66):
 * the PKCE sign-in, the return from OpenRouter, the key kept with the other own-AI settings on this
 * device, the list of models the service itself returns, and "Disconnect". Teacher mode only: the
 * settings card is not shown otherwise, and the wall refuses the requests on a learner's device.
 */
export function useOpenRouter({
  config,
  teacherMode,
  enabled,
  change,
  onModels,
}: {
  config: LocalAiConfig;
  teacherMode: boolean;
  /** False where the account words are not translated into the interface language: then nothing here runs. */
  enabled: boolean;
  change: (fn: (current: LocalAiConfig) => LocalAiConfig) => void;
  onModels: (models: string[] | null) => void;
}) {
  const t = useT();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const handled = useRef(false);

  async function loadModels(key: string | undefined) {
    const found = await listEndpointModels(OPENROUTER_BASE, key);
    onModels(found);
    return found;
  }

  // The person comes back from openrouter.ai with ?code=…&state=… : check, trade for a key, keep it.
  useEffect(() => {
    if (handled.current || !teacherMode || !enabled) return;
    const found = readPending(window.sessionStorage);
    const returned = parseCallback(window.location.search, found?.state ?? null);
    if (returned.kind === "none") return;
    handled.current = true;
    clearPending(window.sessionStorage);
    window.history.replaceState(null, "", `${window.location.pathname}${withoutReturnParams(window.location.search)}${window.location.hash}`);
    void (async () => {
      await Promise.resolve();
      if (returned.kind === "error" || !found) {
        setStatus({ kind: "error", text: t("error.connectReturn") });
        return;
      }
      setStatus({ kind: "busy", text: t("settings.ai.or.working") });
      try {
        const key = await exchangeCode(returned.code, found.verifier, (path, init) => endpointRequest(OPENROUTER_BASE, path, init));
        change((current) => ({
          ...current,
          mode: "endpoint",
          preset: "openrouter",
          endpoint: OPENROUTER_BASE,
          apiKey: key,
          model: undefined,
        }));
        let count = 0;
        try {
          count = (await loadModels(key)).length;
        } catch {
          // The key is saved; the list can be asked for again with "Test the connection".
        }
        setStatus({
          kind: "ok",
          text: `${t("settings.ai.or.connected")} ${count ? t("settings.ai.or.pick") : ""}`.trim(),
        });
      } catch (e) {
        setStatus({ kind: "error", text: describeError(e, t) });
      }
    })();
    // Runs once per visit; `change` and `t` are stable enough for that, and a re-run would only find nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherMode, enabled]);

  async function connect() {
    if (!teacherMode) {
      setStatus({ kind: "error", text: describeError(new AppError("connectTeacherOnly", "teacher mode is off"), t) });
      return;
    }
    const verifier = createVerifier();
    const state = createState();
    savePending(window.sessionStorage, { verifier, state });
    const challenge = await challengeOf(verifier);
    window.location.assign(buildAuthUrl({ callbackUrl: callbackUrlFor(window.location.href), challenge, state, keyLabel: project.name }));
  }

  function disconnect() {
    change(forgetAccount);
    onModels(null);
    setStatus({ kind: "ok", text: t("settings.ai.or.disconnected") });
  }

  return { status, setStatus, connect, disconnect, connected: isOpenRouter(config) && !!config.apiKey, loadModels };
}

/** The honest words, shown once in the panel, before anything is connected. */
export function OpenRouterNotice() {
  const t = useT();
  return (
    <div className="rounded-xl border border-sun/60 p-3 text-sm" data-openrouter-notice>
      <p className="font-bold">{t("settings.ai.or.noticeTitle")}</p>
      <ul className="mt-1 list-disc space-y-1 ps-5">
        {(["account", "path", "private", "key", "quality"] as const).map((k) => (
          <li key={k}>{t(`settings.ai.or.notice.${k}`)}</li>
        ))}
      </ul>
    </div>
  );
}

/** The models the service returned, as it returned them: a filter and a list to pick from. No prices, no advice. */
export function ModelPicker({ models, current, onPick }: { models: string[]; current?: string; onPick: (id: string) => void }) {
  const t = useT();
  const [filter, setFilter] = useState("");
  const shown = models.filter((m) => m.toLowerCase().includes(filter.trim().toLowerCase()));
  if (models.length === 0) return <p className="text-sm text-muted">{t("settings.ai.or.noModels")}</p>;
  return (
    <div className="space-y-1" data-model-picker>
      <label className="block text-sm">
        <span className="font-bold">{t("settings.ai.or.models", { count: models.length })}</span>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("settings.ai.or.filter")} dir="ltr" className="cira-input mt-1 w-full px-3 py-2 font-mono text-sm" />
      </label>
      <select
        size={Math.min(8, Math.max(2, shown.length))}
        value={current && shown.includes(current) ? current : ""}
        onChange={(e) => e.target.value && onPick(e.target.value)}
        aria-label={t("settings.ai.or.models", { count: shown.length })}
        dir="ltr"
        className="cira-input w-full px-2 py-1 font-mono text-xs"
        data-model-select
      >
        {shown.slice(0, 300).map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ConnectButtons({ connected, onConnect, onDisconnect }: { connected: boolean; onConnect: () => void; onDisconnect: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {connected ? (
        <Button variant="ghost" onClick={onDisconnect} data-openrouter-disconnect>
          {t("settings.ai.or.disconnect")}
        </Button>
      ) : (
        <Button variant="secondary" onClick={onConnect} data-openrouter-connect>
          {t("settings.ai.or.connect")}
        </Button>
      )}
      <span className="text-sm text-muted" data-openrouter-state={connected ? "connected" : "none"}>
        {connected ? t("settings.ai.or.connected") : t("settings.ai.or.notConnected")}
      </span>
    </div>
  );
}
