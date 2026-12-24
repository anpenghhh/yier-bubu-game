import { CHARACTERS, CHARACTER_IDS } from "./characters";
import { GRAVITY, JUMP_VELOCITY, MAX_FALL_SPEED, MOVE_SPEED, WORLD_H, WORLD_W } from "./constants";
import { LEVEL1, type Collectible, type CrumbleBrick, type Fan, type Level, type Mover, type PoolKind, type Portal, type RainbowMirror, type RainbowPuzzle, type Seesaw } from "./level";
import {
  rectsOverlap,
  type CharacterId,
  type ElementKind,
  type PlayerInput,
  type Rect,
} from "./types";

export interface Player {
  id: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  /** 土狼时间/跳跃缓冲，提升手感 */
  coyote: number;
  jumpBuffer: number;
  prevJump: boolean;
  /** 当前站立的表面 */
  surface: "platform" | "seesaw" | "box" | null;
  seesawIndex: number;
  /** 落地挤压计时（秒） */
  landTimer: number;
  /** 吃到好吃的开心表情计时（秒） */
  happyTimer: number;
  /** 蹦床弹射保护期：期间不截断上升速度 */
  springGrace: number;
  /** 死亡重开后晕乎表情计时 */
  dizzyTimer: number;
  /** 传送门冷却（秒）：传送后一段时间内不能再传 */
  portalCooldown: number;
  /** 传送门闩锁：身处触发区内时锁住，完全离开后才解锁，防来回抖动 */
  portalLatched: boolean;
  /** 本帧是否站在冰面上（布布打滑、一二站稳，见 stepPlayer） */
  onIce: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "heart" | "spark" | "dust" | "poof" | "text" | "seed";
  text?: string;
}

export interface CollectibleState extends Collectible {
  collected: boolean;
}

/** 蜂蜜罐箱子的运行时状态（出生点在关卡数据 boxes 里）。 */
export interface BoxState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  spawnX: number;
  spawnY: number;
  onGround: boolean;
  /** 掉进池子沉底消失中，等待重生 */
  hidden: boolean;
  respawnTimer: number;
}

/** 饼干崩塌砖的运行时状态（砖面几何在关卡数据 crumbles 里）。 */
export interface CrumbleState {
  rect: Rect;
  /** idle 完好 / cracking 已踩上计时碎裂中 / gone 已碎消失等重生 */
  phase: "idle" | "cracking" | "gone";
  /** 当前阶段剩余秒数（cracking 为距碎裂，gone 为距重生） */
  timer: number;
  breakAfter: number;
  respawnAfter: number;
  /** 本帧是否有人/箱子站在砖面上（渲染抖动与测试用） */
  occupied: boolean;
  /** 碎屑粒子生成计时 */
  crumbTimer: number;
}

export interface GameState {
  level: Level;
  players: Record<CharacterId, Player>;
  collectibles: CollectibleState[];
  boxes: BoxState[];
  crumbles: CrumbleState[];
  /** 当前打开的挡板 id */
  openBarriers: string[];
  /** 每个跷跷板的当前倾斜（表面斜率） */
  seesawTilts: number[];
  particles: Particle[];
  /** 挡板开合过渡进度 0~1（渲染用，碰撞仍按开关状态） */
  barrierAmounts: Record<string, number>;
  deathMessage: string;
  winHeartTimer: number;
  deaths: number;
  won: boolean;
  /** 最近一次死亡的角色与提示计时（秒），给 HUD 用 */
  lastDeath: CharacterId | null;
  deathTimer: number;
  /** 已运行的模拟时间（秒） */
  time: number;
  /** 拉杆开关状态（barrierId -> 是否扳开） */
  leverOn: Record<string, boolean>;
  /** 正在接触的拉杆键（防站着反复扳） */
  leverTouching: Set<string>;
  /** 蒲公英风扇剩余运行秒数（fanId -> 秒，<=0 为停） */
  fanTimers: Record<string, number>;
  /** 上一帧被踩住的风扇按钮键（只认踩下边沿触发） */
  fanButtonPressed: Set<string>;
  /** 蒲公英种子粒子生成计时 */
  fanSeedTimer: number;
  /** 贴贴爱心计时 */
  togetherTimer: number;
  /** 镜子当前角度下标（puzzleId:mirrorId -> 下标） */
  mirrorAngleIndex: Record<string, number>;
  /** 正在接触的镜子键（防站着反复转） */
  mirrorTouching: Set<string>;
  /** 每束彩虹桥光线的折线路径（puzzleId -> 路径与是否点亮） */
  rainbowBeams: Record<string, RainbowBeamResult>;
  /** 被向日葵传感器点亮打开的挡板 id */
  rainbowLitBarriers: string[];
  /** 逃亡模式当前潮面 y（无 escape 配置时为 WORLD_H，不生效） */
  tideY: number;
  /** 逃亡模式本轮已运行秒数（死亡重开清零，算缓冲期） */
  escapeElapsed: number;
  /** 爱心钻石是否已拿到（无钻石关恒为 false，不影响通关） */
  diamondCollected: boolean;
  /** 拿到钻石的是哪只熊（结算展示用） */
  diamondBy: CharacterId | null;
  /** 本帧事件（音效/UI 消费后清空） */
  events: string[];
}

export function playerRect(p: Player): Rect {
  const def = CHARACTERS[p.id];
  return { x: p.x, y: p.y, w: def.w, h: def.h };
}

export function createPlayer(id: CharacterId, x: number, feetY: number): Player {
  const def = CHARACTERS[id];
  return {
    id,
    x,
    y: feetY - def.h,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    coyote: 0,
    jumpBuffer: 0,
    prevJump: false,
    surface: "platform",
    seesawIndex: -1,
    landTimer: 0,
    happyTimer: 0,
    springGrace: 0,
    dizzyTimer: 0,
    portalCooldown: 0,
    portalLatched: false,
    onIce: false,
  };
}

/** 蜂蜜罐箱子默认边长。 */
export const BOX_DEFAULT_SIZE = 38;
/** 推箱速度上限 px/s：重罐子匀速慢推，松手即停。 */
export const BOX_PUSH_SPEED = 120;
/** 箱子掉池沉底后重生回出生点的延迟秒数。 */
export const BOX_RESPAWN_DELAY = 0.8;

export function boxRect(box: BoxState): Rect {
  return { x: box.x, y: box.y, w: box.w, h: box.h };
}

function createBoxes(level: Level): BoxState[] {
  return (level.boxes ?? []).map((spawn) => {
    const size = spawn.size ?? BOX_DEFAULT_SIZE;
    return {
      x: spawn.x,
      y: spawn.feetY - size,
      vx: 0,
      vy: 0,
      w: size,
      h: size,
      spawnX: spawn.x,
      spawnY: spawn.feetY - size,
      onGround: true,
      hidden: false,
      respawnTimer: 0,
    };
  });
}

/** 饼干崩塌砖默认碎裂秒数（关卡数据 breakAfter 可覆盖）。 */
export const CRUMBLE_DEFAULT_BREAK_AFTER = 0.8;
/** 饼干崩塌砖默认重生秒数（关卡数据 respawnAfter 可覆盖）。 */
export const CRUMBLE_DEFAULT_RESPAWN_AFTER = 3;

function createCrumbles(level: Level): CrumbleState[] {
  return (level.crumbles ?? []).map((brick: CrumbleBrick) => ({
    rect: brick.rect,
    phase: "idle" as const,
    timer: 0,
    breakAfter: brick.breakAfter ?? CRUMBLE_DEFAULT_BREAK_AFTER,
    respawnAfter: brick.respawnAfter ?? CRUMBLE_DEFAULT_RESPAWN_AFTER,
    occupied: false,
    crumbTimer: 0,
  }));
}

