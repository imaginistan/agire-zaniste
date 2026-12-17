/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The licence gate. A translation is an adaptation of its source, and everything the school
 * shares is CC BY-SA 4.0, so the source's licence decides before any work starts (and again at
 * export): public domain, CC0, CC BY and CC BY-SA are accepted (src/content/schema/source-licences.ts,
 * the one list); NonCommercial, NoDerivatives, "all rights reserved" and "I do not know" are refused
 * with a reason the screen turns into a plain sentence. The app's own interface messages are AGPL
 * code and may only be translated as a message file. Pure.
 */
import { INTERFACE_LICENCE, REFUSED_SOURCE_LICENCES, isRefusedLicence, isSourceLicence, type RefusalReason, type SourceLicence } from "@/content/schema/source-licences";
import type { SourceFormat } from "@/engine/translation/segment";

/** A licence a project may carry: a free source licence, or the interface licence for a message file. */
export type ProjectLicence = SourceLicence | typeof INTERFACE_LICENCE;

export type LicenceGate = { ok: true; licence: ProjectLicence } | { ok: false; reason: RefusalReason | "interface-only" | "not-a-licence" };

/** Whether a source under this licence may be translated into the school, for this kind of source. */
export function sourceLicenceGate(licence: string, format: SourceFormat): LicenceGate {
  if (licence === INTERFACE_LICENCE) return format === "messages" ? { ok: true, licence: INTERFACE_LICENCE } : { ok: false, reason: "interface-only" };
  if (isSourceLicence(licence)) return { ok: true, licence };
  if (isRefusedLicence(licence)) return { ok: false, reason: REFUSED_SOURCE_LICENCES[licence] };
  return { ok: false, reason: "not-a-licence" };
}

/** The licence of the result: always CC BY-SA 4.0 for content; a message file stays with the code. */
export function resultLicence(format: SourceFormat): "CC-BY-SA-4.0" | typeof INTERFACE_LICENCE {
  return format === "messages" ? INTERFACE_LICENCE : "CC-BY-SA-4.0";
}
