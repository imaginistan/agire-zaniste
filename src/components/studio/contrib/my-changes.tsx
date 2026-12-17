/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/art/icon";
import { ContributionSummary } from "@/components/studio/contrib/proposal-view";
import { ReviewPackage } from "@/components/studio/contrib/review-package";
import { shippedCurriculum, shippedLesson } from "@/components/studio/contrib/use-school";
import { Button } from "@/components/ui/primitives";
import type { Curriculum, Lesson } from "@/content/schema/lesson.schema";
import { useOverlay } from "@/content/use-overlay";
import { lessonKey, targetOf } from "@/engine/contrib/apply";
import type { Contribution } from "@/engine/contrib/schema";
import { useSettings } from "@/hooks/use-settings";
import { teacherCollectiveName } from "@/i18n/project-text";
import { useLocale, useT } from "@/i18n/provider";
import { codeFromStatus, describeError, messageForCode } from "@/lib/errors";
import { openContributionPackage, packContributions, type OpenedContributions } from "@/lib/contrib/package";
import { contributionPullRequest } from "@/lib/contrib/pull-request";
import { deviceAgirKey, loadLog, onContributionsChanged, undoContribution } from "@/lib/storage/contrib-store";
import { saveBlob } from "@/lib/storage/save-blob";
import type { LogEntry } from "@/engine/contrib/log";
import { studioHeaders, type StudioStatus } from "@/lib/studio/protocol";

type SendState = { kind: "idle" } | { kind: "busy" } | { kind: "done"; prUrl: string } | { kind: "closed" } | { kind: "error"; message: string };

/** The shipped lessons and curricula a set of contributions touches, read for the file download. */
async function shippedFor(contributions: readonly Contribution[]) {
  const lessons = new Map<string, Lesson>();
  const curricula = new Map<string, Curriculum>();
  for (const c of contributions) {
    const target = targetOf(c);
    if (target && c.kind !== "lesson-new") {
      const lesson = await shippedLesson(target.language, target.lessonId);
      if (lesson) lessons.set(lessonKey(target.language, target.lessonId), lesson);
    }
    const language = c.kind === "curriculum" ? c.language : c.kind === "lesson-new" ? c.lesson.language : null;
    if (language && !curricula.has(language)) {
      const curriculum = await shippedCurriculum(language);
      if (curriculum) curricula.set(language, curriculum);
    }
  }
  return { lessons, curricula };
}

/**
 * Everything the teacher kept, newest last: undo for each, and the two ways to hand it on —
 * "give to another teacher" (a signed package, phone to phone) and "send to the school" (one pull
 * request when this school's server allows it; otherwise the same files to download). Also the
 * door for a package another teacher gave: its contributions are reviewed one by one.
 */
