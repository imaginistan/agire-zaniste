/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { project } from "@config/project";
import { ownIssuerPublicKey, trustedIssuers } from "@config/trusted-issuers";
import { PUBLIC_KEY_PATTERN, decodeDiplomaPayload, payloadFromFragment, verifyDiploma, type VerificationResult, type VerifyDeps } from "@/credentials/verify";
import { KokMark } from "@/components/kok/kok-mark";
import { AcademyVerify, type AcademySource } from "@/components/verify/academy-verify";
import { RecordVerify, type RecordSource } from "@/components/verify/record-verify";
import { Button, Card, Spinner } from "@/components/ui/primitives";
import { formatDate } from "@/i18n/format";
import { isTranslated } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";

const STATUS_STYLE: Record<VerificationResult["status"], string> = {
  valid: "border-success bg-success/10 text-success-ink",
  "foreign-issuer": "border-accent bg-accent/10",
  unsigned: "border-accent bg-accent/10",
  "invalid-signature": "border-danger bg-danger/10 text-danger-ink",
  "hash-mismatch": "border-danger bg-danger/10 text-danger-ink",
  "key-unavailable": "border-accent bg-accent/10",
};

const STATUS_KEY: Record<VerificationResult["status"], string> = {
  valid: "verify.valid",
  "foreign-issuer": "verify.foreignIssuer",
  unsigned: "verify.unsigned",
  "invalid-signature": "verify.invalidSignature",
  "hash-mismatch": "verify.hashMismatch",
  "key-unavailable": "verify.keyUnavailable",
};

const OWN_ISSUER_ID = `${project.issuerUrl}/.well-known/issuer.json`;

async function readKey(url: string, init: RequestInit, expectedId?: string): Promise<string | null> {
  const response = await fetch(url, init);
  if (!response.ok) return null;
  const data = (await response.json()) as { id?: string; publicKey?: string | null };
  if (expectedId && data.id !== expectedId) return null;
  return typeof data.publicKey === "string" && PUBLIC_KEY_PATTERN.test(data.publicKey) ? data.publicKey : null;
}

