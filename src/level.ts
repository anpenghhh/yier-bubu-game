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
  barrierId?: string;
  /** 控制的蒲公英风扇 id：踩下边沿触发限时运行（与 barrierId 二选一） */
  fanId?: string;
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

/**
 * 传送门：牛奶门 / 蜂蜜门成对出现（同一 pairId 恰好两扇、同色）。
 * 规则：两只熊都能用任意颜色的门，门色只用来区分配对，不限制角色；
 * 身体中心进入门框即传送到配对门，脚底对齐配对门底边，速度保留。
 * 防抖：传送后有冷却，且必须先完全离开触发区才能再次传送（见 game.ts）。
 */
export interface Portal {
  id: string;
  pairId: string;
  kind: "milk" | "honey";
  rect: Rect;
}

/**
 * 蒲公英风扇：开启后气流区向上托人（两只熊都可被托起，空中可左右飘移），
 * 限时自动停（duration 秒，默认 5，可数据配置）。
 * 开关二选一：按钮踩下边沿触发一轮限时运行（踩住不延长、松开不停）；
 * 拉杆碰一次开启，再碰一次提前关。气流只托熊，蜂蜜罐箱子太重吹不动。
 */
export interface Fan {
  id: string;
  /** 蒲公英花头中心 x */
  x: number;
  /** 底座脚底 y */
  feetY: number;
  /** 气流区（花头上方） */
  zone: Rect;
  /** 开启后持续秒数，默认 5 */
  duration?: number;
  /** 最大上升速度 px/s，默认 250 */
  power?: number;
  owner: CharacterId;
}

/** 拉杆：碰一次切换一次，扳开后挡板保持开启，不用有人守着 */
export interface Lever {
  x: number;
  /** 底座脚底 y */
  feetY: number;
  /** 控制的挡板 id（与 fanId 二选一） */
  barrierId?: string;
  /** 控制的蒲公英风扇 id：碰一次开（限时），再碰提前关 */
  fanId?: string;
  owner: CharacterId;
}

/**
 * 蜂蜜罐箱子（出生点描述）：可推动的实体箱子。
 * 规则：脚踩实地横向推挤才能推动（匀速慢推、松手即停，摩擦大）；
 * 有重力、落在平台/挡板上；压住按钮同样能开挡板/触发风扇；
 * 角色可站在箱顶垫脚（伙伴推箱时站箱上的人会被带着走）；
 * 掉进任意池子（牛奶/蜂蜜/苦瓜汁）都会沉底消失，短暂延迟后重生回出生点，
 * 不扣死亡、不重开本关，避免箱子丢失导致卡关。箱子不进传送门、不被风扇吹动。
 */
export interface HoneyBoxSpawn {
  x: number;
  /** 出生时箱底 y */
  feetY: number;
  /** 边长，默认 38 */
  size?: number;
}

/**
 * 饼干崩塌砖：平台型砖块，踩上去就开始碎。
 * 规则（见 game.ts updateCrumbles）：任意一只熊或蜂蜜罐箱子站上砖面，
 * 即开始计时（breakAfter 秒，默认 0.8），计时一旦开始就不回头——
 * 中途跳开砖也会碎，两只熊/箱子一起站也不会加速；
 * 碎裂后砖消失（站上面的人/箱子随之掉落），respawnAfter 秒（默认 3）后
 * 原地重生；重生时刻若有人/箱子正占着砖的位置，则等位置空出来再重生，
 * 不把人挤飞。没被踩过的砖永远不碎。
 */
export interface CrumbleBrick {
  rect: Rect;
  /** 踩上后多少秒碎裂，默认 0.8 */
  breakAfter?: number;
  /** 碎裂消失后多少秒重生，默认 3 */
  respawnAfter?: number;
}

