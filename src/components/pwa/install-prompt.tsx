/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/primitives";
import { useT } from "@/i18n/provider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function subscribeDisplayMode(callback: () => void): () => void {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function detectIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !("MSStream" in window);
}
function noopSubscribe(): () => void {
  return () => undefined;
}

/**
 * "Install" button for browsers that fire beforeinstallprompt (Android,
 * desktop Chromium); an illustrated hint for iOS Safari; "installed" when
 * already running standalone.
 */
export function InstallPrompt() {
  const t = useT();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [justInstalled, setInstalled] = useState(false);
  const standalone = useSyncExternalStore(subscribeDisplayMode, isStandalone, () => false);
  const isIos = useSyncExternalStore(noopSubscribe, detectIos, () => false);
  const installed = standalone || justInstalled;

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return <p className="mt-3 text-success-ink"><Icon name="check" size={18} className="me-2 inline-block align-middle" />{t("settings.installed")}</p>;
  if (deferred) {
    return (
      <Button
        className="mt-3"
        onClick={async () => {
          await deferred.prompt();
          const { outcome } = await deferred.userChoice;
          if (outcome === "accepted") setInstalled(true);
          setDeferred(null);
        }}
      >
        {t("pwa.install")}
      </Button>
    );
  }
  if (isIos) {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-xl bg-background p-3 text-sm">
        <span className="text-2xl" aria-hidden="true">
          ⎋
        </span>
        {t("settings.iosInstall")}
      </p>
    );
  }
  // Browsers without an install prompt: the card text above already explains it.
  return null;
}