/** 饼干砖当前是否可站立（碎裂消失期间不是实体）。 */
export function isCrumbleSolid(brick: CrumbleState): boolean {
  return brick.phase !== "gone";
}

export function createGame(level: Level = LEVEL1): GameState {
  const state: GameState = {
    level,
    players: {
      yier: createPlayer("yier", level.spawns.yier.x, level.spawns.yier.feetY),
      bubu: createPlayer("bubu", level.spawns.bubu.x, level.spawns.bubu.feetY),
    },
    collectibles: level.collectibles.map((g) => ({ ...g, collected: false })),
    boxes: createBoxes(level),
    crumbles: createCrumbles(level),
    openBarriers: [],
    seesawTilts: level.seesaws.map(() => 0),
    particles: [],
    barrierAmounts: Object.fromEntries(level.barriers.map((b) => [b.id, 0])),
    deathMessage: "",
    winHeartTimer: 0,
    deaths: 0,
    won: false,
    lastDeath: null,
    deathTimer: 0,
    time: 0,
    leverOn: {},
    leverTouching: new Set(),
    fanTimers: {},
    fanButtonPressed: new Set(),
    fanSeedTimer: 0,
    mirrorAngleIndex: Object.fromEntries(
      (level.rainbow ?? []).flatMap((puzzle) =>
        puzzle.mirrors.map((m) => [`${puzzle.id}:${m.id}`, m.angleIndex ?? 0]),
      ),
    ),
    mirrorTouching: new Set(),
    rainbowBeams: {},
    rainbowLitBarriers: [],
    tideY: level.escape?.startY ?? WORLD_H,
    escapeElapsed: 0,
    diamondCollected: false,
    diamondBy: null,
    togetherTimer: 0,
    events: [],
  };
  // 出生点若落在传送门触发区内，先闩锁，离开后才能传送（不出生即被传走）
  for (const id of CHARACTER_IDS) {
    state.players[id].portalLatched = portalAt(state, state.players[id]) !== null;
  }
  computeRainbowBeams(state);
  updateMechanisms(state);
  return state;
}

/**
 * 按钮是否被压住：角色脚踩实地且与按钮重叠（跳过按钮不算），
 * 或蜂蜜罐箱子落在按钮上（箱子压按钮同样开挡板/触发风扇）。
 */
export function isButtonPressed(state: GameState, button: Level["buttons"][number]): boolean {
  const byPlayer = CHARACTER_IDS.some((id) => {
    const p = state.players[id];
    return p.onGround && rectsOverlap(playerRect(p), button.rect);
  });
  if (byPlayer) return true;
  return state.boxes.some(
    (box) => !box.hidden && box.onGround && rectsOverlap(boxRect(box), button.rect),
  );
}

export function isBarrierOpen(state: GameState, barrierId: string): boolean {
  return state.openBarriers.includes(barrierId);
}

/** 挡板打开条件：任一关联按钮被踩住、关联拉杆被扳开（保持），或向日葵传感器被光束点亮。 */
export function updateMechanisms(state: GameState): void {
  state.openBarriers = state.level.barriers
    .filter(
      (b) =>
        state.leverOn[b.id] ||
        state.rainbowLitBarriers.includes(b.id) ||
        state.level.buttons.some((btn) => btn.barrierId === b.id && isButtonPressed(state, btn)),
    )
    .map((b) => b.id);
}

/** 云朵移动平台在 t 时刻的碰撞盒（正弦往复，确定性，方便测试）。 */
export function moverRect(mover: Mover, time: number): Rect {
  const offset = Math.sin(time * mover.speed + mover.phase) * mover.range;
  return mover.axis === "x"
    ? { ...mover.rect, x: mover.rect.x + offset }
    : { ...mover.rect, y: mover.rect.y + offset };
}

let particleSeed = 1;
function rand(): number {
  particleSeed = (particleSeed * 16807) % 2147483647;
  return particleSeed / 2147483647;
}

export function spawnParticles(
  state: GameState,
  x: number,
  y: number,
  kind: Particle["kind"],
  colors: string[],
  count: number,
  text?: string,
): void {
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const speed = kind === "dust" ? 30 + rand() * 60 : 50 + rand() * 130;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (kind === "heart" ? 70 : 30),
      life: 0,
      maxLife: kind === "text" ? 1.1 : 0.55 + rand() * 0.5,
      size: kind === "heart" ? 5 + rand() * 5 : 2.5 + rand() * 3.5,
      color: colors[i % colors.length]!,
      kind,
      text,
    });
  }
}

export function updateParticles(state: GameState, dt: number): void {
  for (const pt of state.particles) {
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.kind === "heart" || pt.kind === "text" ? -30 : pt.kind === "seed" ? -60 : 260) * dt;
    pt.vx *= 1 - 1.6 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life < pt.maxLife);
}

/** 元素规则：牛奶池杀布布、蜂蜜池杀一二、苦瓜汁池都杀。 */
export function poolKills(kind: PoolKind, element: ElementKind): boolean {
  if (kind === "bitter") return true;
  return kind !== element;
}

export function collectedCount(state: GameState, element: ElementKind): number {
  return state.collectibles.filter((g) => g.element === element && g.collected).length;
}

export function totalCollectibles(state: GameState, element: ElementKind): number {
  return state.collectibles.filter((g) => g.element === element).length;
}

/** 是否站在自己那扇门前（脚踩实地且身体与门框重叠）。 */
export function isInDoor(state: GameState, id: CharacterId): boolean {
  const p = state.players[id];
  return p.onGround && rectsOverlap(playerRect(p), state.level.doors[id]);
}

/** 死亡重开本关：两人回出生点、收集物重置，死亡计数保留。 */
function resetRun(state: GameState, deadId: CharacterId, poolKind: PoolKind): void {
  const dead = state.players[deadId];
  spawnParticles(
    state,
    dead.x + CHARACTERS[deadId].w / 2,
    dead.y + CHARACTERS[deadId].h / 2,
    "poof",
    ["#ffffff", "#ffd6e0", "#ffe9c9"],
    16,
  );
  state.deaths += 1;
  state.events.push("death");
  state.lastDeath = deadId;
  state.deathTimer = 2.6;
  const name = CHARACTERS[deadId].name;
  const poolName = poolKind === "milk" ? "牛奶池" : poolKind === "honey" ? "蜂蜜池" : "苦瓜汁池";
  const encouragements = ["没事没事，再试一次～", "贴贴一下，继续加油！", "就差一点点啦！"];
  state.deathMessage = `哎呀，${name}掉进${poolName}啦！${encouragements[state.deaths % encouragements.length]}`;
  for (const id of CHARACTER_IDS) {
    const spawn = state.level.spawns[id];
    state.players[id] = createPlayer(id, spawn.x, spawn.feetY);
    state.players[id].dizzyTimer = 1.1;
  }
  for (const g of state.collectibles) g.collected = false;
  state.won = false;
  state.tideY = state.level.escape?.startY ?? WORLD_H;
  state.escapeElapsed = 0;
  state.diamondCollected = false;
  state.diamondBy = null;
  state.seesawTilts = state.level.seesaws.map(() => 0);
  state.leverOn = {};
  state.leverTouching.clear();
  state.fanTimers = {};
  state.fanButtonPressed.clear();
  state.boxes = createBoxes(state.level);
  state.crumbles = createCrumbles(state.level);
  state.mirrorAngleIndex = Object.fromEntries(
    (state.level.rainbow ?? []).flatMap((puzzle) =>
      puzzle.mirrors.map((m) => [`${puzzle.id}:${m.id}`, m.angleIndex ?? 0]),
    ),
  );
  state.mirrorTouching.clear();
  computeRainbowBeams(state);
  for (const id of CHARACTER_IDS) {
    state.players[id].portalLatched = portalAt(state, state.players[id]) !== null;
  }
  updateMechanisms(state);
}