/**
 * 冰面区域：贴在已有平台顶面的一层冰（rect.y 为平台顶面、rect.h 为冰层视觉厚度），
 * 本身不是新平台——开关关闭时整层剔除，底下平台照常站立，正式关原样可通关。
 * 规则（见 game.ts stepPlayer）：布布毛厚脚掌滑，在冰面上起步慢、刹车滑很远；
 * 一二脚掌抓地，在冰面上和普通地面一样站稳。跳跃高度不变，离开冰面立刻恢复正常摩擦。
 * 蜂蜜罐箱子太重，冰面不影响它。判定以角色身体中心是否落在冰面横向范围内为准。
 */
export interface IceZone {
  rect: Rect;
}

/**
 * 彩虹桥光线：一束阳光经镜子反射，照到向日葵传感器就打开关联挡板。
 * 规则（见 game.ts traceRainbowBeam / updateRainbow）：
 * - 光源沿 angleDeg（屏幕坐标，0=向右、90=向下）发出直线光束；
 * - 镜子是可反射的线段（双面都反），任意一只熊身体碰到镜子（中心 36px 内）
 *   就把镜子转到 angles 里的下一个角度，离开再碰才再转，站着不动不连转；
 * - 光束遇平台/云朵平台/未碎饼干砖/跷跷板/箱子/关闭的挡板会被挡住停下，
 *   传感器要开的那块挡板不挡自己的光（避免开开合合抖动）；
 * - 光束（直射或反射后）照进向日葵传感器圆内即点亮，关联挡板保持打开，
 *   光束移开传感器挡板随即关闭。最多反射 4 次。
 */
export interface RainbowMirror {
  id: string;
  /** 镜面中心坐标 */
  x: number;
  y: number;
  /** 可切换的镜面角度（度，屏幕坐标），碰一次转到下一个，循环 */
  angles: number[];
  /** 初始角度下标，默认 0 */
  angleIndex?: number;
  /** 镜面长度，默认 56 */
  length?: number;
}

export interface RainbowPuzzle {
  id: string;
  /** 阳光光源：位置 + 出射角度（度，0=向右、90=向下） */
  source: { x: number; y: number; angleDeg: number };
  mirrors: RainbowMirror[];
  /** 向日葵传感器：光束照进圆内点亮，打开 barrierId 挡板 */
  sensor: { x: number; y: number; radius?: number; barrierId?: string };
}

/**
 * 逃亡模式配置：苦瓜汁从底部匀速涨潮。
 * 规则：开局 delay 秒缓冲后潮面以 riseSpeed px/s 上涨（tideY 减小）；
 * 任一熊脚底碰到潮面即失败，本关重开、潮位复位；两人到顶部双门同时到位通关。
 * 收集物可选，不影响通关。
 */
