/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The one backup of a person's records: the Academy's record package (a signed Agir zip) that
 * also carries the living record. Used by the Academy's "My record" page and by /record, so both
 * export and restore the same file. Browser only; nothing is sent anywhere.
 */
import { openAcademyPackage, recordPackage, type OpenedAcademy } from "@/lib/storage/academy-packages";
import {
  ensureLearnerKey,
  getProfile,
  getRecord,
  importRecord,
  recordArtefacts,
  type RecordImport,
} from "@/lib/storage/academy-store";
import { logForBackup, restoreLog } from "@/lib/storage/record-store";

/** The backup zip of everything this person's key signed on this device. */
export async function exportBackup(title: Record<string, string>): Promise<Uint8Array> {
  const key = await ensureLearnerKey();
  const record = await getRecord();
  const profile = await getProfile();
  return recordPackage(
    record,
    await recordArtefacts(record),
    key,
    title,
    profile.penName?.trim() || key.publicKey.slice(0, 10),
    await logForBackup(),
  );
}

export type BackupImport =
  | { kind: "invalid"; reason: Extract<OpenedAcademy, { kind: "invalid" }>["reason"] | "not-record" }
  | { kind: "record"; academy: RecordImport; living: "restored" | "conflict" | "empty" };

/** Restores a backup: the Academy record merges as before, the living record merges when it is the same chain. */
export async function importBackup(bytes: Uint8Array): Promise<BackupImport> {
  const opened = await openAcademyPackage(bytes);
  if (opened.kind === "invalid") return { kind: "invalid", reason: opened.reason };
  if (opened.kind !== "record") return { kind: "invalid", reason: "not-record" };
  const academy = await importRecord(opened.record, opened.artefacts);
  const living =
    academy === "imported" && opened.living ? await restoreLog(opened.living.log, opened.living.evidence) : "empty";
  return { kind: "record", academy, living: academy === "conflict" ? "conflict" : living };
}
