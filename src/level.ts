import type { CharacterId, ElementKind, Rect } from "./types";

export interface SpawnPoint {
  x: number;
  /** 出生时脚底 y */
  feetY: number;
}

export type PoolKind = "milk" | "honey" | "bitter";

export interface Pool {
  rect: Rect;
  kind: PoolKind;
}

export interface Collectible {
  /** 中心点坐标 */
  x: number;
  y: number;
  element: ElementKind;
}

/**
 * 关卡数据驱动：一屏一关（960x640），平台/池子/机关/收集物/出口都用数据描述，
 * 后续加关卡只需新增一份 Level 数据，不用改引擎。
 */
export interface Level {
  name: string;
  spawns: Record<CharacterId, SpawnPoint>;
  platforms: Rect[];
  pools: Pool[];
  collectibles: Collectible[];
  doors: Record<CharacterId, Rect>;
}

/**
 * 第一关「森林神庙」：
 * 底层地面（牛奶池/蜂蜜池/苦瓜汁池）-> 右侧台阶 -> 中层（左右两段）-> 顶层双门。
 * 平台层高差均 <= 91px，小于跳跃高度约 114px，保证每级台阶够得着。
 * 按钮挡板/跷跷板在后续功能点加进这份数据。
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
  pools: [
    { kind: "milk", rect: { x: 300, y: 584, w: 90, h: 12 } },
    { kind: "honey", rect: { x: 470, y: 584, w: 90, h: 12 } },
    { kind: "bitter", rect: { x: 640, y: 584, w: 70, h: 12 } },
    { kind: "milk", rect: { x: 60, y: 418, w: 80, h: 12 } }, // 中层左端
    { kind: "honey", rect: { x: 560, y: 258, w: 80, h: 12 } }, // 顶层，门前
  ],
  collectibles: [
    { x: 345, y: 558, element: "milk" },
    { x: 515, y: 558, element: "honey" },
    { x: 100, y: 390, element: "milk" },
    { x: 700, y: 390, element: "honey" },
    { x: 500, y: 225, element: "milk" },
    { x: 600, y: 218, element: "honey" },
  ],
  doors: {
    yier: { x: 790, y: 198, w: 48, h: 72 },
    bubu: { x: 870, y: 198, w: 48, h: 72 },
  },
};