/** 传送后冷却秒数：与「离开触发区才解锁」双重防抖。 */
export const PORTAL_COOLDOWN = 0.6;

/** 角色身体中心当前所在的传送门（中心进框才算进入，擦边走过不触发）。 */
export function portalAt(state: GameState, p: Player): Portal | null {
  const def = CHARACTERS[p.id];
  const cx = p.x + def.w / 2;
  const cy = p.y + def.h / 2;
  return (
    (state.level.portals ?? []).find(
      (portal) =>
        cx >= portal.rect.x && cx <= portal.rect.x + portal.rect.w &&
        cy >= portal.rect.y && cy <= portal.rect.y + portal.rect.h,
    ) ?? null
  );
}

/** 配对门：同 pairId 的另一扇；数据写错只有一扇时返回 null（不传送、不报错）。 */
export function portalPair(state: GameState, portal: Portal): Portal | null {
  return (
    (state.level.portals ?? []).find(
      (other) => other.pairId === portal.pairId && other.id !== portal.id,
    ) ?? null
  );
}

/**
 * 传送门规则（两只熊通用，门色只区分配对）：
 * 中心进入门框 -> 传送到配对门（居中、脚底对齐门底边、速度保留）；
 * 传送后冷却 PORTAL_COOLDOWN 秒，且闩锁住——必须先完全离开触发区、
 * 冷却也结束，再重新进入才能再传，站在出口门里不会来回抖动。
 * 冷却期间重新进入同样会闩锁，要再离开一次，避免冷却结束瞬间被吸走。
 */
export function updatePortals(state: GameState, dt: number): void {
  if (!state.level.portals?.length) return;
  for (const id of CHARACTER_IDS) {
    const p = state.players[id];
    p.portalCooldown = Math.max(0, p.portalCooldown - dt);
    const portal = portalAt(state, p);
    if (!portal) {
      p.portalLatched = false;
      continue;
    }
    if (p.portalLatched || p.portalCooldown > 0) {
      p.portalLatched = true;
      continue;
    }
    const dest = portalPair(state, portal);
    if (!dest) {
      p.portalLatched = true;
      continue;
    }
    const def = CHARACTERS[id];
    const colors = portal.kind === "milk" ? ["#ff8fb8", "#ffffff"] : ["#ffa03d", "#ffd98a"];
    spawnParticles(state, p.x + def.w / 2, p.y + def.h / 2, "spark", colors, 12);
    p.x = dest.rect.x + dest.rect.w / 2 - def.w / 2;
    p.y = dest.rect.y + dest.rect.h - def.h;
    p.portalCooldown = PORTAL_COOLDOWN;
    p.portalLatched = true;
    state.events.push("portal");
    spawnParticles(state, p.x + def.w / 2, p.y + def.h / 2, "spark", colors, 12);
  }
}

/** 蒲公英风扇默认持续秒数（关卡数据 duration 可覆盖）。 */
export const FAN_DEFAULT_DURATION = 5;
/** 蒲公英风扇默认最大上升速度 px/s（关卡数据 power 可覆盖）。 */
export const FAN_DEFAULT_POWER = 250;

export function fanTimeLeft(state: GameState, fanId: string): number {
  return Math.max(0, state.fanTimers[fanId] ?? 0);
}

export function isFanOn(state: GameState, fanId: string): boolean {
  return fanTimeLeft(state, fanId) > 0;
}

/** 开启/重启一轮限时运行（按钮踩下边沿、拉杆开启都走这里）。 */
export function startFan(state: GameState, fan: Fan): void {
  state.fanTimers[fan.id] = fan.duration ?? FAN_DEFAULT_DURATION;
  state.events.push("fan");
}

/**
 * 蒲公英风扇：计时递减、到时自动停；运行中气流区内的熊获得向上加速度，
 * 上升速度封顶 power，水平方向仍可左右飘移（沿用空中移动控制）。
 * 只托熊，不吹蜂蜜罐箱子。
 */
export function updateFans(state: GameState, dt: number): void {
  const fans = state.level.fans ?? [];
  if (!fans.length) return;
  state.fanSeedTimer -= dt;
  for (const fan of fans) {
    const left = state.fanTimers[fan.id] ?? 0;
    if (left <= 0) continue;
    const next = left - dt;
    state.fanTimers[fan.id] = next;
    if (next <= 0) {
      state.fanTimers[fan.id] = 0;
      state.events.push("fan-off");
      continue;
    }
    const power = fan.power ?? FAN_DEFAULT_POWER;
    for (const id of CHARACTER_IDS) {
      const p = state.players[id];
      if (!rectsOverlap(playerRect(p), fan.zone)) continue;
      p.vy = Math.max(p.vy - (GRAVITY + 1500) * dt, -power);
      p.onGround = false;
      p.surface = null;
      // 气流托举期间不截断上升速度（power 配置大于跳跃截断阈值时也成立）
      p.springGrace = Math.max(p.springGrace, 0.12);
    }
    // 蒲公英种子粒子：从花头附近随气流上升
    if (state.fanSeedTimer <= 0) {
      state.particles.push({
        x: fan.zone.x + 6 + rand() * (fan.zone.w - 12),
        y: fan.feetY - 30,
        vx: (rand() - 0.5) * 36,
        vy: -150 - rand() * 90,
        life: 0,
        maxLife: 1.4 + rand() * 0.8,
        size: 3 + rand() * 2.5,
        color: "#ffffff",
        kind: "seed",
      });
    }
  }
  if (state.fanSeedTimer <= 0) state.fanSeedTimer = 0.09;
}

/**
 * 逃亡模式涨潮：缓冲期后潮面匀速上涨；任一熊脚底碰到潮面即失败重开
 * （走 resetRun，潮位与收集物一并复位，死亡计数保留）。
 * 返回 true 表示本帧已因涨潮重开，调用方应跳过后续规则判定。
 */
export function updateEscape(state: GameState, dt: number): boolean {
  const cfg = state.level.escape;
  if (!cfg || state.won) return false;
  state.escapeElapsed += dt;
  const delay = cfg.delay ?? 2;
  if (state.escapeElapsed > delay) {
    state.tideY = Math.max(0, state.tideY - cfg.riseSpeed * dt);
  }
  for (const id of CHARACTER_IDS) {
    const p = state.players[id];
    const feetY = p.y + CHARACTERS[id].h;
    if (feetY >= state.tideY) {
      resetRun(state, id, "bitter");
      state.deathMessage = `哎呀，苦瓜汁涨潮追上${CHARACTERS[id].name}啦！快往高处跑～`;
      return true;
    }
  }
  return false;
}

