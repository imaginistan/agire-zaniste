/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { GamePlayer } from "@/components/games/game-player";
import { Button } from "@/components/ui/primitives";
import { getLanguage } from "@/content/registry";
import type { Lesson } from "@/content/schema/lesson.schema";
import { collectSavedLessons, keepPackage, listReceived, makePackage, passOnPackage, readReceivedLesson, type ReceivedPackage } from "@/lib/agir/hearth-store";
import { packageDigest } from "@/lib/agir/manifest";
import { isSound, openAgir } from "@/lib/agir/pack";
import { cachePageWithAssets, isCacheSupported } from "@/lib/storage/offline-store";
import { saveBlob } from "@/lib/storage/save-blob";
import { useI18n } from "@/i18n/provider";
import { KokMark } from "@/components/kok/kok-mark";
import { LightSignature } from "@/components/art/light-signature";
import { CreditRefusal } from "@/components/attribution/credit-refusal";
import { CreditedLesson } from "@/components/attribution/credited-player";

/**
 * Çira (a lamp): the community unit of the Çira design language. Here light (an Agir package) is
 * taken from another phone and given to the next; one lamp lights another and loses nothing.
 * A package that arrives intact lights the lamp and shows its light signature; a damaged one
 * leaves it dark and says so. Everything happens on the device. The storage keys and the Agir
 * package format keep their earlier names (lib/agir/hearth-store.ts), so lamps on phones survive.
 */

type Arrival = { state: "lit"; received: ReceivedPackage } | { state: "cold"; reason: "damaged" | "not-package" };
type Outgoing = { digest: string; zip: Uint8Array; shared: boolean };


