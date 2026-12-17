/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { project } from "@config/project";
import { AppShell } from "@/components/ui/app-shell";
import { LevelMigration } from "@/components/ui/level-migration";
import { LOCALE_META, UI_LOCALES, isUiLocale } from "@/i18n/config";
import { getMessages, translatorFor } from "@/i18n/messages";
import { projectTagline } from "@/i18n/project-text";
import { I18nProvider } from "@/i18n/provider";
import "../globals.css";

export function generateStaticParams() {
  return UI_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(props: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await props.params;
  const description = isUiLocale(locale) ? projectTagline(translatorFor(locale)) : undefined;
  return {
    title: { default: project.name, template: `%s · ${project.name}` },
    description,
    applicationName: project.name,
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: project.name, statusBarStyle: "default" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f4f5" },
    { media: "(prefers-color-scheme: dark)", color: "#121928" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout(props: LayoutProps<"/[locale]">) {
  const { locale } = await props.params;
  if (!isUiLocale(locale)) notFound();
  const meta = LOCALE_META[locale];
  const messages = getMessages(locale);

  return (
    <html lang={meta.htmlLang} dir={meta.dir} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <I18nProvider locale={locale} messages={messages}>
          <LevelMigration />
          <AppShell locale={locale}>{props.children}</AppShell>
        </I18nProvider>
      </body>
    </html>
  );
}