function applyRules(state: GameState): void {
  // 收集收集物：只有同元素能吃，对方碰到不收集
  for (const id of CHARACTER_IDS) {
    const p = state.players[id];
    const element = CHARACTERS[id].element;
    for (const g of state.collectibles) {
      if (g.collected || g.element !== element) continue;
      const itemRect: Rect = { x: g.x - 11, y: g.y - 11, w: 22, h: 22 };
      if (rectsOverlap(playerRect(p), itemRect)) {
        g.collected = true;
        p.happyTimer = 0.9;
        state.events.push("collect");
        const isTanghulu = g.element === "milk";
        spawnParticles(
          state,
          g.x,
          g.y,
          "heart",
          isTanghulu ? ["#ff8fab", "#d93a2b", "#ffd93d"] : ["#ffa03d", "#ffd98a", "#ff8fab"],
          12,
        );
        spawnParticles(state, g.x, g.y - 18, "text", [isTanghulu ? "#d93a2b" : "#e07b2a"], 1,
          isTanghulu ? "+1 糖葫芦" : "+1 大鸡腿");
      }
    }
  }

  // 池子死亡：任意一人死，本关重开
  for (const id of CHARACTER_IDS) {
    const p = state.players[id];
    const element = CHARACTERS[id].element;
    for (const pool of state.level.pools) {
      // 脚底真正浸入液面才算碰池，跳跃擦过池面/池边不误杀（判定比视觉窄 6px）
      const lethalRect: Rect = {
        x: pool.rect.x + 6,
        y: pool.rect.y,
        w: pool.rect.w - 12,
        h: pool.rect.h,
      };
      const feetInPool =
        rectsOverlap(playerRect(p), lethalRect) && p.y + CHARACTERS[id].h > pool.rect.y + 8;
      if (poolKills(pool.kind, element) && feetInPool) {
        resetRun(state, id, pool.kind);
        return;
      }
    }
  }

  // 爱心钻石：任意一只熊碰到即拿到，解锁出口双门
  const diamond = state.level.heartDiamond;
  if (diamond && !state.diamondCollected) {
    for (const id of CHARACTER_IDS) {
      const itemRect: Rect = { x: diamond.x - 16, y: diamond.y - 16, w: 32, h: 32 };
      if (rectsOverlap(playerRect(state.players[id]), itemRect)) {
        state.diamondCollected = true;
        state.diamondBy = id;
        state.players[id].happyTimer = 1.2;
        state.events.push("diamond");
        spawnParticles(state, diamond.x, diamond.y, "heart", ["#ff5d8f", "#ffb7c9", "#a2d2ff"], 18);
        spawnParticles(state, diamond.x, diamond.y - 26, "text", ["#e75480"], 1, "💎♥ 爱心钻石！双门解锁");
        break;
      }
    }
  }

  // 双门通关：两人同时站在各自门前；爱心钻石关必须先拿到钻石才解锁
  const diamondOk = !state.level.heartDiamond || state.diamondCollected;
  if (diamondOk && isInDoor(state, "yier") && isInDoor(state, "bubu") && !state.won) {
    state.won = true;
    state.events.push("win");
  }
}

/** 跷跷板在 x 处的表面 y。 */
export function seesawSurfaceY(seesaw: Seesaw, tilt: number, x: number): number {
  return seesaw.cy + tilt * (x - seesaw.cx);
}

/**
 * 跷跷板倾斜：站人一端下沉、另一端翘起。
 * 按力矩（离支点距离 x 体重，布布稍重）决定方向；没人站时靠摩擦保持倾斜，
 * 这样先被抬上去的人走后，伙伴还能跳上翘起的一端借力上顶层。
 */
export function updateSeesaws(state: GameState, dt: number): void {
  state.level.seesaws.forEach((seesaw, i) => {
    let torque = 0;
    let anyone = false;
    for (const id of CHARACTER_IDS) {
      const p = state.players[id];
      if (p.surface !== "seesaw" || p.seesawIndex !== i || !p.onGround) continue;
      anyone = true;
      const centerX = p.x + CHARACTERS[id].w / 2;
      const mass = id === "bubu" ? 1.15 : 1;
      torque += ((centerX - seesaw.cx) / seesaw.halfLength) * mass;
    }
    if (anyone && Math.abs(torque) > 0.05) {
      const target = torque > 0 ? seesaw.maxTilt : -seesaw.maxTilt;
      const rate = 0.45 * dt;
      const cur = state.seesawTilts[i]!;
      state.seesawTilts[i] = cur + Math.max(-rate, Math.min(rate, target - cur));
    }
    // 站在板上的人随板面升降
    for (const id of CHARACTER_IDS) {
      const p = state.players[id];
      if (p.surface !== "seesaw" || p.seesawIndex !== i || !p.onGround) continue;
      const centerX = p.x + CHARACTERS[id].w / 2;
      if (Math.abs(centerX - seesaw.cx) > seesaw.halfLength + 6) {
        p.surface = null;
        p.onGround = false;
        continue;
      }
      p.y = seesawSurfaceY(seesaw, state.seesawTilts[i]!, centerX) - CHARACTERS[id].h;
      p.vy = 0;
    }
  });
}

/** 当前所有静态实体碰撞盒：平台 + 云朵平台 + 未碎的饼干砖 + 关闭状态的挡板（箱子单独处理，可推动）。 */
export function getSolids(state: GameState): Rect[] {
  return [
    ...state.level.platforms,
    ...state.crumbles.filter(isCrumbleSolid).map((b) => b.rect),
    ...(state.level.movers ?? []).map((m) => moverRect(m, state.time)),
    ...state.level.barriers.filter((b) => !isBarrierOpen(state, b.id)).map((b) => b.rect),
  ];
}

/** 站在箱顶的角色随箱子横向移动一起走。 */
function carryRiders(state: GameState, box: BoxState, oldX: number, dx: number): void {
  if (dx === 0) return;
  for (const id of CHARACTER_IDS) {
    const p = state.players[id];
    const feet = p.y + CHARACTERS[id].h;
    const standing =
      Math.abs(feet - box.y) < 6 && p.x + CHARACTERS[id].w > oldX && p.x < oldX + box.w;
    if (standing) p.x += dx;
  }
}

/**
 * 尝试横向移动箱子 dx：被平台/关闭的挡板/其它箱子/世界边界挡住时只移动到贴边为止。
 * 返回实际移动距离。推箱与箱子自身滑动都走这里，保证不穿墙、不叠箱。
 */
function tryMoveBoxX(state: GameState, box: BoxState, dx: number): number {
  if (dx === 0) return 0;
  const oldX = box.x;
  let newX = Math.max(0, Math.min(box.x + dx, WORLD_W - box.w));
  const obstacles = [
    ...getSolids(state),
    ...state.boxes.filter((b) => b !== box && !b.hidden).map(boxRect),
  ];
  for (const s of obstacles) {
    if (!rectsOverlap({ x: newX, y: box.y, w: box.w, h: box.h }, s)) continue;
    newX = dx > 0 ? Math.min(newX, s.x - box.w) : Math.max(newX, s.x + s.w);
  }
  // 已与障碍重叠等异常情况：不允许反向移动
  if ((dx > 0 && newX < oldX) || (dx < 0 && newX > oldX)) newX = oldX;
  box.x = newX;
  carryRiders(state, box, oldX, newX - oldX);
  return newX - oldX;
}

/** 箱子掉进任意池子：沉底消失，延迟后重生回出生点（不扣死亡、不重开）。 */
function checkBoxPools(state: GameState): void {
  for (const box of state.boxes) {
    if (box.hidden) continue;
    const cx = box.x + box.w / 2;
    const inPool = state.level.pools.some(
      (pool) =>
        cx > pool.rect.x && cx < pool.rect.x + pool.rect.w &&
        box.y + box.h > pool.rect.y + 6,
    );
    if (inPool || box.y > WORLD_H + 80) {
      box.hidden = true;
      box.respawnTimer = BOX_RESPAWN_DELAY;
      box.vx = 0;
      box.vy = 0;
      state.events.push("box-splash");
      spawnParticles(state, cx, box.y + box.h / 2, "poof",
        ["#ffd98a", "#ffa03d", "#ffffff"], 14);
    }
  }
}

/**
 * 蜂蜜罐箱子物理：重力下落、落在平台/挡板/其它箱子上；
 * 地面摩擦大，滑动很快停下（推挤本身是匀速慢推，见 stepPlayer）。
 */
