/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/art/icon";
import { StepPicture, stepTextAttrs } from "@/components/path/step-visual";
import { Button } from "@/components/ui/primitives";
import { getLanguage } from "@/content/registry";
import { PATH_LIMITS, pathFromFile, stepResolver, type GuidedPath, type PathCatalogue } from "@/engine/guided-path";
import { pathFileFromHash } from "@/engine/path-link";
import { useGuidedPaths } from "@/hooks/use-guided-paths";
import { useLocale, useT } from "@/i18n/provider";

type Opened = { state: "reading" } | { state: "none" } | { state: "path"; path: GuidedPath };

/**
 * /path/open#p=…: a learning path that came in a link. The link is untrusted, so the page shows a
 * preview and the person decides. The fragment is removed from the address bar before anything
 * else, the path is checked with the same schema as a path file, and every word of it is shown as
 * plain text. Nothing is saved until "Add this path"; nothing is sent anywhere.
 */
export function PathOpen({ catalogue }: { catalogue: PathCatalogue }) {
  const t = useT();
  const locale = useLocale();
  const [opened, setOpened] = useState<Opened>({ state: "reading" });

  useEffect(() => {
    const read = () => {
      const hash = window.location.hash;
      if (!hash) {
        // The page opened by its plain address: there is nothing to show, and a preview stays.
        setOpened((now) => (now.state === "reading" ? { state: "none" } : now));
        return;
      }
      // Out of the address bar and the history entry first, whatever the link holds.
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      const result = pathFileFromHash(hash);
      const path = result.ok ? pathFromFile(result.file, Date.now()) : undefined;
      setOpened(path ? { state: "path", path } : { state: "none" });
    };
    read();
    // A second link pasted while the page is open changes only the fragment.
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (opened.state === "reading") {
    return (
      <p className="text-muted" aria-busy="true">
        {t("common.loading")}
      </p>
    );
  }
  if (opened.state === "none") {
    return (
      <div className="kok-path mx-auto max-w-xl" data-path-open-bad>
        <h1 className="kok-path-h1">{t("path.open.bad.title")}</h1>
        <p className="text-muted mt-2">{t("path.open.bad.body")}</p>
        <p className="mt-4">
          <Link href={`/${locale}/path`} className="kok-action" data-path-open-back>
            <Icon name="back" size={20} /> {t("path.all")}
          </Link>
        </p>
      </div>
    );
  }
  return <Preview draft={opened.path} catalogue={catalogue} />;
}

function Preview({ draft, catalogue }: { draft: GuidedPath; catalogue: PathCatalogue }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { paths, save } = useGuidedPaths();
  const resolve = useMemo(() => stepResolver(catalogue), [catalogue]);
  const [busy, setBusy] = useState(false);
  const adding = useRef(false);
  const language = getLanguage(draft.language);
  const views = draft.steps.map((step) => ({ step, view: resolve(step) }));
  const available = views.filter((v) => v.view.found).map((v) => v.step);
  const missing = views.length - available.length;
  const full = paths !== null && paths.length >= PATH_LIMITS.paths;
  const canAdd = available.length > 0 && !full && paths !== null;

  async function add() {
    if (!canAdd || adding.current) return;
    adding.current = true;
    setBusy(true);
    try {
      await save({ ...draft, steps: available });
      router.push(`/${locale}/path/${draft.id}`);
    } finally {
      adding.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="kok-path mx-auto max-w-xl" data-path-open-preview>
      <p className="text-muted">{t("path.open.lead")}</p>
      <h1 className="kok-path-h1 mt-2" dir="auto" data-path-open-title>
        {draft.title}
      </h1>
      <p className="kok-row-sub mt-1">
        {t("path.language")}:{" "}
        {language ? (
          <span lang={language.bcp47} dir={language.dir}>
            {language.name}
          </span>
        ) : (
          <span dir="ltr">{draft.language}</span>
        )}
      </p>

      <h2 className="kok-sec-h mt-6">{t("path.steps")}</h2>
      {views.length === 0 ? (
        <p className="text-muted">{t("path.open.noSteps")}</p>
      ) : (
        <ol className="kok-rows" aria-label={t("path.steps")} data-path-open-steps>
          {views.map(({ step, view }, index) => (
            <li key={step.id} data-step={step.kind} data-available={view.found ? "true" : "false"}>
              <div className="kok-step-row">
                <span className="kok-step-pic">
                  <StepPicture step={step} view={view} size="small" />
                </span>
                <span className="kok-row-t">
                  <span className="kok-row-sub">
                    {index + 1}. {t(`path.kind.${step.kind}`)}
                  </span>
                  <span className="kok-row-h" {...stepTextAttrs(step)}>
                    {view.title}
                  </span>
                  {view.found ? null : <span className="kok-row-note">{t("path.missing")}</span>}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}

      {views.length > 0 && available.length === 0 ? (
        <p className="mt-4" role="status" data-path-open-none>
          {t("path.open.noneAvailable")}
        </p>
      ) : missing > 0 ? (
        <p className="mt-4" role="status" data-path-open-some>
          {t("path.open.someMissing", { count: missing })}
        </p>
      ) : null}
      {full && available.length > 0 ? (
        <p className="mt-4" role="status" data-path-open-full>
          {t("path.open.full", { max: PATH_LIMITS.paths })}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        {canAdd ? (
          <Button className="min-h-12" onClick={() => void add()} disabled={busy} data-path-open-add>
            <Icon name="plus" size={20} /> {t("path.open.add")}
          </Button>
        ) : null}
        <Link href={`/${locale}/path`} className="kok-path-back" data-path-open-back>
          {t("path.open.notNow")}
        </Link>
      </div>
    </div>
  );
}
