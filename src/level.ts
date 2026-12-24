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

export interface ButtonSwitch {
  /** 控制的挡板 id，多个按钮可控制同一挡板（任一踩住即打开） */
  barrierId: string;
  rect: Rect;
  /** 配色归属：一二粉、布布橘 */
  owner: CharacterId;
}

export interface Barrier {
  id: string;
  rect: Rect;
  owner: CharacterId;
}

export interface Seesaw {
  /** 支点中心坐标 */
  cx: number;
  cy: number;
  halfLength: number;
  /** 最大倾斜（表面斜率 dy/dx） */
  maxTilt: number;
}

/** 棉花糖蹦床：踩上去弹高高 */
export interface Spring {
  rect: Rect;
  /** 弹射初速 */
  power: number;
}

/** 云朵移动平台：沿轴往复，站上去会被带着走 */
export interface Mover {
  rect: Rect;
  axis: "x" | "y";
  /** 往复幅度（像素，单侧） */
  range: number;
  /** 角速度 */
  speed: number;
  phase: number;
}

/** 拉杆：碰一次切换一次，扳开后挡板保持开启，不用有人守着 */
export interface Lever {
  x: number;
  /** 底座脚底 y */
  feetY: number;
  barrierId: string;
  owner: CharacterId;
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
export type LevelTheme = "forest" | "sunset" | "sakura" | "night" | "snow" | "factory";

export interface Level {
  name: string;
  theme: LevelTheme;
  spawns: Record<CharacterId, SpawnPoint>;
  platforms: Rect[];
  pools: Pool[];
  buttons: ButtonSwitch[];
  barriers: Barrier[];
  seesaws: Seesaw[];
  springs?: Spring[];
  movers?: Mover[];
  levers?: Lever[];
  collectibles: Collectible[];
  doors: Record<CharacterId, Rect>;
}

/**
 * 第一关「森林神庙」：
 * 底层地面（牛奶池/蜂蜜池/苦瓜汁池）-> 右侧台阶 -> 中层（左右两段）-> 顶层双门。
 * 平台层高差均 <= 96px，小于跳跃高度约 114px，保证每级台阶够得着。
 * 中层左段有跷跷板：一端站人压低，另一端翘起把伙伴抬向顶层。
 */
export const LEVEL1: Level = {
  name: "第一关 · 糖果森林",
  theme: "forest",
  spawns: {
    yier: { x: 70, feetY: 596 },
    bubu: { x: 140, feetY: 596 },
  },
  platforms: [
    { x: 0, y: 596, w: 960, h: 44 }, // 底层地面
    { x: 800, y: 500, w: 150, h: 18 }, // 右侧台阶
    { x: 620, y: 410, w: 160, h: 18 }, // 中层右段
    { x: 0, y: 410, w: 600, h: 18 }, // 中层左段（与右段之间留挡板位）
    { x: 440, y: 250, w: 520, h: 18 }, // 顶层
  ],
  pools: [
    { kind: "milk", rect: { x: 300, y: 584, w: 90, h: 12 } },
    { kind: "honey", rect: { x: 470, y: 584, w: 90, h: 12 } },
    { kind: "bitter", rect: { x: 640, y: 584, w: 70, h: 12 } },
    { kind: "milk", rect: { x: 60, y: 398, w: 80, h: 12 } }, // 中层左端
    { kind: "honey", rect: { x: 560, y: 238, w: 80, h: 12 } }, // 顶层，门前
  ],
  // 中层挡板：挡住中层右段 -> 左段的路。挡板两侧各有一个按钮，
  // 一人踩住、另一人通过，再换另一侧按钮放行踩按钮的人（双人配合）。
  barriers: [{ id: "gate1", rect: { x: 592, y: 280, w: 16, h: 130 }, owner: "yier" }],
  buttons: [
    { barrierId: "gate1", rect: { x: 690, y: 398, w: 44, h: 12 }, owner: "bubu" },
    { barrierId: "gate1", rect: { x: 500, y: 398, w: 44, h: 12 }, owner: "yier" },
  ],
  seesaws: [{ cx: 300, cy: 368, halfLength: 120, maxTilt: 0.34 }],
  collectibles: [
    { x: 345, y: 558, element: "milk" },
    { x: 515, y: 558, element: "honey" },
    { x: 100, y: 370, element: "milk" },
    { x: 700, y: 370, element: "honey" },
    { x: 500, y: 205, element: "milk" },
    { x: 600, y: 198, element: "honey" },
  ],
  doors: {
    yier: { x: 790, y: 178, w: 48, h: 72 },
    bubu: { x: 870, y: 178, w: 48, h: 72 },
  },
};

/**
 * 第二关「蜂蜜小径」：第一关的镜像路线（从右往左闯），
 * 夕阳主题。出生在右下，跳池向左，上台阶过挡板，
 * 跷跷板在右侧把伙伴抬向左上双门。
 */
export const LEVEL2: Level = {
  name: "第二关 · 蜂蜜小径",
  theme: "sunset",
  spawns: {
    yier: { x: 856, feetY: 596 },
    bubu: { x: 782, feetY: 596 },
  },
  platforms: [
    { x: 0, y: 596, w: 960, h: 44 },
    { x: 10, y: 500, w: 150, h: 18 },
    { x: 180, y: 410, w: 160, h: 18 },
    { x: 360, y: 410, w: 600, h: 18 },
    { x: 0, y: 250, w: 520, h: 18 },
  ],
  pools: [
    { kind: "milk", rect: { x: 570, y: 584, w: 90, h: 12 } },
    { kind: "honey", rect: { x: 400, y: 584, w: 90, h: 12 } },
    { kind: "bitter", rect: { x: 250, y: 584, w: 70, h: 12 } },
    { kind: "milk", rect: { x: 820, y: 398, w: 80, h: 12 } },
    { kind: "honey", rect: { x: 320, y: 238, w: 80, h: 12 } },
  ],
  barriers: [{ id: "gate1", rect: { x: 352, y: 280, w: 16, h: 130 }, owner: "bubu" }],
  buttons: [
    { barrierId: "gate1", rect: { x: 226, y: 398, w: 44, h: 12 }, owner: "bubu" },
    { barrierId: "gate1", rect: { x: 416, y: 398, w: 44, h: 12 }, owner: "yier" },
  ],
  seesaws: [{ cx: 660, cy: 368, halfLength: 120, maxTilt: 0.34 }],
  collectibles: [
    { x: 615, y: 558, element: "milk" },
    { x: 445, y: 558, element: "honey" },
    { x: 860, y: 370, element: "milk" },
    { x: 260, y: 370, element: "honey" },
    { x: 460, y: 205, element: "milk" },
    { x: 360, y: 198, element: "honey" },
  ],
  doors: {
    yier: { x: 122, y: 178, w: 48, h: 72 },
    bubu: { x: 42, y: 178, w: 48, h: 72 },
  },
};

export const LEVELS: Level[] = [LEVEL1, LEVEL2];
