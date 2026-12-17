/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { test, type Page } from "@playwright/test";

/**
 * A compact picture of the page for a step that fails only on a runner we cannot reproduce
 * locally (WebKit on CI, whose artifacts are not always reachable): what the page said went
 * wrong, and what a container held at the moment of failure. It goes to the job log
 * (console.log) and to the test's attachments.
 */
export function watchPage(page: Page) {
  const problems: string[] = [];
  const steps: string[] = [];
  const note = (line: string) => problems.length < 40 && problems.push(line.slice(0, 400));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && note(`console.${m.type()}: ${m.text()}`));
  page.on("pageerror", (e) => note(`pageerror: ${e.message}`));
  page.on("requestfailed", (r) => note(`requestfailed: ${r.method()} ${r.url()} ${r.failure()?.errorText ?? ""}`));
  page.on("response", (r) => r.status() >= 400 && note(`http ${r.status()}: ${r.request().method()} ${r.url()}`));

  /** Runs `step`; when it throws, logs and attaches the dump of `container` and rethrows. */
  async function explain<T>(label: string, container: string, step: () => Promise<T>): Promise<T> {
    try {
      const result = await step();
      steps.push(label);
      return result;
    } catch (error) {
      const dump = await page
        .evaluate((selector) => {
          const root = document.querySelector(selector);
          const attrs = (name: string) => [...document.querySelectorAll(`[${name}]`)].map((el) => el.getAttribute(name));
          const active = document.activeElement;
          const html = root?.outerHTML ?? "(container not found)";
          return {
            url: location.href,
            viewport: `${innerWidth}×${innerHeight}, scrollY ${Math.round(scrollY)}`,
            question: attrs("data-question"),
            step: attrs("data-step"),
            choices: attrs("data-choice"),
            cards: attrs("data-card"),
            proposal: attrs("data-proposal"),
            alerts: [...document.querySelectorAll('[role=alert], .text-danger-ink')].map((el) => (el.textContent ?? "").trim().slice(0, 200)).filter(Boolean),
            active: active ? `${active.tagName.toLowerCase()}${active.id ? "#" + active.id : ""}${active.getAttribute("data-choice") ? `[data-choice=${active.getAttribute("data-choice")}]` : ""} “${(active.textContent ?? "").trim().slice(0, 60)}”` : "none",
            text: (root as HTMLElement | null)?.innerText.replace(/\s+/g, " ").slice(-1500) ?? "",
            html: html.length > 4000 ? `${html.slice(0, 1000)} … ${html.slice(-3000)}` : html,
          };
        }, container)
        .catch((e: unknown) => ({ evaluateFailed: String(e) }));
      const report = JSON.stringify({ failedAt: label, passed: steps, ...dump, problems }, null, 2);
      console.log(`\n===== diagnostics: ${test.info().title} [${test.info().project.name}] =====\n${report}\n===== end of diagnostics =====\n`);
      await test.info().attach("diagnostics", { body: report, contentType: "application/json" });
      throw error;
    }
  }

  return { explain };
}
