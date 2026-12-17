/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import { ensureTeacherIdentity, updateSettings } from "@/lib/storage/progress-store";
import { normalizeTeacherKey, teacherIdFromKey } from "@/lib/teacher-id";

/** Settings card: see, copy or restore the secret key behind the anonymous teacher id. */
export function TeacherIdentityCard({ locale }: { locale: string }) {
  const t = useT();
  const [identity, setIdentity] = useState<{ teacherId: string; teacherKey: string } | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [input, setInput] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    ensureTeacherIdentity()
      .then(setIdentity)
      .catch(() => undefined);
  }, []);

  async function restore() {
    if (normalizeTeacherKey(input).length !== 24) {
      setMessage(t("teacher.restoreInvalid"));
      return;
    }
    const teacherId = await teacherIdFromKey(input);
    const teacherKey = normalizeTeacherKey(input).match(/.{1,4}/g)!.join("-");
    await updateSettings({ teacherKey, teacherId });
    setIdentity({ teacherId, teacherKey });
    setRestoring(false);
    setInput("");
    setMessage(t("teacher.restored", { id: teacherId }));
  }

  if (!identity) return null;
  return (
    <Card>
      <h2 className="font-bold">{t("teacher.identityTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("studio.teacherId.hint")}</p>
      <p className="mt-3">
        <code className="rounded bg-secondary/10 px-2 py-1 font-mono text-lg font-bold text-secondary-ink" dir="ltr">
          {identity.teacherId}
        </code>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => setShowKey(!showKey)}>
          {showKey ? t("teacher.hideKey") : t("teacher.showKey")}
        </Button>
        <Button variant="ghost" onClick={() => setRestoring(!restoring)}>
          {t("teacher.restore")}
        </Button>
        <Link href={`/${locale}/teacher/verify`} className="font-display inline-flex items-center rounded-xl px-3 font-bold text-secondary-ink underline">
          {t("teacher.verifyLink")}
        </Link>
      </div>
      {showKey ? (
        <div className="mt-3 rounded-lg bg-accent/20 p-3 text-sm">
          <p>{t("studio.teacherId.keyHint")}</p>
          <code className="mt-2 block select-all font-mono text-base" dir="ltr">
            {identity.teacherKey}
          </code>
        </div>
      ) : null}
      {restoring ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-muted">{t("teacher.restoreHint")}</p>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            placeholder="xxxx-xxxx-xxxx-xxxx-xxxx-xxxx"
            className="w-full rounded-xl border-2 border-border bg-background px-3 py-2 font-mono"
          />
          <Button onClick={() => void restore()}>{t("teacher.restoreConfirm")}</Button>
        </div>
      ) : null}
      {message ? <p className="mt-2 text-sm font-bold">{message}</p> : null}
    </Card>
  );
}