/** Hands the package to the phone's share sheet when it accepts the file, otherwise saves it. */
async function handOver(zip: Uint8Array, digest: string): Promise<boolean> {
  const name = `agir-${digest.slice(0, 8)}.zip`;
  const blob = new Blob([zip as BlobPart], { type: "application/zip" });
  const file = new File([blob], name, { type: "application/zip" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch {
      // The person closed the share sheet, or the phone refused the file: fall through to saving.
    }
  }
  saveBlob(blob, name);
  return false;
}

export function Cira() {
  const { t, locale } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [received, setReceived] = useState<ReceivedPackage[]>([]);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [playing, setPlaying] = useState<Lesson | null>(null);

  useEffect(() => {
    void listReceived().then(setReceived);
    void collectSavedLessons().then((files) => setSavedCount([...files.keys()].filter((p) => p.startsWith("content/lessons/")).length));
    // Keep this screen openable with no network: a lamp that needs the internet is no lamp.
    if (isCacheSupported() && navigator.onLine) void cachePageWithAssets(`/${locale}/cira`).catch(() => undefined);
  }, [locale]);

  async function take(file: File) {
    setBusy(true);
    setOutgoing(null);
    try {
      const zipBytes = new Uint8Array(await file.arrayBuffer());
      const result = await openAgir(zipBytes);
      if (!result.ok) setArrival({ state: "cold", reason: "not-package" });
      else if (!isSound(result)) setArrival({ state: "cold", reason: "damaged" });
      else {
        const kept = await keepPackage(result, zipBytes);
        setArrival({ state: "lit", received: kept });
        setReceived(await listReceived());
      }
    } catch {
      setArrival({ state: "cold", reason: "damaged" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function give() {
    setBusy(true);
    setArrival(null);
    try {
      const files = await collectSavedLessons();
      const count = [...files.keys()].filter((p) => p.startsWith("content/lessons/")).length;
      if (count === 0) return;
      const { zip, envelope } = await makePackage(files, { [locale]: t("cira.giveCount", { count }) });
      const digest = await packageDigest(envelope.manifest);
      setOutgoing({ digest, zip, shared: await handOver(zip, digest) });
    } finally {
      setBusy(false);
    }
  }

  async function passOn(digest: string) {
    setBusy(true);
    try {
      const next = await passOnPackage(digest);
      if (next) setOutgoing({ digest: next.digest, zip: next.zip, shared: await handOver(next.zip, next.digest) });
    } finally {
      setBusy(false);
    }
  }

  async function play(digest: string, path: string) {
    const lesson = await readReceivedLesson(digest, path);
    if (lesson) setPlaying(lesson);
    else setArrival({ state: "cold", reason: "damaged" });
  }

  const language = playing ? getLanguage(playing.language) : undefined;
  if (playing && language)
    return (
      <CreditedLesson lesson={playing}>
        <GamePlayer lesson={playing} language={language} backHref={`/${locale}/cira`} />
      </CreditedLesson>
    );

  const lit = arrival?.state === "lit" || outgoing !== null;
  const seal = arrival?.state === "lit" ? arrival.received.digest : outgoing?.digest;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-extrabold font-display">{t("cira.title")}</h1>
      <p className="mt-1 text-muted">{t("cira.intro")}</p>

      <div className="my-6 flex flex-col items-center gap-3" aria-live="polite" data-cira={lit ? "lit" : arrival ? "cold" : "waiting"}>
        <KokMark className={`h-32 w-24 ${lit ? "" : "opacity-30 grayscale"}`} />
        {arrival?.state === "lit" ? <p className="text-center text-lg font-bold">{t("cira.lit", { count: arrival.received.lessons.length })}</p> : null}
        {arrival?.state === "cold" ? <p className="text-center text-lg font-bold text-danger-ink">{t(arrival.reason === "damaged" ? "cira.cold" : "cira.notPackage")}</p> : null}
        {outgoing ? <p className="text-center text-lg font-bold">{t(outgoing.shared ? "cira.given" : "cira.ready")}</p> : null}
        {seal ? (
          <>
            <LightSignature digest={seal} label={t("cira.seal")} className="w-40" />
            <p className="text-center text-sm text-muted">{t("cira.compare")}</p>
          </>
        ) : null}
        {arrival?.state === "lit" ? <p className="text-center text-sm text-muted">{t("cira.hops", { count: arrival.received.hops })}</p> : null}
        {outgoing && !outgoing.shared ? (
          <Button variant="ghost" onClick={() => saveBlob(new Blob([outgoing.zip as BlobPart], { type: "application/zip" }), `agir-${outgoing.digest.slice(0, 8)}.zip`)}>
            {t("cira.download")}
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Button className="min-h-16 text-lg" disabled={busy} onClick={() => input.current?.click()}>
          {t("cira.take")}
        </Button>
        <Button className="min-h-16 text-lg" variant="secondary" disabled={busy || !savedCount} onClick={() => void give()}>
          {t("cira.give")}
        </Button>
      </div>
      <input ref={input} type="file" accept=".zip,application/zip" className="sr-only" aria-label={t("cira.take")} onChange={(e) => (e.target.files?.[0] ? void take(e.target.files[0]) : undefined)} />
      <p className="mt-2 text-sm text-muted">{busy ? t("cira.working") : savedCount ? t("cira.giveCount", { count: savedCount }) : t("cira.giveEmpty")}</p>

      <h2 className="mb-2 mt-8 text-sm font-bold uppercase tracking-widest text-muted">{t("cira.received")}</h2>
      {received.length === 0 ? <p className="text-muted">{t("cira.none")}</p> : null}
      <ul className="grid gap-4">
        {received.map((pack) => (
          <li key={pack.digest} className="cira-card p-4">
            <div className="flex items-start gap-3">
              <LightSignature digest={pack.digest} className="w-20 shrink-0" />
              <p className="min-w-0 flex-1 text-sm text-muted">
                {t("cira.from", { name: pack.penName })} · {t(pack.signature === "valid" ? "cira.signed" : "cira.unsigned")}
                {/* A pen name proves nothing; the key's fingerprint shows which hand signed. */}
                {pack.signature === "valid" && pack.signerFingerprint ? (
                  <code className="ms-1 font-mono text-xs" dir="ltr" data-signer>
                    {pack.signerFingerprint}
                  </code>
                ) : null}
                <br />
                {t("cira.hops", { count: pack.hops })}
              </p>
            </div>
            <ul className="mt-3 grid gap-2">
              {pack.lessons.map((lesson) => (
                <li key={lesson.path} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate font-bold" dir="auto">
                    {lesson.title}
                  </span>
                  <Button variant="success" className="min-h-12" onClick={() => void play(pack.digest, lesson.path)}>
                    {t("cira.play")}
                  </Button>
                </li>
              ))}
            </ul>
            {pack.refused?.map((r) => (
              <div key={r.path} className="mt-3">
                <CreditRefusal codes={r.codes} title={r.path.split("/").pop()?.replace(/\.json$/, "")} />
              </div>
            ))}
            <Button variant="ghost" className="mt-3 min-h-12 w-full" disabled={busy} onClick={() => void passOn(pack.digest)}>
              {t("cira.passOn")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
