import { describe, expect, it } from "vitest";
import { defaultSave, loadSave, persistSave, recordWin, totalHearts, SAVE_KEY } from "../src/save";

function memStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    raw: m,
  };
}

describe("存档系统", () => {
  it("空存档给默认值，损坏数据回退默认", () => {
    const s = memStorage();
    expect(loadSave(s).unlocked).toBe(1);
    s.setItem(SAVE_KEY, "{bad json");
    expect(loadSave(s).totalWins).toBe(0);
  });

  it("通关解锁下一关并保留最高爱心/最快用时", () => {
    const save = defaultSave();
    recordWin(save, 0, 2, 90, 4, 6, 1, 5);
    expect(save.unlocked).toBe(2);
    expect(save.hearts[0]).toBe(2);
    recordWin(save, 0, 3, 120, 6, 6, 0, 5);
    expect(save.hearts[0]).toBe(3);
    expect(save.bestTime[0]).toBe(90);
    expect(totalHearts(save)).toBe(3);
  });

  it("成就只解锁一次且条件正确", () => {
    const save = defaultSave();
    const first = recordWin(save, 0, 3, 60, 6, 6, 0, 5);
    expect(first).toContain("first-win");
    expect(first).toContain("full-collect");
    expect(first).toContain("no-death");
    const second = recordWin(save, 1, 1, 60, 1, 6, 2, 5);
    expect(second).not.toContain("first-win");
  });

  it("老存档兼容：6 关时代通关进度与爱心保留，第 7 关解锁", () => {
    const s = memStorage();
    // v0.2.0 老存档：unlocked 封顶 6，前 6 关都有爱心
    s.setItem(SAVE_KEY, JSON.stringify({
      version: 1, unlocked: 6,
      hearts: { 0: 3, 1: 2, 2: 3, 3: 1, 4: 2, 5: 3 },
      bestTime: { 0: 55 }, totalCollected: 30, totalWins: 9,
      outfits: { yier: "scarf", bubu: "classic" },
      muted: false, music: true, achievements: ["first-win"],
    }));
    const loaded = loadSave(s, 12);
    expect(loaded.unlocked).toBe(7);
    expect(totalHearts(loaded)).toBe(14);
    expect(loaded.bestTime[0]).toBe(55);
    expect(loaded.outfits.yier).toBe("scarf");
    // 没通关第 6 关的老存档不乱解锁
    s.setItem(SAVE_KEY, JSON.stringify({ version: 1, unlocked: 6, hearts: { 0: 2 } }));
    expect(loadSave(s, 12).unlocked).toBe(6);
  });

  it("存档可序列化往返", () => {
    const s = memStorage();
    const save = defaultSave();
    save.unlocked = 4;
    save.outfits.yier = "scarf";
    persistSave(save, s);
    const loaded = loadSave(s);
    expect(loaded.unlocked).toBe(4);
    expect(loaded.outfits.yier).toBe("scarf");
    expect(loaded.outfits.bubu).toBe("classic");
  });
});