export function MyChanges({ status, studioCode }: { status: StudioStatus | null; studioCode?: string }) {
  const t = useT();
  const locale = useLocale();
  const overlay = useOverlay();
  const { settings, update } = useSettings();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [unselected, setUnselected] = useState<Set<string>>(new Set());
  const [send, setSend] = useState<SendState>({ kind: "idle" });
  const [accepted, setAccepted] = useState(false);
  const [permanent, setPermanent] = useState(false);
  const [opened, setOpened] = useState<Extract<OpenedContributions, { ok: true }> | null>(null);
  const [openProblem, setOpenProblem] = useState<string | null>(null);
  const [given, setGiven] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const read = () => void loadLog().then((log) => setEntries(log.entries.filter((e) => e.state === "kept")));
    read();
    return onContributionsChanged(read);
  }, []);

  const selected = entries.filter((e) => !unselected.has(e.contribution.id)).map((e) => e.contribution);
  const collective = !!settings?.contribCollective;
  const canPublish = status?.studio === "open" && status.github;

  async function give() {
    const key = await deviceAgirKey();
    const penName = collective ? teacherCollectiveName(t) : settings?.contributorName?.trim() || t("studio.defaultTeacher");
    const { zip, envelope } = await packContributions(selected, { title: { [locale]: t("contrib.give.packageTitle", { count: selected.length }) }, author: { penName: penName.slice(0, 80) }, privateKey: key.privateKey });
    saveBlob(new Blob([zip as BlobPart], { type: "application/zip" }), `agir-contributions-${envelope.manifest.files[0].sha256.slice(0, 8)}.zip`);
    setGiven(true);
  }

  async function downloadFiles() {
    const { lessons, curricula } = await shippedFor(selected);
    const pr = contributionPullRequest({ contributions: selected, loadLesson: (l, id) => lessons.get(lessonKey(l, id)) ?? null, loadCurriculum: (l) => curricula.get(l) ?? null });
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const [path, base64] of Object.entries(pr.files)) zip.file(path, base64, { base64: true });
    zip.file("PULL_REQUEST.md", `# ${pr.title}\n\n${pr.body}\n${pr.problems.length ? `\n## Could not be applied here\n\n${pr.problems.map((p) => `- ${p}`).join("\n")}\n` : ""}`);
    saveBlob(await zip.generateAsync({ type: "blob" }), "contributions.zip");
  }

  async function publish() {
    setSend({ kind: "busy" });
    try {
      const response = await fetch("/api/studio/publish-contributions", {
        method: "POST",
        headers: studioHeaders(studioCode),
        body: JSON.stringify({ contributions: selected, website: "", permanenceConsent: permanent, contributionStatement: accepted }),
      });
      const data = (await response.json().catch(() => ({}))) as { prUrl?: string; fallback?: string };
      if (response.ok && data.prUrl) setSend({ kind: "done", prUrl: data.prUrl });
      else if (data.fallback || response.status === 401 || response.status === 503) setSend({ kind: "closed" });
      else setSend({ kind: "error", message: messageForCode(codeFromStatus(response.status), t) });
    } catch (e) {
      setSend({ kind: "error", message: describeError(e, t) });
    }
  }

  async function receive(file: File) {
    setOpenProblem(null);
    const result = await openContributionPackage(new Uint8Array(await file.arrayBuffer()));
    if (result.ok) setOpened(result);
    else setOpenProblem(t(`contrib.receive.${result.reason}`));
  }

  if (opened) return <ReviewPackage opened={opened} onClose={() => setOpened(null)} />;

  return (
    <section data-my-changes aria-labelledby="my-changes-title" className="cira-card space-y-3 rounded-card p-3">
      <h3 id="my-changes-title" className="flex items-center gap-2 font-bold">
        <Icon name="pencil" size={22} /> {t("contrib.mine.title", { count: entries.length })}
      </h3>
      {entries.length === 0 ? <p className="text-sm text-muted">{t("contrib.mine.empty")}</p> : null}
      <ul className="space-y-2">
        {entries.map((e) => (
          <li key={e.contribution.id} data-kept-item={e.contribution.kind} className="flex items-start gap-2 rounded-xl border border-border p-2">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5"
              checked={!unselected.has(e.contribution.id)}
              aria-label={t("contrib.mine.select")}
              onChange={() =>
                setUnselected((s) => {
                  const next = new Set(s);
                  if (next.has(e.contribution.id)) next.delete(e.contribution.id);
                  else next.add(e.contribution.id);
                  return next;
                })
              }
            />
            <div className="min-w-0 flex-1">
              <ContributionSummary contribution={e.contribution} />
              {e.origin === "received" ? <p className="text-xs text-muted">{t("contrib.mine.received")}</p> : null}
            </div>
            <Button variant="ghost" className="!px-3 !py-2" onClick={() => void undoContribution(e.contribution.id)} aria-label={t("contrib.undoOne")}>
              <Icon name="again" size={18} /> {t("contrib.undo")}
            </Button>
          </li>
        ))}
      </ul>
      {overlay.kept.length > 0 ? (
        <button type="button" className="text-sm underline" onClick={() => overlay.setView(overlay.view === "mine" ? "shipped" : "mine")}>
          {overlay.view === "mine" ? t("contrib.mark.showShipped") : t("contrib.mark.showMine")}
        </button>
      ) : null}

      {entries.length > 0 ? (
        <div className="space-y-3 border-t border-border pt-3">
          <fieldset className="space-y-1">
            <legend className="text-sm font-bold">{t("contrib.sign.title")}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="contrib-sign" checked={!collective} onChange={() => void update({ contribCollective: false })} className="h-5 w-5" />
              {t("contrib.sign.penName", { name: settings?.contributorName?.trim() || t("studio.defaultTeacher") })}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="contrib-sign" checked={collective} onChange={() => void update({ contribCollective: true })} className="h-5 w-5" />
              {t("contrib.sign.collective", { collective: teacherCollectiveName(t) })}
            </label>
          </fieldset>
          <div className="space-y-1">
            <Button data-action="give" variant="secondary" disabled={selected.length === 0} onClick={() => void give()}>
              <Icon name="share" size={20} /> {t("contrib.give.button", { count: selected.length })}
            </Button>
            <p className="text-xs text-muted">{given ? t("contrib.give.done") : t("contrib.give.hint")}</p>
          </div>
          <div className="space-y-2" data-send={canPublish ? "open" : "closed"}>
            <p className="text-sm font-bold">{t("contrib.send.title")}</p>
            {canPublish && send.kind !== "closed" ? (
              <>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 h-5 w-5" />
                  <span>{t("contrib.send.license")}</span>
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} className="mt-1 h-5 w-5" />
                  <span>{t("contrib.send.permanent")}</span>
                </label>
                <Button data-action="send" disabled={!accepted || !permanent || selected.length === 0 || send.kind === "busy"} onClick={() => void publish()}>
                  <Icon name="send" size={20} className="flip-rtl" /> {send.kind === "busy" ? t("studio.publishing") : t("contrib.send.button", { count: selected.length })}
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm text-muted">{t("contrib.send.closed")}</p>
                <Button data-action="download" variant="ghost" disabled={selected.length === 0} onClick={() => void downloadFiles()}>
                  <Icon name="download" size={20} /> {t("contrib.send.download")}
                </Button>
              </>
            )}
            {send.kind === "done" ? (
              <p className="flex items-center gap-2 rounded-xl bg-success/10 p-3 text-success-ink">
                <Icon name="check" size={20} /> {t("contrib.send.done")}{" "}
                <a href={send.prUrl} target="_blank" rel="noreferrer" className="underline">
                  {t("studio.openPr")}
                </a>
              </p>
            ) : null}
            {send.kind === "error" ? <p className="text-danger-ink">{t("studio.error", { message: send.message })}</p> : null}
          </div>
        </div>
      ) : null}

      <div className="space-y-1 border-t border-border pt-3">
        <Button data-action="receive" variant="ghost" onClick={() => fileInput.current?.click()}>
          <Icon name="inbox" size={20} /> {t("contrib.receive.button")}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/zip,.zip"
          className="hidden"
          aria-label={t("contrib.receive.button")}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void receive(f);
            e.target.value = "";
          }}
        />
        {openProblem ? <p className="text-sm text-danger-ink">{openProblem}</p> : null}
      </div>
    </section>
  );
}
