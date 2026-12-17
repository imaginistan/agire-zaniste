/**
 * [PROJECT_NAME] — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 [FOUNDER_NAME]
 * Founded by [FOUNDER_NAME]. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@content": `${root}content`,
      "@config": `${root}config`,
      "@messages": `${root}messages`,
      "@": `${root}src`,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
  },
});