export function updateBoxes(state: GameState, dt: number): void {
  for (const box of state.boxes) {
    if (box.hidden) {
      box.respawnTimer -= dt;
      if (box.respawnTimer <= 0) {
        box.x = box.spawnX;
        box.y = box.spawnY;
        box.vx = 0;
        box.vy = 0;
        box.hidden = false;
        box.onGround = false;
        state.events.push("box-respawn");
        spawnParticles(state, box.x + box.w / 2, box.y + box.h / 2, "poof",
          ["#ffd98a", "#ffffff"], 10);
      }
      continue;
    }
    // 摩擦：地面衰减快，空中只有轻微阻力
    const friction = box.onGround ? 1600 : 120;
    if (box.vx > 0) box.vx = Math.max(0, box.vx - friction * dt);
    else if (box.vx < 0) box.vx = Math.min(0, box.vx + friction * dt);
    if (box.vx !== 0) {
      const moved = tryMoveBoxX(state, box, box.vx * dt);
      if (Math.abs(moved) < Math.abs(box.vx * dt) - 0.001) box.vx = 0;
    }
    // 重力 + 落地
    box.vy = Math.min(box.vy + GRAVITY * dt, MAX_FALL_SPEED);
    const prevBottom = box.y + box.h;
    box.y += box.vy * dt;
    box.onGround = false;
    const obstacles = [
      ...getSolids(state),
      ...state.boxes.filter((b) => b !== box && !b.hidden).map(boxRect),
    ];
    for (const s of obstacles) {
      if (!rectsOverlap(boxRect(box), s)) continue;
      if (box.vy >= 0 && prevBottom <= s.y + Math.max(18, box.vy * dt + 2)) {
        box.y = s.y - box.h;
        box.vy = 0;
        box.onGround = true;
      } else if (box.vy < 0) {
        box.y = s.y + s.h;
        box.vy = 0;
      } else {
        box.y = s.y - box.h;
        box.vy = 0;
        box.onGround = true;
      }
    }
  }
  checkBoxPools(state);
}

/** 是否站在饼干砖面上：脚踩实地、脚底贴砖顶、横向有实际重叠。 */
function standingOnCrumble(feetY: number, x: number, w: number, brick: CrumbleState): boolean {
  const overlapX = Math.min(x + w, brick.rect.x + brick.rect.w) - Math.max(x, brick.rect.x);
  return overlapX > 4 && feetY >= brick.rect.y - 2 && feetY <= brick.rect.y + 6;
}

/**
 * 饼干崩塌砖规则：
 * - 任意一只熊或蜂蜜罐箱子站上砖面，立即开始碎裂计时（breakAfter 秒）；
 *   计时一旦开始不回头：中途跳开照样碎，两只熊/箱子同站也不加速。
 * - 碎裂瞬间砖消失（碎屑粒子 + 音效事件），站上面的人/箱子下一帧掉落；
 *   respawnAfter 秒后原地重生，若重生位置正被人物/箱子占着则等空出来。
 * - 没被踩过的砖永远完好。
 */
export function updateCrumbles(state: GameState, dt: number): void {
  for (const brick of state.crumbles) {
    const byPlayer = CHARACTER_IDS.some((id) => {
      const p = state.players[id];
      return p.onGround && standingOnCrumble(p.y + CHARACTERS[id].h, p.x, CHARACTERS[id].w, brick);
    });
    const byBox = state.boxes.some(
      (box) => !box.hidden && box.onGround && standingOnCrumble(box.y + box.h, box.x, box.w, brick),
    );
    brick.occupied = byPlayer || byBox;

    if (brick.phase === "idle") {
      if (brick.occupied) {
        brick.phase = "cracking";
        brick.timer = brick.breakAfter;
        brick.crumbTimer = 0;
        state.events.push("crumble-crack");
      }
      continue;
    }
    if (brick.phase === "cracking") {
      brick.timer -= dt;
      // 碎裂前持续掉饼干碎屑，提示快碎了
      brick.crumbTimer -= dt;
      if (brick.crumbTimer <= 0) {
        brick.crumbTimer = 0.14;
        spawnParticles(state, brick.rect.x + brick.rect.w / 2, brick.rect.y + 4, "dust",
          ["#c98a4b", "#e8b877", "#8a5a2b"], 3);
      }
      if (brick.timer <= 0) {
        brick.phase = "gone";
        brick.timer = brick.respawnAfter;
        state.events.push("crumble-break");
        spawnParticles(state, brick.rect.x + brick.rect.w / 2, brick.rect.y + brick.rect.h / 2,
          "dust", ["#c98a4b", "#e8b877", "#8a5a2b", "#fff3d6"], 18);
      }
      continue;
    }
    // gone：等重生；位置被占着就顺延，避免把人/箱子挤飞
    brick.timer -= dt;
    if (brick.timer <= 0) {
      const blocked =
        CHARACTER_IDS.some((id) => rectsOverlap(playerRect(state.players[id]), brick.rect)) ||
        state.boxes.some((box) => !box.hidden && rectsOverlap(boxRect(box), brick.rect));
      if (!blocked) {
        brick.phase = "idle";
        brick.timer = 0;
        state.events.push("crumble-respawn");
        spawnParticles(state, brick.rect.x + brick.rect.w / 2, brick.rect.y + brick.rect.h / 2,
          "poof", ["#fff3d6", "#e8b877"], 8);
      }
    }
  }
}

/** 布布在冰面上的起步/加速（px/s^2）：毛厚脚掌滑，起步明显比普通地面（3000）慢。 */
export const ICE_ACCEL = 420;
/** 布布在冰面上的刹车/反向减速（px/s^2）：松手或反打方向都要滑一段才停（满速刹车约滑 80px）。 */
export const ICE_BRAKE_ACCEL = 300;

/**
 * 角色是否站在冰面上：脚踩实地、脚底贴冰面顶、身体中心落在冰面横向范围内。
 * 规则：一二脚掌抓地，冰面上摩擦与普通地面相同（站稳）；
 * 布布毛厚打滑，起步加速 ICE_ACCEL、刹车 ICE_BRAKE_ACCEL，最高速与跳跃不变，
 * 离开冰面（中心滑出范围或跳起落地到普通地面）立刻恢复正常摩擦。
 */
export function playerOnIce(state: GameState, p: Player): boolean {
  if (!p.onGround) return false;
  const def = CHARACTERS[p.id];
  const feetY = p.y + def.h;
  const centerX = p.x + def.w / 2;
  return (state.level.iceZones ?? []).some(
    (zone) =>
      centerX >= zone.rect.x && centerX <= zone.rect.x + zone.rect.w &&
      feetY >= zone.rect.y - 2 && feetY <= zone.rect.y + 6,
  );
}

/** 彩虹桥光束的折线路径与是否照亮向日葵传感器（渲染与测试用）。 */
export interface RainbowBeamResult {
  points: Array<{ x: number; y: number }>;
  lit: boolean;
}

/** 镜面默认长度。 */
export const MIRROR_DEFAULT_LENGTH = 56;
/** 向日葵传感器默认半径。 */
export const SUNFLOWER_DEFAULT_RADIUS = 26;
/** 碰镜子判定半径：角色身体与镜面中心距离在此内算碰到。 */
export const MIRROR_TOUCH_RADIUS = 36;
/** 光束最多反射次数。 */
export const RAINBOW_MAX_BOUNCES = 4;

function mirrorKey(puzzleId: string, mirrorId: string): string {
  return `${puzzleId}:${mirrorId}`;
}

/** 镜子当前角度（度）。 */
export function mirrorAngleDeg(state: GameState, puzzle: RainbowPuzzle, mirror: RainbowMirror): number {
  const index = state.mirrorAngleIndex[mirrorKey(puzzle.id, mirror.id)] ?? mirror.angleIndex ?? 0;
  return mirror.angles[((index % mirror.angles.length) + mirror.angles.length) % mirror.angles.length] ?? 0;
}

