/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Exports the Zod lesson schema as JSON Schema so teachers, editors and other
 * tools can validate lesson files without running TypeScript.
 *
 *   npm run content:schema
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { CONTENT_DIR } from "./lib/content-files";
import { curriculumSchema, languageRegistrySchema, lessonObjectSchema } from "../src/content/schema/lesson.schema";
import { itemProvenanceSchema } from "../src/content/schema/provenance.schema";

const outDir = join(CONTENT_DIR, "schema");
mkdirSync(outDir, { recursive: true });

const write = (name: string, schema: z.ZodType, title: string) => {
  const json = z.toJSONSchema(schema, { target: "draft-7", unrepresentable: "any" });
  writeFileSync(join(outDir, name), JSON.stringify({ title, ...json }, null, 2) + "\n");
  console.log(`export-json-schema: wrote content/schema/${name}`);
};

write("lesson.schema.json", lessonObjectSchema, "Agirê Zanistê lesson");
write("languages.schema.json", languageRegistrySchema, "Agirê Zanistê language registry");
write("curriculum.schema.json", curriculumSchema, "Agirê Zanistê curriculum");
// The provenance record of a book, lesson or video (docs/ADDING_OPEN_CONTENT.md). The rules a licence
// or source adds (creators, address, EU basis, notices) are checked by npm run validate:content.
write("provenance.schema.json", itemProvenanceSchema, "Agirê Zanistê provenance (credits for work from elsewhere)");
