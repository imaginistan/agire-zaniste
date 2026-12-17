/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { ReactNode } from "react";

/**
 * The icon set of the Çira design language (docs/design/CIRA.md): 24 × 24 box, stroke 2, round
 * caps and joins, drawn in the current text colour. Decorative by default; an icon-only button
 * carries its own aria-label.
 */
const PATHS = {
  flame: <path d="M12 3c1 4 5.5 6 5.5 11.5a5.5 5.5 0 01-11 0c0-2 1-3.8 2.4-4.8.3 1.9 1.3 2.8 2.4 2.8 0-3.5-1-5.5.7-9.5z" />,
  sound: (
    <>
      <path d="M4 9.500v5h3.500L13 19V5L7.500 9.500z" fill="currentColor" />
      <path d="M16.500 8.500a5 5 0 010 7M19 6a8.500 8.500 0 010 12" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.500 11a6.500 6.500 0 0013 0M12 17.500V21" />
    </>
  ),
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  forward: <path d="M9 5l7 7-7 7" />,
  again: <path d="M4 12a8 8 0 108-8H7M7 4l3-3M7 4l3 3" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2.500" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l9-9M16 7l3 3M14 9l2 2" />
    </>
  ),
  shield: <path d="M12 3l7 3v5.500c0 4.500-3 7.500-7 9.500-4-2-7-5-7-9.500V6z" />,
  leaf: <path d="M12 21v-9M12 12c0-5 3-8 8-8 0 5-3 8-8 8zM12 15c0-3.500-2.500-6-7-6 0 3.500 2.500 6 7 6z" />,
  book: <path d="M4 5.500C6.500 4 9.500 4 12 5.500v14C9.500 18 6.500 18 4 19.500zM20 5.500C17.500 4 14.500 4 12 5.500v14c2.500-1.500 5.500-1.500 8 0z" />,
  path: <path d="M6 20c0-5 12-4 12-9s-12-3-12-8" />,
  star: <path d="M12 3l2.500 5.500 6 .700-4.500 4.100 1.300 5.900L12 16.200 6.700 19.200 8 13.300 3.500 9.200l6-.700z" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.500" />
      <rect x="13" y="4" width="7" height="7" rx="1.500" />
      <rect x="4" y="13" width="7" height="7" rx="1.500" />
      <rect x="13" y="13" width="7" height="7" rx="1.500" />
    </>
  ),
  radio: (
    <>
      <path d="M12 10v11M8 21h8M7.500 6.500a6.500 6.500 0 019 0M5 4a10 10 0 0114 0" />
      <circle cx="12" cy="9" r="1.200" fill="currentColor" />
    </>
  ),
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14" />,
  flask: <path d="M9.500 3h5M10.500 3v6L5 18.500A1.700 1.700 0 006.500 21h11a1.700 1.700 0 001.500-2.500L13.500 9V3M8 15h8" />,
  film: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2.500" />
      <path d="M16 10.500l5-3v9l-5-3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.500" />
      <path d="M16 16l4.500 4.500" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  bookmark: <path d="M6 4h12v16l-6-4.500L6 20z" />,
  cap: <path d="M3 9l9-4.500L21 9l-9 4.500zM7 11.500V16c1.500 1.500 3.200 2 5 2s3.500-.500 5-2v-4.500" />,
  network: (
    <>
      <circle cx="6" cy="7" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="12" cy="17" r="2" />
      <path d="M7.700 8.300l3.300 7M16.800 7.600l-3.800 7.700M8 6.800l8-.600" />
    </>
  ),
  chat: <path d="M4 5h16v11h-8l-4.500 4v-4H4z" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" />
    </>
  ),
  home: <path d="M4 11l8-7 8 7v8.500a.500.500 0 01-.500.500H15v-6H9v6H4.500a.500.500 0 01-.500-.500z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  download: <path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14" />,
  share: (
    <>
      <circle cx="6" cy="12" r="2.500" />
      <circle cx="18" cy="6" r="2.500" />
      <circle cx="18" cy="18" r="2.500" />
      <path d="M8.200 10.900l7.600-3.800M8.200 13.100l7.600 3.800" />
    </>
  ),
  play: <path d="M8 5.500v13l10.500-6.500z" />,
  cloud: <path d="M7 18.500h10a4 4 0 00.600-7.950A5.500 5.500 0 007.200 9.100 4.700 4.700 0 007 18.500z" />,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900c.600.500 1 1.200 1 2V16h5v-.100c0-.800.400-1.500 1-2A6 6 0 0012 3z" />,
  sparkle: <path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM18.500 15.500l.700 1.800 1.800.700-1.800.700-.700 1.800-.700-1.800-1.800-.700 1.800-.700z" />,
  flower: (
    <>
      <circle cx="12" cy="8" r="2" />
      <path d="M12 6c-2-3.500 2-3.500 0 0zM14 8c3.500-2 3.500 2 0 0zM10 8c-3.500-2-3.500 2 0 0zM12 10v11M12 17c-2.500 0-4-1.500-4.500-3.500 2.500 0 4 1.500 4.500 3.500z" />
    </>
  ),
  tree: <path d="M12 21v-6M12 15l-3-2M12 3a5 5 0 00-4.800 6.300A4 4 0 008 17h8a4 4 0 00.800-7.700A5 5 0 0012 3z" />,
  moon: <path d="M19.500 14.500A8 8 0 019.500 4.500a8 8 0 1010 10z" />,
  drop: <path d="M12 3.500c3 4 6 7 6 10.500a6 6 0 01-12 0c0-3.500 3-6.500 6-10.500z" />,
  robot: (
    <>
      <rect x="5" y="8" width="14" height="11" rx="3" />
      <path d="M12 8V4.500M9.500 13h.010M14.500 13h.010M9.500 16h5M3 12.500v2.500M21 12.500v2.500" />
      <circle cx="12" cy="4" r="1" />
    </>
  ),
  tv: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2.500" />
      <path d="M8 2.500l4 3.500 4-3.500M10.500 10.500v5l4-2.500z" />
    </>
  ),
  chart: <path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6M20 16V6" />,
  brain: <path d="M9 4.500a3 3 0 00-3 3 3 3 0 00-2 5.200A3.200 3.200 0 007 18a2.700 2.700 0 005 1.500V6a2.500 2.500 0 00-3-1.500zM15 4.500a3 3 0 013 3 3 3 0 012 5.200A3.200 3.200 0 0117 18a2.700 2.700 0 01-5 1.500" />,
  music: (
    <>
      <path d="M9 18V5.500l11-2.500V16" />
      <circle cx="6.500" cy="18" r="2.500" />
      <circle cx="17.500" cy="16" r="2.500" />
    </>
  ),
  trash: <path d="M4 6.500h16M9.500 6.500V4h5v2.500M6 6.500l1 13.500h10l1-13.500M10 10.500v6M14 10.500v6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.500h.010" />
    </>
  ),
  basket: <path d="M3.500 10h17l-1.800 9.500H5.300zM8 10l3-6M16 10l-3-6M9 14v2.500M15 14v2.500" />,
  person: (
    <>
      <circle cx="12" cy="7.500" r="3.500" />
      <path d="M5 20.500c.500-4 3.300-6.500 7-6.500s6.500 2.500 7 6.500" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.500 2M10 2.500h4" />
    </>
  ),
  pencil: <path d="M4 20l1-4.500L15.500 5a2.100 2.100 0 013 3L8 18.500zM13.500 7l3 3" />,
  box: <path d="M4 8l8-4 8 4v8.500l-8 4-8-4zM4 8l8 4 8-4M12 12v8.500" />,
  send: <path d="M4 12l16-8-6 16-2.500-6.500zM11.500 13.500L20 4" />,
  up: <path d="M5 15l7-7 7 7" />,
  down: <path d="M5 9l7 7 7-7" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
  inbox: <path d="M4 13l2.500-8h11L20 13v6H4zM4 13h5a3 3 0 006 0h5" />,
  pause: <path d="M8 5v14M16 5v14" />,
  skipBack: <path d="M6 5v14M18 5.500v13L9 12z" />,
  skipForward: <path d="M18 5v14M6 5.500v13L15 12z" />,
  timer: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4M10 2.500h4M19 5l1.500 1.500" />
    </>
  ),
  upload: <path d="M12 15V4M7.500 8L12 3.500 16.500 8M5 20h14" />,
  arrowRight: <path d="M4 12h15M13 6l6 6-6 6" />,
  arrowLeft: <path d="M20 12H5M11 6l-6 6 6 6" />,
  arrowDown: <path d="M12 4v15M6 13l6 6 6-6" />,
  arrowUp: <path d="M12 20V5M6 11l6-6 6 6" />,
  minus: <path d="M5 12h14" />,
  rotateLeft: <path d="M5 12a7 7 0 107-7H8M8 2l-3 3 3 3" />,
  rotateRight: <path d="M19 12a7 7 0 11-7-7h4M16 2l3 3-3 3" />,
  edit: <path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500" />,
  soundOff: (
    <>
      <path d="M4 9.500v5h3.500L13 19V5L7.500 9.500z" fill="currentColor" />
      <path d="M16.500 9.500l5 5M21.500 9.500l-5 5" />
    </>
  ),
} as const satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export function Icon({ name, size = 24, className, strokeWidth = 2 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {PATHS[name]}
    </svg>
  );
}
