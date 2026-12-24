import { CHARACTERS, CHARACTER_IDS } from "./characters";
import { GRAVITY, JUMP_VELOCITY, MAX_FALL_SPEED, MOVE_SPEED, WORLD_H, WORLD_W } from "./constants";
import { LEVEL1, type Collectible, type Level, type Mover, type PoolKind, type Seesaw } from "./level";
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
  /** 落地挤压计时（秒） */
  landTimer: number;
  /** 吃到好吃的开心表情计时（秒） */
  happyTimer: number;
  /** 蹦床弹射保护期：期间不截断上升速度 */
  springGrace: number;
  /** 死亡重开后晕乎表情计时 */
  dizzyTimer: number;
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
  kind: "heart" | "spark" | "dust" | "poof" | "text";
  text?: string;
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
  /** 贴贴爱心计时 */
  togetherTimer: number;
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
    togetherTimer: 0,
    events: [],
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

/** 挡板打开条件：任一关联按钮被踩住，或关联拉杆被扳开（保持）。 */
export function updateMechanisms(state: GameState): void {
  state.openBarriers = state.level.barriers
    .filter(
      (b) =>
        state.leverOn[b.id] ||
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
    pt.vy += (pt.kind === "heart" || pt.kind === "text" ? -30 : 260) * dt;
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
  state.seesawTilts = state.level.seesaws.map(() => 0);
  state.leverOn = {};
  state.leverTouching.clear();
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

  // 双门通关：两人同时站在各自门前
  if (isInDoor(state, "yier") && isInDoor(state, "bubu") && !state.won) {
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

/** 当前所有实体碰撞盒：平台 + 关闭状态的挡板。 */
export function getSolids(state: GameState): Rect[] {
  return [
    ...state.level.platforms,
    ...(state.level.movers ?? []).map((m) => moverRect(m, state.time)),
    ...state.level.barriers.filter((b) => !isBarrierOpen(state, b.id)).map((b) => b.rect),
  ];
}

function stepPlayer(state: GameState, p: Player, input: PlayerInput, dt: number): void {
  const def = CHARACTERS[p.id];
  const solids = getSolids(state);

  // 移动加速度：起步/停步有惯性但不拖沓
  const targetVx = (input.right ? MOVE_SPEED : 0) - (input.left ? MOVE_SPEED : 0);
  const accel = p.onGround ? 3000 : 2000;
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
  for (const id of CHARACTER_IDS) {
    stepPlayer(state, state.players[id], inputs[id], dt);
  }
  // 拉杆：身体碰到拉杆区且本帧新进入才切换（站着不动不会反复扳）
  for (const lever of state.level.levers ?? []) {
    const zone: Rect = { x: lever.x - 16, y: lever.feetY - 52, w: 32, h: 52 };
    const touching = CHARACTER_IDS.some((id) => rectsOverlap(playerRect(state.players[id]), zone));
    const key = `${lever.barrierId}:${lever.x}`;
    const wasTouching = state.leverTouching.has(key);
    if (touching && !wasTouching) {
      state.leverOn[lever.barrierId] = !state.leverOn[lever.barrierId];
      state.events.push("lever");
      spawnParticles(state, lever.x, lever.feetY - 44, "spark", ["#ffd93d", "#ff8fab"], 8);
    }
    if (touching) state.leverTouching.add(key);
    else state.leverTouching.delete(key);
  }
  updateMechanisms(state);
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