interface Vec { x: number; y: number }

/** 射线与矩形求交：返回最近交点距离 t（>eps），不交返回 null。 */
function rayRectT(origin: Vec, dir: Vec, rect: Rect): number | null {
  let tMin = 0;
  let tMax = Infinity;
  for (const axis of ["x", "y"] as const) {
    const o = origin[axis];
    const d = dir[axis];
    const lo = rect[axis];
    const hi = rect[axis] + (axis === "x" ? rect.w : rect.h);
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return null;
    } else {
      let t1 = (lo - o) / d;
      let t2 = (hi - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }
  return tMin > 1e-4 ? tMin : null;
}

/** 射线与圆求交：返回进入圆的距离 t，不交返回 null。 */
function rayCircleT(origin: Vec, dir: Vec, cx: number, cy: number, r: number): number | null {
  const ox = origin.x - cx;
  const oy = origin.y - cy;
  const b = ox * dir.x + oy * dir.y;
  const c = ox * ox + oy * oy - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 1e-4 ? t : null;
}

/** 射线与线段求交：返回距离 t，不交/平行返回 null。 */
function raySegmentT(origin: Vec, dir: Vec, a: Vec, b: Vec): number | null {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const denom = dir.x * ey - dir.y * ex;
  if (Math.abs(denom) < 1e-9) return null;
  const dx = a.x - origin.x;
  const dy = a.y - origin.y;
  const t = (dx * ey - dy * ex) / denom;
  const u = (dx * dir.y - dy * dir.x) / denom;
  return t > 1e-4 && u >= 0 && u <= 1 ? t : null;
}

/**
 * 计算一束彩虹桥光线的折线路径：
 * 直线前进，遇镜面按反射定律折转（双面都反，最多 RAINBOW_MAX_BOUNCES 次），
 * 遇平台/云朵平台/未碎饼干砖/关闭挡板/蜂蜜罐箱子/跷跷板面被挡住停下
 * （传感器要开的那块挡板不挡自己的光），照进向日葵传感器圆内即 lit。
 */
export function traceRainbowBeam(state: GameState, puzzle: RainbowPuzzle): RainbowBeamResult {
  const sensorR = puzzle.sensor.radius ?? SUNFLOWER_DEFAULT_RADIUS;
  const blockerRects: Rect[] = [
    ...state.level.platforms,
    ...state.crumbles.filter(isCrumbleSolid).map((b) => b.rect),
    ...(state.level.movers ?? []).map((m) => moverRect(m, state.time)),
    ...state.level.barriers
      .filter((b) => b.id !== puzzle.sensor.barrierId && !isBarrierOpen(state, b.id))
      .map((b) => b.rect),
    ...state.boxes.filter((box) => !box.hidden).map(boxRect),
  ];
  const blockerSegments: Array<[Vec, Vec]> = state.level.seesaws.map((seesaw, i) => {
    const tilt = state.seesawTilts[i] ?? 0;
    return [
      { x: seesaw.cx - seesaw.halfLength, y: seesawSurfaceY(seesaw, tilt, seesaw.cx - seesaw.halfLength) },
      { x: seesaw.cx + seesaw.halfLength, y: seesawSurfaceY(seesaw, tilt, seesaw.cx + seesaw.halfLength) },
    ];
  });

  const points: Vec[] = [{ x: puzzle.source.x, y: puzzle.source.y }];
  let origin: Vec = { x: puzzle.source.x, y: puzzle.source.y };
  const startRad = (puzzle.source.angleDeg * Math.PI) / 180;
  let dir: Vec = { x: Math.cos(startRad), y: Math.sin(startRad) };
  let lastMirrorId: string | null = null;
  let lit = false;

  for (let bounce = 0; bounce <= RAINBOW_MAX_BOUNCES; bounce++) {
    let bestT = Infinity;
    let hitKind: "sensor" | "mirror" | "block" | "bounds" = "bounds";
    let hitMirror: RainbowMirror | null = null;

    const sensorT = rayCircleT(origin, dir, puzzle.sensor.x, puzzle.sensor.y, sensorR);
    if (sensorT !== null && sensorT < bestT) { bestT = sensorT; hitKind = "sensor"; }
    for (const mirror of puzzle.mirrors) {
      if (mirror.id === lastMirrorId) continue; // 刚反射离开的镜子不立刻再命中
      const rad = (mirrorAngleDeg(state, puzzle, mirror) * Math.PI) / 180;
      const half = (mirror.length ?? MIRROR_DEFAULT_LENGTH) / 2;
      const a = { x: mirror.x - Math.cos(rad) * half, y: mirror.y - Math.sin(rad) * half };
      const b = { x: mirror.x + Math.cos(rad) * half, y: mirror.y + Math.sin(rad) * half };
      const t = raySegmentT(origin, dir, a, b);
      if (t !== null && t < bestT) { bestT = t; hitKind = "mirror"; hitMirror = mirror; }
    }
    for (const rect of blockerRects) {
      const t = rayRectT(origin, dir, rect);
      if (t !== null && t < bestT) { bestT = t; hitKind = "block"; hitMirror = null; }
    }
    for (const [a, b] of blockerSegments) {
      const t = raySegmentT(origin, dir, a, b);
      if (t !== null && t < bestT) { bestT = t; hitKind = "block"; hitMirror = null; }
    }
    // 世界边界兜底：光束射出画面即停
    let exitT = Infinity;
    if (dir.x > 1e-9) exitT = Math.min(exitT, (WORLD_W - origin.x) / dir.x);
    if (dir.x < -1e-9) exitT = Math.min(exitT, (0 - origin.x) / dir.x);
    if (dir.y > 1e-9) exitT = Math.min(exitT, (WORLD_H - origin.y) / dir.y);
    if (dir.y < -1e-9) exitT = Math.min(exitT, (0 - origin.y) / dir.y);
    if (exitT < bestT) { bestT = exitT; hitKind = "bounds"; hitMirror = null; }

    const hit = { x: origin.x + dir.x * bestT, y: origin.y + dir.y * bestT };
    points.push(hit);
    if (hitKind === "sensor") { lit = true; break; }
    if (hitKind !== "mirror" || !hitMirror) break;
    // 反射：d' = d - 2(d·n)n，n 为镜面法线
    const rad = (mirrorAngleDeg(state, puzzle, hitMirror) * Math.PI) / 180;
    const nx = -Math.sin(rad);
    const ny = Math.cos(rad);
    const dot = dir.x * nx + dir.y * ny;
    dir = { x: dir.x - 2 * dot * nx, y: dir.y - 2 * dot * ny };
    const len = Math.hypot(dir.x, dir.y) || 1;
    dir = { x: dir.x / len, y: dir.y / len };
    origin = { x: hit.x + dir.x * 0.6, y: hit.y + dir.y * 0.6 };
    lastMirrorId = hitMirror.id;
  }
  return { points, lit };
}

/** 重新计算所有光束路径与被点亮的挡板（不处理碰镜子与事件）。 */
export function computeRainbowBeams(state: GameState): void {
  state.rainbowBeams = {};
  const litBarriers: string[] = [];
  for (const puzzle of state.level.rainbow ?? []) {
    const result = traceRainbowBeam(state, puzzle);
    state.rainbowBeams[puzzle.id] = result;
    if (result.lit && puzzle.sensor.barrierId) litBarriers.push(puzzle.sensor.barrierId);
  }
  state.rainbowLitBarriers = litBarriers;
}

/**
 * 彩虹桥光线每帧推进：碰镜子转角度（边沿触发，离开再碰才再转），
 * 然后重算光束（云朵平台/饼干砖/箱子移动都可能挡光），点亮状态变化发事件。
 */
export function updateRainbow(state: GameState): void {
  const puzzles = state.level.rainbow ?? [];
  if (!puzzles.length) return;
  for (const puzzle of puzzles) {
    for (const mirror of puzzle.mirrors) {
      const key = mirrorKey(puzzle.id, mirror.id);
      const touching = CHARACTER_IDS.some((id) => {
        const rect = playerRect(state.players[id]);
        const closestX = Math.max(rect.x, Math.min(mirror.x, rect.x + rect.w));
        const closestY = Math.max(rect.y, Math.min(mirror.y, rect.y + rect.h));
        return Math.hypot(mirror.x - closestX, mirror.y - closestY) <= MIRROR_TOUCH_RADIUS;
      });
      if (touching && !state.mirrorTouching.has(key)) {
        const cur = state.mirrorAngleIndex[key] ?? mirror.angleIndex ?? 0;
        state.mirrorAngleIndex[key] = (cur + 1) % mirror.angles.length;
        state.events.push("mirror");
        spawnParticles(state, mirror.x, mirror.y, "spark", ["#ffd93d", "#a2d2ff", "#ff8fab"], 10);
      }
      if (touching) state.mirrorTouching.add(key);
      else state.mirrorTouching.delete(key);
    }
  }
  const wasLit = new Set(state.rainbowLitBarriers);
  computeRainbowBeams(state);
  for (const puzzle of puzzles) {
    const barrierId = puzzle.sensor.barrierId;
    if (!barrierId) continue;
    const nowLit = state.rainbowLitBarriers.includes(barrierId);
    if (nowLit && !wasLit.has(barrierId)) {
      state.events.push("rainbow-on");
      spawnParticles(state, puzzle.sensor.x, puzzle.sensor.y, "spark",
        ["#ff8fab", "#ffd93d", "#95d5b2", "#a2d2ff"], 16);
    } else if (!nowLit && wasLit.has(barrierId)) {
      state.events.push("rainbow-off");
    }
  }
}

function stepPlayer(state: GameState, p: Player, input: PlayerInput, dt: number): void {
  const def = CHARACTERS[p.id];
  const solids = getSolids(state);

  // 移动加速度：起步/停步有惯性但不拖沓。
  // 冰面规则：布布打滑（起步慢、刹车滑远），一二站稳（摩擦照常）；空中控制不受冰面影响。
  const targetVx = (input.right ? MOVE_SPEED : 0) - (input.left ? MOVE_SPEED : 0);
  p.onIce = playerOnIce(state, p);
  let accel = p.onGround ? 3000 : 2000;
  if (p.onIce && p.id === "bubu") {
    const speedingUp = targetVx !== 0 && Math.sign(p.vx || targetVx) === Math.sign(targetVx);
    accel = speedingUp ? ICE_ACCEL : ICE_BRAKE_ACCEL;
  }
  if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
  else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
  if (input.left && !input.right) p.facing = -1;
  if (input.right && !input.left) p.facing = 1;

  // 跳跃：按下边沿进缓冲，离地短时间内仍可跳（土狼时间）
  if (input.jump && !p.prevJump) p.jumpBuffer = 0.1;
  else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.prevJump = input.jump;
  if (p.onGround) p.coyote = 0.08;
  else p.coyote = Math.max(0, p.coyote - dt);

  if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0)) {
    p.vy = -JUMP_VELOCITY;
    p.onGround = false;
    p.surface = null;
    p.coyote = 0;
    p.jumpBuffer = 0;
    state.events.push("jump");
  }
  // 松开跳跃键提前截断上升，实现可变跳高
  if (!input.jump && p.vy < -260 && p.springGrace <= 0) p.vy = -260;
  p.springGrace = Math.max(0, p.springGrace - dt);

  p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL_SPEED);

  // X 轴移动 + 侧撞
  p.x += p.vx * dt;
  for (const s of solids) {
    if (!rectsOverlap(playerRect(p), s)) continue;
    if (p.vx > 0) p.x = s.x - def.w;
    else if (p.vx < 0) p.x = s.x + s.w;
    else {
      // 静止时被挤进实体（如挡板关闭）：推向较近一侧
      const pushLeft = p.x + def.w - s.x;
      const pushRight = s.x + s.w - p.x;
      p.x = pushLeft < pushRight ? s.x - def.w : s.x + s.w;
    }
    p.vx = 0;
  }
  // 蜂蜜罐箱子推挤：脚踩实地且按住朝向箱子的方向键才能推，匀速慢推（上限 BOX_PUSH_SPEED），
  // 箱子被墙/挡板/其它箱子挡住时人也停下；空中撞上箱子只会被挡开，不能空中推。
  for (const box of state.boxes) {
    if (box.hidden || !rectsOverlap(playerRect(p), boxRect(box))) continue;
    const verticalOverlap =
      Math.min(p.y + def.h, box.y + box.h) - Math.max(p.y, box.y);
    if (verticalOverlap < 12) continue; // 只是脚底擦过箱顶，交给 Y 轴落地处理
    const dir = p.x + def.w / 2 < box.x + box.w / 2 ? 1 : -1;
    const pushing =
      p.onGround && (dir > 0 ? input.right && !input.left : input.left && !input.right);
    if (pushing) {
      const penetration = dir > 0 ? p.x + def.w - box.x : box.x + box.w - p.x;
      const desired = dir * Math.min(Math.max(penetration, 0), BOX_PUSH_SPEED * dt);
      const moved = tryMoveBoxX(state, box, desired);
      p.x = dir > 0 ? box.x - def.w : box.x + box.w;
      p.vx = dt > 0 ? moved / dt : 0;
      box.vx = 0; // 重罐子摩擦大：只在被推时动，松手即停，不滑行
    } else {
      p.x = dir > 0 ? box.x - def.w : box.x + box.w;
      if (Math.sign(p.vx) === dir) p.vx = 0;
    }
  }
  p.x = Math.max(0, Math.min(p.x, WORLD_W - def.w));

  // Y 轴移动 + 落地/顶头
  const prevFeet = p.y + def.h;
  const fallSpeed = p.vy;
  p.y += p.vy * dt;
  const wasGround = p.onGround;
  p.onGround = false;
  const prevSurface = p.surface;
  p.surface = null;
  for (const s of solids) {
    if (!rectsOverlap(playerRect(p), s)) continue;
    if (p.vy >= 0 && p.y + def.h - s.y <= Math.max(18, p.vy * dt + 2)) {
      p.y = s.y - def.h;
      p.vy = 0;
      p.onGround = true;
      p.surface = "platform";
    } else if (p.vy < 0) {
      p.y = s.y + s.h;
      p.vy = 0;
    } else if (!wasGround) {
      // 高速侧向切入平台内部的兜底：按穿透深度最小方向推出
      p.y = s.y - def.h;
      p.vy = 0;
      p.onGround = true;
      p.surface = "platform";
    }
  }

  // 蜂蜜罐箱子箱顶：下落踩中可站立垫脚；从下方顶到箱底会被挡住
  for (const box of state.boxes) {
    if (box.hidden) continue;
    const overlapX = p.x + def.w > box.x && p.x < box.x + box.w;
    if (!overlapX) continue;
    if (p.vy >= 0 && prevFeet <= box.y + 8 && p.y + def.h >= box.y) {
      p.y = box.y - def.h;
      p.vy = 0;
      p.onGround = true;
      p.surface = "box";
    } else if (p.vy < 0 && prevFeet - def.h >= box.y + box.h - 8 && p.y < box.y + box.h) {
      p.y = box.y + box.h;
      p.vy = 0;
    }
  }

  // 棉花糖蹦床：下落踩中就弹高高
  if (p.vy >= 0) {
    for (const spring of state.level.springs ?? []) {
      const feet = p.y + def.h;
      const overlapX = p.x + def.w > spring.rect.x && p.x < spring.rect.x + spring.rect.w;
      if (overlapX && feet >= spring.rect.y && feet <= spring.rect.y + 22) {
        p.y = spring.rect.y - def.h;
        p.vy = -spring.power;
        p.onGround = false;
        p.surface = null;
        p.happyTimer = 0.7;
        p.springGrace = 0.45;
        state.events.push("spring");
        spawnParticles(state, p.x + def.w / 2, spring.rect.y, "heart", ["#ffb7c9", "#ffffff"], 6);
        break;
      }
    }
  }

  // 跷跷板板面：下落时脚底穿过板面则站上板（容差覆盖沿斜面行走）
  if (!p.onGround && p.vy >= 0) {
    const centerX = p.x + def.w / 2;
    state.level.seesaws.forEach((seesaw, i) => {
      if (p.onGround) return;
      if (Math.abs(centerX - seesaw.cx) > seesaw.halfLength) return;
      const surfaceY = seesawSurfaceY(seesaw, state.seesawTilts[i]!, centerX);
      const feet = p.y + def.h;
      const tolerance = prevSurface === "seesaw" ? 8 : 2;
      if (prevFeet <= surfaceY + tolerance && feet >= surfaceY - 2) {
        p.y = surfaceY - def.h;
        p.vy = 0;
        p.onGround = true;
        p.surface = "seesaw";
        p.seesawIndex = i;
      }
    });
  }

  if (p.onGround && !wasGround && fallSpeed > 380) {
    p.landTimer = 0.18;
    spawnParticles(state, p.x + def.w / 2, p.y + def.h, "dust", ["#d9c7a7", "#fff3d6"], 6);
  }
  p.landTimer = Math.max(0, p.landTimer - dt);
  p.happyTimer = Math.max(0, p.happyTimer - dt);
  p.dizzyTimer = Math.max(0, p.dizzyTimer - dt);

  // 兜底：掉出画面下方则回到出生点（正常关卡有地面，不应触发）
  if (p.y > WORLD_H + 80) {
    const spawn = state.level.spawns[p.id];
    const fresh = createPlayer(p.id, spawn.x, spawn.feetY);
    Object.assign(p, fresh);
  }
}

