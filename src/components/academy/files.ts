/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

"use client";

import { saveBlob } from "@/lib/storage/save-blob";

/**
 * Hands a file to the phone's share sheet when it accepts files, otherwise saves it as a
 * download. Returns true when the share sheet took it.
 */
export async function handOver(bytes: Uint8Array | string, name: string, type: string): Promise<boolean> {
  const blob = new Blob([bytes as BlobPart], { type });
  const file = new File([blob], name, { type });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch {
      // The person closed the share sheet or the phone refused the file: save it instead.
    }
  }
  saveBlob(blob, name);
  return false;
}

export async function readFileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
