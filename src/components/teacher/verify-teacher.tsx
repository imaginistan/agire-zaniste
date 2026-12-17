/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import { useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";
import { TEACHER_ID_PATTERN, verifyTeacherKey } from "@/lib/teacher-id";

/**
 * Anyone can check an authorship claim: given a teacher id from a lesson and the key the
 * teacher shows, the id is recomputed in the browser. Nothing is sent to a server.
 */
export function VerifyTeacher() {
  const t = useT();
  const [id, setId] = useState("");
  const [key, setKey] = useState("");
  const [result, setResult] = useState<"match" | "nomatch" | "badid" | null>(null);

  async function check() {
    const teacherId = id.trim().toLowerCase();
    if (!TEACHER_ID_PATTERN.test(teacherId)) {
      setResult("badid");
      return;
    }
    setResult((await verifyTeacherKey(key, teacherId)) ? "match" : "nomatch");
  }

  return (
    <Card className="space-y-3">
      <p className="text-muted">{t("teacher.verifyIntro")}</p>
      <label className="block">
        <span className="text-sm font-bold">{t("teacher.verifyId")}</span>
        <input value={id} onChange={(e) => setId(e.target.value)} dir="ltr" placeholder="t-xxxxxxxxxx" className="mt-1 w-full rounded-xl border-2 border-border bg-background px-3 py-2 font-mono" />
      </label>
      <label className="block">
        <span className="text-sm font-bold">{t("teacher.verifyKey")}</span>
        <input value={key} onChange={(e) => setKey(e.target.value)} dir="ltr" autoComplete="off" spellCheck={false} placeholder="xxxx-xxxx-xxxx-xxxx-xxxx-xxxx" className="mt-1 w-full rounded-xl border-2 border-border bg-background px-3 py-2 font-mono" />
      </label>
      <Button onClick={() => void check()}>{t("teacher.verifyButton")}</Button>
      {result === "match" ? <p className="rounded-lg bg-success/15 p-3 font-bold text-success-ink" role="status"><Icon name="check" size={18} className="me-2 inline-block align-middle" />{t("teacher.verifyMatch")}</p> : null}
      {result === "nomatch" ? <p className="rounded-lg bg-danger/10 p-3 font-bold text-danger-ink" role="status"><Icon name="close" size={18} className="me-2 inline-block align-middle" />{t("teacher.verifyNoMatch")}</p> : null}
      {result === "badid" ? <p className="rounded-lg bg-danger/10 p-3 font-bold text-danger-ink" role="status">{t("teacher.verifyBadId")}</p> : null}
    </Card>
  );
}
