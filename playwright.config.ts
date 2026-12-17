/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { defineConfig, devices } from "@playwright/test";

/**
 * Browser matrix. Chromium (Android phone) always runs. WebKit (iPhone Safari) and Firefox run
 * when E2E_ALL_BROWSERS=1 — in CI (.github/workflows/e2e.yml), where `npx playwright install`
 * can download them. E2E_BROWSER_PATH points Chromium at an installed Chrome when downloads
 * are not possible.
 */
// A fake microphone and camera let the narration and media-studio tests record without a person.
const chromeLaunch = {
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
  ...(process.env.E2E_BROWSER_PATH ? { executablePath: process.env.E2E_BROWSER_PATH } : {}),
};
const projects = [
  { name: "chromium-android", use: { ...devices["Pixel 7"], launchOptions: chromeLaunch } },
  ...(process.env.E2E_ALL_BROWSERS
    ? [
        // WebKit on a shared runner is the slowest engine: the long journeys get more time, not fewer steps.
        { name: "webkit-iphone", timeout: 120_000, use: { ...devices["iPhone 13"] } },
        { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 412, height: 860 } } },
      ]
    : []),
];

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
  },
  projects,
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run start", url: "http://localhost:3000/ku-kurmanji", reuseExistingServer: true, timeout: 120_000 },
  reporter: [["list"]],
});