export function stepGame(
  state: GameState,
  inputs: Record<CharacterId, PlayerInput>,
  dt: number,
): void {
  state.time += dt;
  state.deathTimer = Math.max(0, state.deathTimer - dt);
  updateParticles(state, dt);
  for (const b of state.level.barriers) {
    const target = isBarrierOpen(state, b.id) ? 1 : 0;
    const cur = state.barrierAmounts[b.id] ?? 0;
    state.barrierAmounts[b.id] =
      cur + Math.max(-3.2 * dt, Math.min(3.2 * dt, target - cur));
  }
  if (state.won) {
    // 通关爱心雨
    state.winHeartTimer -= dt;
    if (state.winHeartTimer <= 0) {
      state.winHeartTimer = 0.14;
      const door = rand() > 0.5 ? state.level.doors.yier : state.level.doors.bubu;
      spawnParticles(state, door.x + door.w / 2, door.y + 10, "heart",
        ["#ff8fab", "#ffb7c9", "#ffd93d"], 3);
    }
    return; // 通关后冻结操作，按 R 重开
  }
  // 云朵平台载人：站在上面的人随平台位移一起走
  const movers = state.level.movers ?? [];
  if (movers.length) {
    const prevTime = state.time - dt;
    for (const id of CHARACTER_IDS) {
      const p = state.players[id];
      if (!p.onGround) continue;
      const feet = p.y + CHARACTERS[id].h;
      movers.forEach((m) => {
        const before = moverRect(m, prevTime);
        const after = moverRect(m, state.time);
        const standing =
          Math.abs(feet - before.y) < 6 && p.x + CHARACTERS[id].w > before.x && p.x < before.x + before.w;
        if (standing) {
          p.x += after.x - before.x;
          p.y += after.y - before.y;
        }
      });
    }
  }
  updateMechanisms(state);
  updateSeesaws(state, dt);
  updateFans(state, dt);
  updateBoxes(state, dt);
  for (const id of CHARACTER_IDS) {
    stepPlayer(state, state.players[id], inputs[id], dt);
  }
  // 饼干崩塌砖：按本帧站立状态推进碎裂/重生计时
  updateCrumbles(state, dt);
  // 彩虹桥光线：碰镜子转角度 + 重算光束（挡光物移动也实时生效）
  updateRainbow(state);
  // 拉杆：身体碰到拉杆区且本帧新进入才切换（站着不动不会反复扳）
  for (const lever of state.level.levers ?? []) {
    const zone: Rect = { x: lever.x - 16, y: lever.feetY - 52, w: 32, h: 52 };
    const touching = CHARACTER_IDS.some((id) => rectsOverlap(playerRect(state.players[id]), zone));
    const key = `${lever.barrierId ?? lever.fanId}:${lever.x}`;
    const wasTouching = state.leverTouching.has(key);
    if (touching && !wasTouching) {
      if (lever.barrierId) {
        state.leverOn[lever.barrierId] = !state.leverOn[lever.barrierId];
        state.events.push("lever");
      } else if (lever.fanId) {
        // 风扇拉杆：碰一次开启限时运行，运行中再碰提前关
        const fan = (state.level.fans ?? []).find((f) => f.id === lever.fanId);
        if (fan) {
          if (isFanOn(state, fan.id)) {
            state.fanTimers[fan.id] = 0;
            state.events.push("fan-off");
          } else {
            startFan(state, fan);
          }
        }
      }
      spawnParticles(state, lever.x, lever.feetY - 44, "spark", ["#ffd93d", "#ff8fab"], 8);
    }
    if (touching) state.leverTouching.add(key);
    else state.leverTouching.delete(key);
  }
  // 风扇按钮：只认踩下边沿触发一轮限时运行，踩住不延长、松开不停
  (state.level.buttons ?? []).forEach((button, i) => {
    if (!button.fanId) return;
    const key = `${button.fanId}:${i}`;
    const pressed = isButtonPressed(state, button);
    if (pressed && !state.fanButtonPressed.has(key)) {
      const fan = (state.level.fans ?? []).find((f) => f.id === button.fanId);
      if (fan) startFan(state, fan);
    }
    if (pressed) state.fanButtonPressed.add(key);
    else state.fanButtonPressed.delete(key);
  });
  checkBoxPools(state);
  updateMechanisms(state);
  updatePortals(state, dt);
  updateMechanisms(state);
  if (updateEscape(state, dt)) return;
  applyRules(state);
  // 两只熊熊靠得很近时，头顶冒贴贴小爱心
  const a = state.players.yier;
  const b = state.players.bubu;
  const dx = (a.x + CHARACTERS.yier.w / 2) - (b.x + CHARACTERS.bubu.w / 2);
  const dy = a.y - b.y;
  if (Math.abs(dx) < 74 && Math.abs(dy) < 30 && a.onGround && b.onGround && !state.won) {
    state.togetherTimer -= dt;
    if (state.togetherTimer <= 0) {
      state.togetherTimer = 0.55;
      spawnParticles(state, (a.x + b.x) / 2 + 18, Math.min(a.y, b.y) - 34, "heart", ["#ff8fab", "#ffb7c9"], 2);
    }
  }
}

/** 通关评级（爱心数 1~3）：收集越全、死亡越少越高。 */
export function settlementRating(state: GameState): number {
  const total = state.collectibles.length;
  const got = state.collectibles.filter((c) => c.collected).length;
  if (got === total && state.deaths === 0) return 3;
  if (got >= Math.ceil(total / 2) && state.deaths <= 3) return 2;
  return 1;
}
