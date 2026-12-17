/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** Small, dependency-free UI primitives shared by every screen. */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LightArt, splitEmoji } from "@/components/art/light-art";
import { keycapOf } from "@/components/art/light/keycap-of";
import { CreditedImage } from "@/components/attribution/credited-image";


type Variant = "primary" | "secondary" | "success" | "ghost" | "danger";

const variantClass: Record<Variant, string> = {
  primary: "cira-btn",
  secondary: "cira-btn cira-btn-signal",
  success: "cira-btn cira-btn-leaf",
  ghost: "cira-tile bg-surface border-border hover:border-muted",
  danger: "cira-btn cira-btn-danger",
};

const base =
  "font-display inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-bold transition disabled:opacity-50 disabled:cursor-not-allowed";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type="button" className={`${base} ${variantClass[variant]} ${className}`} {...props} />;
}

export function LinkButton({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} role="button" className={`${base} ${variantClass[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`cira-card p-5 ${className}`}>{children}</div>;
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{children}</h1>
      {sub ? <p className="mt-1 text-muted">{sub}</p> : null}
    </div>
  );
}

const STAR_SIZE: Record<string, string> = { "text-xl": "h-6 w-6", "text-2xl": "h-7 w-7", "text-3xl": "h-9 w-9", "text-4xl": "h-11 w-11", "text-5xl": "h-14 w-14", "text-6xl": "h-16 w-16" };

const STAR_PATH = "M12 3l2.500 5.500 6 .700-4.500 4.100 1.300 5.900L12 16.200 6.700 19.200 8 13.300 3.500 9.200l6-.700z";

/** Earned stars are lit and filled in sun light; missing ones are a quiet outline of the same shape. */
export function Stars({ stars, max = 3, size = "text-xl" }: { stars: number; max?: number; size?: string }) {
  const box = Object.entries(STAR_SIZE).find(([k]) => size.includes(k))?.[1] ?? "h-6 w-6";
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${stars}/${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={`${box} ${i < stars ? "glow-e text-sun" : "text-line"}`} fill={i < stars ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  );
}

/** Large emoji or image used as a "picture" on cards. Multi-emoji strings (🍎🍎🍎) scale down so they never overflow a tile. */
const PICTURE_SIZE: Record<string, string> = {
  "text-7xl": "h-24 w-24",
  "text-6xl": "h-20 w-20",
  "text-5xl": "h-16 w-16",
  "text-4xl": "h-12 w-12",
  "text-3xl": "h-9 w-9",
  "text-2xl": "h-7 w-7",
};

/**
 * A lesson picture. Emoji typed by teachers are keys: each one is drawn as light art (see
 * components/art), and the emoji itself is never shown. A string of several emoji (three
 * apples) lays several pictures side by side and scales them down so they never overflow a
 * tile. An emoji without a picture shows the neutral medallion. Number keycaps become a digit
 * in a light ring, written in the numerals of the interface language.
 */
export function Picture({ emoji, imageUrl, alt = "", className = "text-6xl" }: { emoji?: string; imageUrl?: string; alt?: string; className?: string }) {
  // A content picture shows its credit line under it when the page provided one (credited-image.tsx).
  if (imageUrl) return <CreditedImage src={imageUrl} alt={alt} />;
  if (!emoji) return null;
  const parts = splitEmoji(emoji);
  if (parts.length === 0) return null;
  const sizeKey = Object.keys(PICTURE_SIZE).find((k) => className.includes(k)) ?? "text-6xl";
  const n = parts.length;
  const size = n === 1 ? PICTURE_SIZE[sizeKey] : n === 2 ? "h-14 w-14" : n <= 3 ? "h-11 w-11" : "h-9 w-9";
  // A lone keycap labels itself with its digit; every other picture is decorative unless it has alt text.
  const speaks = n === 1 && keycapOf(parts[0]) !== null;
  return (
    <span
      className="inline-flex max-w-full flex-wrap items-center justify-center gap-1"
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt || speaks ? undefined : true}
    >
      {parts.map((part, i) => (
        <LightArt key={i} emoji={part} className={size} />
      ))}
    </span>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-muted" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-ember" aria-hidden="true" />
      {label}
    </span>
  );
}
