import type { CharacterId, Rect } from "./types";

export interface SpawnPoint {
  x: number;
  /** 出生时脚底 y */
  feetY: number;
}

/**
 * 关卡数据驱动：一屏一关（960x640），平台/机关/收集物/出口都用数据描述，
 * 后续加关卡只需新增一份 Level 数据，不用改引擎。
 */
export interface Level {
  name: string;
  spawns: Record<CharacterId, SpawnPoint>;
  platforms: Rect[];
}

/**
 * 第一关「森林神庙」骨架（多层平台）：
 * 底层地面 -> 右侧台阶 -> 中层（左右两段）-> 顶层。
 * 池子/宝石/门/按钮挡板/跷跷板在后续功能点逐步加进这份数据。
 * 平台层高差均 <= 91px，小于跳跃高度约 114px，保证每级台阶够得着。
 */
export const LEVEL1: Level = {
  name: "第一关 · 森林神庙",
  spawns: {
    yier: { x: 70, feetY: 596 },
    bubu: { x: 140, feetY: 596 },
  },
  platforms: [
    { x: 0, y: 596, w: 960, h: 44 }, // 底层地面
    { x: 800, y: 515, w: 150, h: 18 }, // 右侧台阶
    { x: 620, y: 430, w: 160, h: 18 }, // 中层右段
    { x: 0, y: 430, w: 600, h: 18 }, // 中层左段（与右段之间留挡板位）
    { x: 440, y: 270, w: 520, h: 18 }, // 顶层
  ],
};
