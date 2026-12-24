import type { SaveData } from "./save";

/**
 * 每日一关 + 计时速通榜。
 * 每日一关：用本地日期字符串做种子（FNV-1a 哈希 + mulberry32），
 * 同一天所有人打开都是同一关，跨日自动换关；种子算法纯函数可测。
 * 速通榜：localStorage 存档里按关卡记录前 5 名用时（含日期），
 * 逃亡模式用 key "escape"，普通关用关卡下标字符串。
 */

/** 本地日期键 YYYY-MM-DD（按玩家本地时区，跨日以本地零点为准）。 */
export function dateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** FNV-1a 32 位哈希：字符串种子 -> 无符号整数，确定性。 */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 伪随机：种子 -> [0,1) 确定性序列。 */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 每日一关下标：日期种子从关卡池里选一关，同日固定、跨日变化。 */
export function dailyLevelIndex(date: Date = new Date(), poolSize = 12): number {
  if (poolSize <= 0) return 0;
  const rand = seededRandom(hashSeed(`yier-bubu-daily-${dateKey(date)}`));
  return Math.floor(rand() * poolSize) % poolSize;
}

export interface TimeRecord {
  /** 用时秒 */
  time: number;
  /** 记录日期 YYYY-MM-DD */
  date: string;
}

/** 每关保留的速通记录条数。 */
export const LEADERBOARD_SIZE = 5;

export interface RecordTimeResult {
  /** 本次成绩排名（0 起），未进榜为 -1 */
  rank: number;
  /** 是否刷新该关最佳用时 */
  isBest: boolean;
  /** 该关当前最佳用时 */
  best: number;
}

/**
 * 把一次通关用时记入速通榜：升序排列、只留前 LEADERBOARD_SIZE 名。
 * key 为关卡下标字符串或 "escape"（逃亡模式）。
 */
export function recordTime(
  save: SaveData,
  key: string,
  time: number,
  date: string = dateKey(),
): RecordTimeResult {
  const list = [...(save.timeRecords[key] ?? [])];
  const prevBest = list.length ? list[0]!.time : undefined;
  const entry: TimeRecord = { time, date };
  list.push(entry);
  list.sort((a, b) => a.time - b.time);
  const trimmed = list.slice(0, LEADERBOARD_SIZE);
  save.timeRecords[key] = trimmed;
  return {
    rank: trimmed.indexOf(entry),
    isBest: prevBest === undefined || time < prevBest,
    best: trimmed[0]!.time,
  };
}

/** 某关最佳用时（无记录返回 undefined）。 */
export function bestRecord(save: SaveData, key: string): TimeRecord | undefined {
  return save.timeRecords[key]?.[0];
}
