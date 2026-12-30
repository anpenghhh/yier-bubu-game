import type { CharacterId } from "./types";
import type { TimeRecord } from "./daily";

/** 本地存档：关卡进度/爱心/最佳用时/换装/设置/成就，全部存 localStorage。 */
export interface SaveData {
  version: 1;
  /** 已解锁到第几关（1 起） */
  unlocked: number;
  /** 每关最高爱心评级 0~3，下标为关卡序号 */
  hearts: Record<number, number>;
  bestTime: Record<number, number>;
  totalCollected: number;
  totalWins: number;
  outfits: Record<CharacterId, string>;
  muted: boolean;
  music: boolean;
  achievements: string[];
  /** 计时速通榜：key 为关卡下标字符串或 "escape"，每关前 5 名用时（含日期） */
  timeRecords: Record<string, TimeRecord[]>;
}

export const SAVE_KEY = "yier-bubu-save-v1";

export function defaultSave(): SaveData {
  return {
    version: 1,
    unlocked: 1,
    hearts: {},
    bestTime: {},
    totalCollected: 0,
    totalWins: 0,
    outfits: { yier: "classic", bubu: "classic" },
    muted: false,
    music: true,
    achievements: [],
    timeRecords: {},
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadSave(storage?: StorageLike, levelCount = 12): SaveData {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = defaultSave();
    const hearts = parsed.hearts ?? {};
    // 存档兼容：老版本只有 6 关，unlocked 被封顶在 6；已通关第 6 关的
    // 老存档升级后应能进第 7 关——按已通关最高关推导解锁进度，爱心原样保留。
    const completed = Object.keys(hearts).map(Number).filter((n) => Number.isFinite(n));
    const derivedUnlocked = completed.length ? Math.max(...completed) + 2 : 1;
    const unlocked = Math.max(
      1,
      Math.min(levelCount, Math.max(parsed.unlocked ?? 1, derivedUnlocked)),
    );
    return {
      ...base,
      ...parsed,
      unlocked,
      hearts,
      bestTime: parsed.bestTime ?? {},
      outfits: { ...base.outfits, ...(parsed.outfits ?? {}) },
      achievements: parsed.achievements ?? [],
      timeRecords: parsed.timeRecords ?? {},
      version: 1,
    };
  } catch {
    return defaultSave();
  }
}

export function persistSave(save: SaveData, storage?: StorageLike): void {
  try {
    (storage ?? globalThis.localStorage)?.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // 隐私模式等场景下静默失败，游戏照常玩
  }
}

export function totalHearts(save: SaveData): number {
  return Object.values(save.hearts).reduce((a, b) => a + b, 0);
}

/** 通关结算写入存档：解锁下一关、保留最高爱心与最快用时。返回新解锁的成就 id。 */
export function recordWin(
  save: SaveData,
  levelIndex: number,
  rating: number,
  time: number,
  collected: number,
  totalInLevel: number,
  deaths: number,
  levelCount: number,
): string[] {
  save.hearts[levelIndex] = Math.max(save.hearts[levelIndex] ?? 0, rating);
  const prevBest = save.bestTime[levelIndex];
  if (prevBest === undefined || time < prevBest) save.bestTime[levelIndex] = time;
  save.unlocked = Math.max(save.unlocked, Math.min(levelCount, levelIndex + 2));
  save.totalCollected += collected;
  save.totalWins += 1;

  const newly: string[] = [];
  const grant = (id: string, cond: boolean) => {
    if (cond && !save.achievements.includes(id)) {
      save.achievements.push(id);
      newly.push(id);
    }
  };
  grant("first-win", true);
  grant("full-collect", collected === totalInLevel && totalInLevel > 0);
  grant("no-death", deaths === 0);
  grant("three-hearts", rating === 3);
  grant("all-levels", Object.keys(save.hearts).length >= levelCount);
  grant("collector-30", save.totalCollected >= 30);
  grant("wins-10", save.totalWins >= 10);
  grant("hearts-12", totalHearts(save) >= 12);
  return newly;
}

export const ACHIEVEMENTS: Array<{ id: string; name: string; desc: string; icon: string }> = [
  { id: "first-win", name: "第一次贴贴回家", desc: "通关任意一关", icon: "♥" },
  { id: "full-collect", name: "吃货大满足", desc: "一关内收集全部糖葫芦和大鸡腿", icon: "🍡" },
  { id: "no-death", name: "稳稳的幸福", desc: "零死亡通关一关", icon: "🌸" },
  { id: "three-hearts", name: "满心满眼", desc: "拿到一次三爱心评级", icon: "💗" },
  { id: "all-levels", name: "熊熊村大冒险家", desc: "通关全部关卡", icon: "🏡" },
  { id: "collector-30", name: "零食收藏家", desc: "累计收集 30 份好吃的", icon: "🍗" },
  { id: "wins-10", name: "贴贴十连", desc: "累计通关 10 次", icon: "🎉" },
  { id: "hearts-12", name: "爱心富翁", desc: "累计获得 12 颗爱心", icon: "💖" },
];
