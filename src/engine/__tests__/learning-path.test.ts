/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from "vitest";
import { orderLessons } from "@/engine/learning-path";

describe("lesson order", () => {
  it("follows the curriculum first, then the other lessons, without duplicates or ghosts", () => {
    expect(orderLessons(["a", "b", "c", "d"], ["c", "x", "a", "c"])).toEqual(["c", "a", "b", "d"]);
    expect(orderLessons(["a", "b"], [])).toEqual(["a", "b"]);
  });
});