const verifyDeps: VerifyDeps = {
  ownIssuerId: OWN_ISSUER_ID,
  ownIssuerName: project.issuerName,
  // This origin's own profile (cached by the service worker for offline checks), never the URL the diploma names.
  ownPublicKey: async () => ownIssuerPublicKey ?? readKey("/.well-known/issuer.json", { credentials: "same-origin" }, OWN_ISSUER_ID),
  trusted: trustedIssuers,
  // An unknown issuer's key is fetched only to say whether its signature is intact; the result is never "valid".
  foreignPublicKey: async (issuerId) => {
    let url: URL;
    try {
      url = new URL(issuerId);
    } catch {
      return null;
    }
    if (url.protocol !== "https:") return null;
    return readKey(url.href, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  },
};

function issuerHost(issuerId: string): string {
  try {
    return new URL(issuerId).host;
  } catch {
    return "?";
  }
}

function subscribeHash(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
function readHashPayload(): string | null {
  return payloadFromFragment(window.location.hash);
}
/** An Academy micro-credential travels as "#a=…" (src/credentials/academy.ts) and has its own view. */
function readHashAcademy(): string | null {
  return new URLSearchParams(window.location.hash.replace(/^#/, "")).get("a");
}

/** A shared living record travels as "#r=…" (src/engine/record/selection.ts) and has its own view too. */
function readHashRecord(): string | null {
  return new URLSearchParams(window.location.hash.replace(/^#/, "")).get("r");
}

/** A chosen file is a living record when it says so; anything else is tried as an Academy credential. */
function isRecordFile(json: string): boolean {
  try {
    const value = JSON.parse(json) as { type?: unknown } | null;
    return !!value && typeof value === "object" && value.type === "agire-record";
  } catch {
    return false;
  }
}

/** Reads the diploma payload from the URL fragment (never sent to a server) and verifies it. */
export function VerifyView() {
  const { t, locale } = useI18n();
  const fromHash = useSyncExternalStore(subscribeHash, readHashPayload, () => null);
  const [pasted, setPasted] = useState<string | null>(null);
  const encoded = pasted ?? fromHash;
  const [outcome, setOutcome] = useState<{ encoded: string; result: VerificationResult | null; failed: boolean } | null>(null);
  const [link, setLink] = useState("");
  const academyHash = useSyncExternalStore(subscribeHash, readHashAcademy, () => null);
  const [academyFile, setAcademyFile] = useState<AcademySource | null>(null);
  const academyFromHash = useMemo<AcademySource | null>(() => (academyHash ? { encoded: academyHash } : null), [academyHash]);
  const academy = academyFile ?? academyFromHash;
  const recordHash = useSyncExternalStore(subscribeHash, readHashRecord, () => null);
  const [recordFile, setRecordFile] = useState<RecordSource | null>(null);
  const recordFromHash = useMemo<RecordSource | null>(() => (recordHash ? { encoded: recordHash } : null), [recordHash]);
  const record = recordFile ?? recordFromHash;

  useEffect(() => {
    if (!encoded) return;
    let active = true;
    decodeDiplomaPayload(encoded)
      .then((payload) => verifyDiploma(payload, verifyDeps))
      .then((result) => active && setOutcome({ encoded, result, failed: false }))
      .catch(() => active && setOutcome({ encoded, result: null, failed: true }));
    return () => {
      active = false;
    };
  }, [encoded]);

  const current = outcome?.encoded === encoded ? outcome : null;
  const state: "idle" | "checking" | "done" | "error" = !encoded ? "idle" : !current ? "checking" : current.failed ? "error" : "done";
  const result = current?.result ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <KokMark className="h-24 w-16" />
        <div>
          <p className="font-bold">{project.name}</p>
          <h1 className="text-2xl font-extrabold">{t((academy || record) && isTranslated(locale, "verify.titleRecord") ? "verify.titleRecord" : "verify.title")}</h1>
        </div>
      </div>

      {academy ? <AcademyVerify source={academy} /> : null}
      {record ? <RecordVerify source={record} /> : null}

      {state === "checking" ? <Spinner label={t("verify.checking")} /> : null}

      {state === "done" && result ? (
        <Card className={`border-2 ${STATUS_STYLE[result.status]}`}>
          <p className="text-lg font-bold">{t(STATUS_KEY[result.status])}</p>
          <dl className="mt-4 grid gap-2 text-foreground sm:grid-cols-2">
            <dt className="text-sm text-muted">{t("verify.learner")}</dt>
            <dd className="font-semibold">{result.learnerName}</dd>
            <dt className="text-sm text-muted">{t("diploma.curriculum")}</dt>
            <dd>{result.credential.credentialSubject.achievement.name}</dd>
            <dt className="text-sm text-muted">{t("verify.issuer")}</dt>
            <dd data-issuer-trusted={result.issuerName ? "yes" : "no"}>
              {result.issuerName ?? t("verify.issuerUnconfirmed", { host: issuerHost(result.credential.issuer.id) })}
            </dd>
            <dt className="text-sm text-muted">{t("verify.issued")}</dt>
            <dd>{formatDate(result.credential.validFrom, locale)}</dd>
            <dt className="text-sm text-muted">{t("verify.id")}</dt>
            <dd className="ltr-only break-all font-mono text-sm">{result.credential.id}</dd>
          </dl>
        </Card>
      ) : null}

      {!academy && !record && (state === "idle" || state === "error") ? (
        <Card>
          <p className="text-muted">{t("verify.noData")}</p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const next = payloadFromFragment(link.includes("#") ? link.slice(link.indexOf("#")) : `#c=${link.trim()}`);
              if (next) setPasted(next);
            }}
          >
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={t("verify.pasteLink")} className="ltr-only flex-1 rounded-xl border border-border bg-background px-3 py-2" />
            <Button type="submit">{t("verify.title")}</Button>
          </form>
          <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-4 font-bold">
            {/* The file may be a living record either way; the label names it only where the record is translated. */}
            {t(isTranslated(locale, "record.") ? "record.verify.openFile" : "academy.verify.openFile")}
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              data-academy-file
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void file.text().then((json) => (isRecordFile(json) ? setRecordFile({ json }) : setAcademyFile({ json })));
              }}
            />
          </label>
        </Card>
      ) : null}
    </div>
  );
}
