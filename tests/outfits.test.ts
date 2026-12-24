import { describe, expect, it } from "vitest";
import { OUTFITS, isOutfitUnlocked, outfitById } from "../src/outfits";

describe("换装系统", () => {
  it("两只熊各有 7 套配饰且 id 不重复", () => {
    for (const id of ["yier", "bubu"] as const) {
      expect(OUTFITS[id]).toHaveLength(7);
      expect(new Set(OUTFITS[id].map((o) => o.id)).size).toBe(7);
    }
  });
  it("按累计爱心解锁", () => {
    const straw = outfitById("yier", "straw");
    expect(isOutfitUnlocked(straw, 1)).toBe(false);
    expect(isOutfitUnlocked(straw, 2)).toBe(true);
    expect(isOutfitUnlocked(outfitById("bubu", "classic"), 0)).toBe(true);
  });
  it("未知 id 回退经典款", () => {
    expect(outfitById("yier", "nope").id).toBe("classic");
  });
});
