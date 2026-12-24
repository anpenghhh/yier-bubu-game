import { CHARACTERS, CHARACTER_IDS } from "./characters";
import { GRAVITY, JUMP_VELOCITY, MAX_FALL_SPEED, MOVE_SPEED, WORLD_H, WORLD_W } from "./constants";
import { LEVEL1, type Level } from "./level";
import { rectsOverlap, type CharacterId, type PlayerInput, type Rect } from "./types";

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
}

export interface GameState {
  level: Level;
  players: Record<CharacterId, Player>;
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
  };
}

export function createGame(level: Level = LEVEL1): GameState {
  return {
    level,
    players: {
      yier: createPlayer("yier", level.spawns.yier.x, level.spawns.yier.feetY),
      bubu: createPlayer("bubu", level.spawns.bubu.x, level.spawns.bubu.feetY),
    },
    time: 0,
  };
}

/** 当前所有实体碰撞盒（平台；后续功能点的挡板也并入这里）。 */
export function getSolids(state: GameState): Rect[] {
  return state.level.platforms;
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
  p.y += p.vy * dt;
  const wasGround = p.onGround;
  p.onGround = false;
  for (const s of solids) {
    if (!rectsOverlap(playerRect(p), s)) continue;
    if (p.vy >= 0 && p.y + def.h - s.y <= Math.max(18, p.vy * dt + 2)) {
      p.y = s.y - def.h;
      p.vy = 0;
      p.onGround = true;
    } else if (p.vy < 0) {
      p.y = s.y + s.h;
      p.vy = 0;
    } else if (!wasGround) {
      // 高速侧向切入平台内部的兜底：按穿透深度最小方向推出
      p.y = s.y - def.h;
      p.vy = 0;
      p.onGround = true;
    }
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
  for (const id of CHARACTER_IDS) {
    stepPlayer(state, state.players[id], inputs[id], dt);
  }
}
