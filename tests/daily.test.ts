import { describe, expect, it } from "vitest";
import {
  LEADERBOARD_SIZE,
  bestRecord,
  dailyLevelIndex,
  dateKey,
  hashSeed,
  recordTime,
  seededRandom,
} from "../src/daily";
import { LEVELS } from "../src/level";
import { defaultSave, loadSave, persistSave, SAVE_KEY } from "../src/save";

describe("每日一关种子", () => {
  it("dateKey 用本地日期格式化", () => {
    expect(dateKey(new Date(2026, 11, 24))).toBe("2026-12-24");
    expect(dateKey(new Date(2027, 0, 5))).toBe("2027-01-05");
  });

  it("同日固定：同一天任何时刻选同一关", () => {
    const morning = new Date(2026, 11, 24, 0, 1);
    const night = new Date(2026, 11, 24, 23, 59);
    expect(dailyLevelIndex(morning, LEVELS.length)).toBe(dailyLevelIndex(night, LEVELS.length));
    expect(dailyLevelIndex(morning, LEVELS.length)).toBeGreaterThanOrEqual(0);
    expect(dailyLevelIndex(morning, LEVELS.length)).toBeLessThan(LEVELS.length);
  });

  it("跨日变化：一个月内选到的关卡不止一关，且确定性可复现", () => {
    const picks = new Set<number>();
    for (let d = 1; d <= 31; d++) {
      const idx = dailyLevelIndex(new Date(2026, 11, d), LEVELS.length);
      picks.add(idx);
      // 同样输入永远同样输出
      expect(dailyLevelIndex(new Date(2026, 11, d), LEVELS.length)).toBe(idx);
    }
    expect(picks.size).toBeGreaterThan(3);
  });

  it("种子算法确定性：hash 与随机序列可复现", () => {
    expect(hashSeed("yier-bubu")).toBe(hashSeed("yier-bubu"));
    expect(hashSeed("yier-bubu")).not.toBe(hashSeed("yier-bubu2"));
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("计时速通榜", () => {
  it("记录用时升序排列，只留前 5 名，含日期", () => {
    const save = defaultSave();
    for (const t of [90, 60, 120, 75, 55, 200, 65]) {
      recordTime(save, "0", t, "2026-12-24");
    }
    const list = save.timeRecords["0"]!;
    expect(list).toHaveLength(LEADERBOARD_SIZE);
    expect(list.map((r) => r.time)).toEqual([55, 60, 65, 75, 90]);
    expect(list.every((r) => r.date === "2026-12-24")).toBe(true);
    expect(bestRecord(save, "0")?.time).toBe(55);
  });

  it("刷新最佳与排名判定正确", () => {
    const save = defaultSave();
    const first = recordTime(save, "3", 80, "2026-12-24");
    expect(first.isBest).toBe(true);
    expect(first.rank).toBe(0);
    const slower = recordTime(save, "3", 95, "2026-12-25");
    expect(slower.isBest).toBe(false);
    expect(slower.rank).toBe(1);
    expect(slower.best).toBe(80);
    const faster = recordTime(save, "3", 70, "2026-12-26");
    expect(faster.isBest).toBe(true);
    expect(faster.best).toBe(70);
    // 逃亡模式独立 key，不与关卡混
    recordTime(save, "escape", 42, "2026-12-26");
    expect(bestRecord(save, "escape")?.time).toBe(42);
    expect(bestRecord(save, "3")?.time).toBe(70);
  });

  it("速通榜随存档往返，老存档无此字段时默认空榜", () => {
    const m = new Map<string, string>();
    const storage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    };
    const save = defaultSave();
    recordTime(save, "11", 66.6, "2026-12-24");
    persistSave(save, storage);
    expect(loadSave(storage).timeRecords["11"]?.[0]).toEqual({ time: 66.6, date: "2026-12-24" });

    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, unlocked: 6, hearts: { 0: 3 } }));
    expect(loadSave(storage).timeRecords).toEqual({});
  });
});
