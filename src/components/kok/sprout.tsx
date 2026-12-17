/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** The sprout that marks a part of the school as growing (the entrance's mark for a language that is still being written). */
export function Sprout({ size = 17 }: { size?: number }) {
  return (
    <svg className="kok-sprout" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" data-sprout="">
      <path
        d="M12 21v-8.5M12 13.5C11.2 10 8.3 8.4 4.5 8.8c.3 3.6 3.2 5.4 7.5 4.7zM12 12.5c.6-3.9 3.6-6 7.5-5.6-.2 3.9-3.3 6.1-7.5 5.6z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