export interface EscapeConfig {
  /** 初始潮面 y（屏幕坐标，越大越靠下） */
  startY: number;
  /** 涨潮速度 px/s */
  riseSpeed: number;
  /** 开局缓冲秒数，默认 2 */
  delay?: number;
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
export type LevelTheme = "forest" | "sunset" | "sakura" | "night" | "snow" | "factory" | "beach";

export interface Level {
  name: string;
  theme: LevelTheme;
  /** 所属章节（选关地图分组），默认熊熊村 */
  chapter?: string;
  /** 实验沙盒关标记：只有实验关的机关受 ?exp= 开关门控，正式关机关恒生效 */
  experimental?: boolean;
  spawns: Record<CharacterId, SpawnPoint>;
  platforms: Rect[];
  pools: Pool[];
  buttons: ButtonSwitch[];
  barriers: Barrier[];
  seesaws: Seesaw[];
  springs?: Spring[];
  movers?: Mover[];
  levers?: Lever[];
  portals?: Portal[];
  fans?: Fan[];
  boxes?: HoneyBoxSpawn[];
  crumbles?: CrumbleBrick[];
  iceZones?: IceZone[];
  rainbow?: RainbowPuzzle[];
  escape?: EscapeConfig;
  /**
   * 爱心钻石特殊关：藏一颗爱心钻石（中心坐标），任意一只熊碰到即拿到；
   * 没拿到时出口双门锁定（站门前不通关，门上有锁定提示），拿到才解锁。
   */
  heartDiamond?: { x: number; y: number };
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
  chapter: "熊熊村",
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
  chapter: "熊熊村",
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



/** 深拷贝一份关卡骨架再改主题/机关，保证路线几何沿用已验证的跳跃高度。 */
function variant(base: Level, changes: Partial<Level>): Level {
  const copy = JSON.parse(JSON.stringify(base)) as Level;
  return { ...copy, ...changes };
}

/**
 * 第三关「樱花小径」：糖果森林骨架 + 棉花糖蹦床 + 拉杆。
 * 中层左端蹦床直达顶层收集物，地面拉杆也能开中层挡板（不用守按钮）。
 */
export const LEVEL3: Level = variant(LEVEL1, {
  name: "第三关 · 樱花小径",
  theme: "sakura",
  springs: [{ rect: { x: 150, y: 398, w: 56, h: 12 }, power: 900 }],
  levers: [{ x: 770, feetY: 596, barrierId: "gate1", owner: "bubu" }],
  collectibles: [
    { x: 345, y: 558, element: "milk" },
    { x: 515, y: 558, element: "honey" },
    { x: 178, y: 300, element: "milk" },
    { x: 700, y: 370, element: "honey" },
    { x: 500, y: 205, element: "milk" },
    { x: 600, y: 198, element: "honey" },
  ],
});

/**
 * 第四关「星空夜话」：蜂蜜小径骨架（右往左）+ 云朵电梯。
 * 电梯在左侧上下往复，载人上中层；夜里星星陪着两只熊熊回家。
 */
export const LEVEL4: Level = variant(LEVEL2, {
  name: "第四关 · 星空夜话",
  theme: "night",
  movers: [{ rect: { x: 36, y: 470, w: 104, h: 16 }, axis: "y", range: 52, speed: 0.9, phase: 0 }],
  springs: [{ rect: { x: 700, y: 398, w: 56, h: 12 }, power: 900 }],
});

/**
 * 第五关「雪地贴贴」：糖果森林骨架 + 双蹦床 + 拉杆，雪顶平台。
 * 地面蹦床上中层，中层拉杆开挡板，跷跷板照旧抬人上顶层。
 */
export const LEVEL5: Level = variant(LEVEL1, {
  name: "第五关 · 雪地贴贴",
  theme: "snow",
  springs: [
    { rect: { x: 760, y: 584, w: 56, h: 12 }, power: 960 },
    { rect: { x: 150, y: 398, w: 56, h: 12 }, power: 900 },
  ],
  levers: [{ x: 250, feetY: 410, barrierId: "gate1", owner: "yier" }],
  // 冰面（?exp=ice 开启时生效；正式版开关恒关，整层剔除退化为普通平台，不影响通关）：
  // 中层一段 + 顶层门前一段，布布打滑、一二站稳，雪地关里练配合刹车。
  iceZones: [
    { rect: { x: 320, y: 410, w: 150, h: 14 } },
    { rect: { x: 650, y: 250, w: 130, h: 14 } },
  ],
});

/**
 * 第六关「蜂蜜工厂」：蜂蜜小径骨架 + 全部新机关大组合。
 * 云朵电梯横移渡池、蹦床上高台、拉杆开挡板、跷跷板抬人，终点回家。
 */
export const LEVEL6: Level = variant(LEVEL2, {
  name: "第六关 · 蜂蜜工厂",
  theme: "factory",
  movers: [{ rect: { x: 430, y: 322, w: 110, h: 16 }, axis: "x", range: 90, speed: 0.8, phase: 1 }],
  springs: [{ rect: { x: 56, y: 488, w: 56, h: 12 }, power: 960 }],
  levers: [{ x: 880, feetY: 410, barrierId: "gate1", owner: "bubu" }],
});

/**
 * 海边夏日章节（第 7~12 关）：沙滩/海浪/贝壳主题，骨架沿用第一/二关
 * 已验证的跳跃几何，新机关逐关正式引入（每关一个主打机关，
 * 主路线仍可走骨架路线，机关是捷径/配合解法，不会把人弹进池子卡关）：
 * 7 传送门 / 8 蒲公英风扇 / 9 蜂蜜罐箱子 / 10 饼干崩塌砖 / 11 冰面 / 12 彩虹桥光线+爱心钻石。
 */
export const LEVEL7: Level = variant(LEVEL1, {
  name: "第七关 · 贝壳沙滩",
  theme: "beach",
  chapter: "海边夏日",
  // 传送门：地面右端牛奶门 -> 中层左段，绕开台阶的捷径（两只熊都能钻）。
  // 出口放在跷跷板右端外侧（x430）：原 x220 正压跷跷板左端，布布站左端压板
  // 会被传送回地面（试玩实测），挪开后压板/跑跳都不受干扰。
  portals: [
    { id: "milk-a", pairId: "milk", kind: "milk", rect: { x: 880, y: 524, w: 44, h: 72 } },
    { id: "milk-b", pairId: "milk", kind: "milk", rect: { x: 430, y: 338, w: 44, h: 72 } },
  ],
});

export const LEVEL8: Level = variant(LEVEL2, {
  name: "第八关 · 海风椰林",
  theme: "beach",
  chapter: "海边夏日",
  // 左侧台阶缩短让出风扇竖井：台阶原为 x10~160，正压在气流区上方，
  // 熊会被气流顶在台阶底下出不去（试玩实测）；缩到 10~95 后气流区 105~165
  // 可直达中层高度，左飘落台阶、右飘落中层左段。地面跳台阶、台阶跳中层路线不变。
  platforms: LEVEL2.platforms.map((p) =>
    p.y === 500 ? { ...p, w: 85 } : p,
  ),
  // 蒲公英风扇：左侧竖井气流托人上中层，地面按钮踩下触发 6 秒
  fans: [
    { id: "sea-breeze", x: 135, feetY: 596, zone: { x: 105, y: 300, w: 60, h: 296 }, duration: 6, owner: "bubu" },
  ],
  buttons: [
    ...LEVEL2.buttons,
    { fanId: "sea-breeze", rect: { x: 180, y: 584, w: 44, h: 12 }, owner: "yier" },
  ],
});

export const LEVEL9: Level = variant(LEVEL1, {
  name: "第九关 · 蜂蜜贝壳湾",
  theme: "beach",
  chapter: "海边夏日",
  // 蜂蜜罐箱子：中层左段，推到右边按钮上压住开挡板（不用守按钮），也可垫脚
  boxes: [{ x: 455, feetY: 410 }],
});

export const LEVEL10: Level = variant(LEVEL2, {
  name: "第十关 · 饼干沙堡",
  theme: "beach",
  chapter: "海边夏日",
  // 饼干崩塌砖：左侧垫脚石（踩上 0.8 秒碎、3 秒重生），跳上去拿糖葫芦再上中层；
  // 不摆在池子上方，避免碎裂把人掉进池子
  crumbles: [
    { rect: { x: 40, y: 500, w: 110, h: 16 } },
  ],
  collectibles: [
    { x: 615, y: 558, element: "milk" },
    { x: 445, y: 558, element: "honey" },
    { x: 95, y: 462, element: "milk" },
    { x: 260, y: 370, element: "honey" },
    { x: 460, y: 205, element: "milk" },
    { x: 360, y: 198, element: "honey" },
  ],
});

export const LEVEL11: Level = variant(LEVEL1, {
  name: "第十一关 · 冰淇淋海滩",
  theme: "beach",
  chapter: "海边夏日",
  springs: [{ rect: { x: 150, y: 398, w: 56, h: 12 }, power: 900 }],
  // 冰面：海边冰淇淋摊洒的冰，中层一段 + 顶层门前一段，布布打滑、一二站稳
  iceZones: [
    { rect: { x: 320, y: 410, w: 150, h: 14 } },
    { rect: { x: 650, y: 250, w: 130, h: 14 } },
  ],
});

/**
 * 第十二关「爱心钻石海湾」：海边夏日终关 + 爱心钻石特殊关。
 * 爱心钻石藏在中层右段，要先过挡板绕去拿到才解锁顶层双门；
 * 彩虹桥光线正式登场：中层蹦床弹起碰镜子转角度，
 * 阳光反射照亮向日葵打开中层挡板（按钮/拉杆路线也照常可走）。
 */
export const LEVEL12: Level = variant(LEVEL1, {
  name: "第十二关 · 爱心钻石海湾",
  theme: "beach",
  chapter: "海边夏日",
  heartDiamond: { x: 655, y: 368 },
  springs: [{ rect: { x: 150, y: 398, w: 56, h: 12 }, power: 900 }],
  levers: [{ x: 770, feetY: 596, barrierId: "gate1", owner: "bubu" }],
  rainbow: [
    {
      id: "rainbow-beach",
      source: { x: 56, y: 250, angleDeg: 0 },
      mirrors: [
        { id: "mirror1", x: 236, y: 250, angles: [22.5, 45, 67.5, 90, 112.5, 135, 157.5, 0] },
      ],
      sensor: { x: 236, y: 330, radius: 24, barrierId: "gate1" },
    },
  ],
});

/** 爱心钻石特殊关别名（第 12 关）。 */
export const LEVEL_DIAMOND: Level = LEVEL12;

export const LEVELS: Level[] = [
  LEVEL1, LEVEL2, LEVEL3, LEVEL4, LEVEL5, LEVEL6,
  LEVEL7, LEVEL8, LEVEL9, LEVEL10, LEVEL11, LEVEL12,
];

/**
 * 逃亡模式「苦瓜汁涨潮大逃亡」：独立模式关，不进选关地图 12 关计数。
 * 纵向阶梯跑酷：地面 -> 左右交错的宽平台逐级向上（每级高差 80px < 跳高 114px），
 * 顶部双门。苦瓜汁潮面 2 秒缓冲后以 20px/s 匀速上涨，碰到即重开；
 * 从地面涨到顶部平台约 22 秒，正常跑酷约 12~18 秒，有压力但不苛刻。
 * 平台上摆可选收集物，贪吃要冒被潮追上的风险。
 */
export const ESCAPE_LEVEL: Level = {
  name: "逃亡模式 · 苦瓜汁涨潮大逃亡",
  theme: "sunset",
  spawns: { yier: { x: 120, feetY: 596 }, bubu: { x: 210, feetY: 596 } },
  platforms: [
    { x: 0, y: 596, w: 960, h: 44 },
    { x: 40, y: 516, w: 280, h: 18 },
    { x: 640, y: 516, w: 280, h: 18 },
    { x: 340, y: 436, w: 280, h: 18 },
    { x: 40, y: 356, w: 280, h: 18 },
    { x: 640, y: 356, w: 280, h: 18 },
    { x: 340, y: 276, w: 280, h: 18 },
    { x: 640, y: 196, w: 280, h: 18 },
  ],
  pools: [],
  buttons: [],
  barriers: [],
  seesaws: [],
  collectibles: [
    { x: 200, y: 470, element: "milk" },
    { x: 760, y: 470, element: "honey" },
    { x: 480, y: 380, element: "milk" },
    { x: 200, y: 290, element: "honey" },
    { x: 760, y: 290, element: "milk" },
    { x: 480, y: 200, element: "honey" },
  ],
  doors: {
    yier: { x: 700, y: 124, w: 48, h: 72 },
    bubu: { x: 800, y: 124, w: 48, h: 72 },
  },
  escape: { startY: 640, riseSpeed: 20, delay: 2 },
};
