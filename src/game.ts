import { CHARACTERS, CHARACTER_IDS } from "./characters";
import { GRAVITY, JUMP_VELOCITY, MAX_FALL_SPEED, MOVE_SPEED, WORLD_H, WORLD_W } from "./constants";
import { LEVEL1, type Collectible, type Level, type PoolKind, type Seesaw } from "./level";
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
  surface: "platform" | "seesaw" | null;
  seesawIndex: number;
}

export interface CollectibleState extends Collectible {
  collected: boolean;
}

export interface GameState {
  level: Level;
  players: Record<CharacterId, Player>;
  collectibles: CollectibleState[];
  /** 当前打开的挡板 id */
  openBarriers: string[];
  /** 每个跷跷板的当前倾斜（表面斜率） */
  seesawTilts: number[];
  deaths: number;
  won: boolean;
  /** 最近一次死亡的角色与提示计时（秒），给 HUD 用 */
  lastDeath: CharacterId | null;
  deathTimer: number;
  /** 已运行的模拟时间（秒） */
  time: number;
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
  };
}

export function createGame(level: Level = LEVEL1): GameState {
  const state: GameState = {
    level,
    players: {
      yier: createPlayer("yier", level.spawns.yier.x, level.spawns.yier.feetY),
      bubu: createPlayer("bubu", level.spawns.bubu.x, level.spawns.bubu.feetY),
    },
    collectibles: level.collectibles.map((g) => ({ ...g, collected: false })),
    openBarriers: [],
    seesawTilts: level.seesaws.map(() => 0),
    deaths: 0,
    won: false,
    lastDeath: null,
    deathTimer: 0,
    time: 0,
  };
  updateMechanisms(state);
  return state;
}

/** 按钮是否被踩住：角色脚踩实地且与按钮重叠（跳过按钮不算）。 */
export function isButtonPressed(state: GameState, button: Level["buttons"][number]): boolean {
  return CHARACTER_IDS.some((id) => {
    const p = state.players[id];
    return p.onGround && rectsOverlap(playerRect(p), button.rect);
  });
}

export function isBarrierOpen(state: GameState, barrierId: string): boolean {
  return state.openBarriers.includes(barrierId);
}

/** 挡板打开条件：任一关联按钮被踩住（松开即关闭）。 */
export function updateMechanisms(state: GameState): void {
  state.openBarriers = state.level.barriers
    .filter((b) =>
      state.level.buttons.some((btn) => btn.barrierId === b.id && isButtonPressed(state, btn)),
    )
    .map((b) => b.id);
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
function resetRun(state: GameState, deadId: CharacterId): void {
  state.deaths += 1;
  state.lastDeath = deadId;
  state.deathTimer = 2;
  for (const id of CHARACTER_IDS) {
    const spawn = state.level.spawns[id];
    state.players[id] = createPlayer(id, spawn.x, spawn.feetY);
  }
  for (const g of state.collectibles) g.collected = false;
  state.won = false;
  state.seesawTilts = state.level.seesaws.map(() => 0);
  updateMechanisms(state);
}

function applyRules(state: GameState): void {
  // 收集收集物：只有同元素能吃，对方碰到不收集
  for (const id of CHARACTER_IDS) {
    const p = state.players[id];
    const element = CHARACTERS[id].element;
    for (const g of state.collectibles) {
      if (g.collected || g.element !== element) continue;
      const itemRect: Rect = { x: g.x - 11, y: g.y - 11, w: 22, h: 22 };
      if (rectsOverlap(playerRect(p), itemRect)) g.collected = true;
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
        resetRun(state, id);
        return;
      }
    }
  }

  // 双门通关：两人同时站在各自门前
  if (isInDoor(state, "yier") && isInDoor(state, "bubu")) {
    state.won = true;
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

/** 当前所有实体碰撞盒：平台 + 关闭状态的挡板。 */
export function getSolids(state: GameState): Rect[] {
  return [
    ...state.level.platforms,
    ...state.level.barriers.filter((b) => !isBarrierOpen(state, b.id)).map((b) => b.rect),
  ];
}

function stepPlayer(state: GameState, p: Player, input: PlayerInput, dt: number): void {
  const def = CHARACTERS[p.id];
  const solids = getSolids(state);

  p.vx = (input.right ? MOVE_SPEED : 0) - (input.left ? MOVE_SPEED : 0);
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
  }
  // 松开跳跃键提前截断上升，实现可变跳高
  if (!input.jump && p.vy < -260) p.vy = -260;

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
  p.x = Math.max(0, Math.min(p.x, WORLD_W - def.w));

  // Y 轴移动 + 落地/顶头
  const prevFeet = p.y + def.h;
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
  if (state.won) return; // 通关后冻结，按 R 重开
  updateMechanisms(state);
  updateSeesaws(state, dt);
  for (const id of CHARACTER_IDS) {
    stepPlayer(state, state.players[id], inputs[id], dt);
  }
  updateMechanisms(state);
  applyRules(state);
}
