/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useState } from "react";
import { ensureTeacherIdentity } from "@/lib/storage/progress-store";
import { ATTRIBUTIONS, type Attribution, type Lesson } from "@/content/schema/lesson.schema";
import { Button } from "@/components/ui/primitives";
import { Icon } from "@/components/art/icon";
import { teacherCollectiveName } from "@/i18n/project-text";
import { useT } from "@/i18n/provider";
import { codeFromStatus, describeError, messageForCode } from "@/lib/errors";
import { packageLesson, pullRequestBody, withAttribution } from "@/lib/github/package-lesson";
import { studioHeaders } from "@/lib/studio/protocol";

type PublishState =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "done"; prUrl: string }
  | { kind: "zip" }
  | { kind: "error"; message: string };

/** "Approve and publish": opens a PR through the server, or falls back to a downloadable zip. */
export function PublishSection({
  lesson,
  contributorName,
  onContributorName,
  githubConfigured,
  studioCode,
}: {
  lesson: Lesson;
  contributorName: string;
  onContributorName: (name: string) => void;
  githubConfigured: boolean;
  studioCode?: string;
}) {
  const t = useT();
  const collectiveName = teacherCollectiveName(t);
  const [accepted, setAccepted] = useState(false);
  const [permanent, setPermanent] = useState(false);
  const [attribution, setAttribution] = useState<Attribution>(lesson.contributor.attribution ?? "name");
  const [orcid, setOrcid] = useState(lesson.contributor.orcid ?? "");
  const [state, setState] = useState<PublishState>({ kind: "idle" });
  const [identity, setIdentity] = useState<{ teacherId: string; teacherKey: string } | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    ensureTeacherIdentity()
      .then(setIdentity)
      .catch(() => undefined);
  }, []);
  const orcidOk = orcid.trim() === "" || /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcid.trim());
  const nameOk = attribution === "collective" || contributorName.trim().length > 1;
  const ready = accepted && permanent && nameOk && orcidOk;
  const withContributor: Lesson = withAttribution({
    ...lesson,
    contributor: {
      ...lesson.contributor,
      name: contributorName.trim() || lesson.contributor.name,
      attribution,
      orcid: attribution === "name" && orcid.trim() ? orcid.trim() : undefined,
      teacherId: identity?.teacherId,
    },
  });

  async function publish() {
    setState({ kind: "busy" });
    try {
      const response = await fetch("/api/studio/publish", {
        method: "POST",
        headers: studioHeaders(studioCode),
        body: JSON.stringify({ lesson: withContributor, website: "", permanenceConsent: permanent, contributionStatement: accepted }),
      });
      const data = (await response.json().catch(() => ({}))) as { prUrl?: string; fallback?: string };
      if (response.ok && data.prUrl) setState({ kind: "done", prUrl: data.prUrl });
      else if (data.fallback === "zip" || data.fallback === "offline" || response.status === 401) setState({ kind: "zip" });
      else setState({ kind: "error", message: messageForCode(codeFromStatus(response.status), t) });
    } catch (e) {
      setState({ kind: "error", message: describeError(e, t) });
    }
  }

  async function downloadZip() {
    const { default: JSZip } = await import("jszip");
    const pkg = packageLesson(withContributor);
    const zip = new JSZip();
    for (const [filePath, base64] of Object.entries(pkg.files)) zip.file(filePath, base64, { base64: true });
    zip.file(
      "HOW_TO_PUBLISH.md",
      [
        "# How to publish this lesson",
        "",
        "1. Fork the project repository on GitHub and clone it.",
        "2. Copy the `content/` folder from this archive into the repository root (merge folders).",
        "3. Run `npm run validate:content` to check the lesson.",
        "4. Commit, push, and open a pull request with the text below.",
        "",
        "---",
        "",
        pullRequestBody(pkg.lesson, Object.keys(pkg.files).filter((f) => f.startsWith("content/audio/")).length),
      ].join("\n"),
    );
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pkg.lesson.language}-${pkg.lesson.id}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="cira-card space-y-3 rounded-card p-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{t("studio.attribution.title")}</legend>
        {ATTRIBUTIONS.map((a) => (
          <label key={a} className={`cira-tile flex cursor-pointer items-start gap-2 rounded-lg p-2 text-sm ${attribution === a ? "is-selected" : ""}`}>
            <input type="radio" name="attribution" value={a} checked={attribution === a} onChange={() => setAttribution(a)} className="mt-1 h-5 w-5" />
            <span>
              <span className="block font-bold">{t(`studio.attribution.${a}`)}</span>
              <span className="block text-muted">{t(`studio.attribution.${a}Hint`, { collective: collectiveName })}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {attribution !== "collective" ? (
        <label className="block">
          <span className="text-sm font-semibold">{attribution === "pseudonym" ? t("studio.attribution.pseudonymLabel") : t("studio.contributorName")}</span>
          <input
            value={contributorName}
            onChange={(e) => onContributorName(e.target.value)}
            className="cira-input mt-1 w-full px-3 py-2"
            autoComplete={attribution === "name" ? "name" : "off"}
          />
        </label>
      ) : null}
      {attribution !== "collective" && identity ? (
        <div className="console rounded-lg p-3 text-sm">
          <p>
            {t("studio.teacherId.label")}{" "}
            <code className="rounded bg-secondary/10 px-1.5 py-0.5 font-mono font-bold text-secondary-ink" dir="ltr">
              {identity.teacherId}
            </code>
          </p>
          <p className="mt-1 text-muted">{t("studio.teacherId.hint")}</p>
          <details className="mt-2">
            <summary className="cursor-pointer font-bold">{t("studio.teacherId.keyTitle")}</summary>
            <p className="mt-1 text-muted">{t("studio.teacherId.keyHint")}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="select-all rounded bg-background px-2 py-1 font-mono" dir="ltr">
                {identity.teacherKey}
              </code>
              <Button
                variant="ghost"
                onClick={() => {
                  void navigator.clipboard?.writeText(identity.teacherKey).then(() => setCopied(true));
                }}
              >
                {copied ? <Icon name="check" size={18} /> : t("studio.teacherId.copy")}
              </Button>
            </div>
          </details>
        </div>
      ) : null}
      {attribution === "name" ? (
        <label className="block">
          <span className="text-sm font-semibold">{t("studio.attribution.orcid")}</span>
          <input
            value={orcid}
            onChange={(e) => setOrcid(e.target.value)}
            placeholder="0000-0002-1825-0097"
            inputMode="numeric"
            dir="ltr"
            className={`cira-input mt-1 w-full px-3 py-2 ${orcidOk ? "" : "!border-[var(--neon-red)]"}`}
          />
        </label>
      ) : null}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 h-5 w-5" />
        <span>{t("studio.acceptLicense")}</span>
      </label>
      <label className="flex items-start gap-2 rounded-lg border border-[rgb(255_201_60/0.45)] bg-[var(--panel-2)] p-2 text-sm">
        <input type="checkbox" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} className="mt-1 h-5 w-5" />
        <span>
          <span className="block font-bold">{t("studio.permanence.title")}</span>
          {t("studio.permanence.body", {
            who: attribution === "collective" ? collectiveName : contributorName.trim() || "…",
          })}
        </span>
      </label>
      {state.kind === "done" ? (
        <p className="rounded-xl bg-success/10 p-3 text-success-ink">
          <Icon name="check" size={18} className="inline align-text-bottom" /> {t("studio.published")}{" "}
          <a href={state.prUrl} target="_blank" rel="noreferrer" className="underline">
            {t("studio.openPr")}
          </a>
        </p>
      ) : null}
      {state.kind === "error" ? <p className="text-danger-ink">{t("studio.error", { message: state.message })}</p> : null}
      {!githubConfigured || state.kind === "zip" ? (
        <div className="space-y-2">
          <p className="text-sm text-muted">{t("studio.zipHint")}</p>
          <Button variant="secondary" disabled={!ready} onClick={() => void downloadZip()}>
            <Icon name="download" size={18} /> {t("studio.downloadZip")}
          </Button>
        </div>
      ) : (
        <Button disabled={!ready || state.kind === "busy"} onClick={() => void publish()} className="touch-xl w-full text-lg">
          {state.kind === "busy" ? t("studio.publishing") : t("studio.publish")}
        </Button>
      )}
    </div>
  );
}
