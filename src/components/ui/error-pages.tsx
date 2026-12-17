/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";

import { Icon } from "@/components/art/icon";
import { Button, LinkButton } from "@/components/ui/primitives";
import { useLocale, useT } from "@/i18n/provider";

/** The not-found view whose way home keeps the language of the page (address first, then the browser). */
export function NotFoundHome() {
  const locale = useLocale();
  return <NotFoundView homeHref={`/${locale}`} />;
}

/** The "page not found" screen, in the interface language. `homeHref` is the start page of that language. */
export function NotFoundView({ homeHref }: { homeHref: string }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-md pt-10 text-center">
      <Icon name="cloud" className="mx-auto h-20 w-20" />
      <h1 className="mt-4 text-3xl font-extrabold">{t("notfound.title")}</h1>
      <p className="mt-2 text-muted">{t("notfound.body")}</p>
      <div className="mt-6">
        <LinkButton href={homeHref}>{t("notfound.home")}</LinkButton>
      </div>
    </div>
  );
}

/** The "something went wrong" screen shown by error boundaries; nothing from the error is displayed. */
export function CrashView({ homeHref, onRetry }: { homeHref: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-md pt-10 text-center" role="alert" data-crash="">
      <Icon name="cloud" className="mx-auto h-20 w-20" />
      <h1 className="mt-4 text-3xl font-extrabold">{t("crash.title")}</h1>
      <p className="mt-2 text-muted">{t("crash.body")}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={onRetry}>{t("crash.retry")}</Button>
        <LinkButton href={homeHref} variant="secondary">
          {t("crash.home")}
        </LinkButton>
      </div>
    </div>
  );
}
