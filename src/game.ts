import { CHARACTERS, CHARACTER_IDS } from "./characters";
import { GRAVITY, JUMP_VELOCITY, MAX_FALL_SPEED, MOVE_SPEED, WORLD_H, WORLD_W } from "./constants";
import type { CharacterId, PlayerInput, Rect } from "./types";

export interface Player {
  id: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
}

export interface GameState {
  players: Record<CharacterId, Player>;
  /** 已运行的模拟时间（秒） */
  time: number;
}

/** 第一版先用一块平地验证双角色与操作，后续功能点换成数据驱动关卡。 */
export const GROUND: Rect = { x: 0, y: WORLD_H - 44, w: WORLD_W, h: 44 };

export function playerRect(p: Player): Rect {
  const def = CHARACTERS[p.id];
  return { x: p.x, y: p.y, w: def.w, h: def.h };
}

export function createPlayer(id: CharacterId, x: number, feetY: number): Player {
  const def = CHARACTERS[id];
  return { id, x, y: feetY - def.h, vx: 0, vy: 0, facing: 1, onGround: true };
}

export function createGame(): GameState {
  return {
    players: {
      yier: createPlayer("yier", 120, GROUND.y),
      bubu: createPlayer("bubu", 220, GROUND.y),
    },
    time: 0,
  };
}

function stepPlayer(p: Player, input: PlayerInput, dt: number): void {
  const def = CHARACTERS[p.id];

  p.vx = (input.right ? MOVE_SPEED : 0) - (input.left ? MOVE_SPEED : 0);
  if (input.left && !input.right) p.facing = -1;
  if (input.right && !input.left) p.facing = 1;

  if (input.jump && p.onGround) {
    p.vy = -JUMP_VELOCITY;
    p.onGround = false;
  }

  p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL_SPEED);
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // 画面边界：不能走出画面
  p.x = Math.max(0, Math.min(p.x, WORLD_W - def.w));

  // 落地
  if (p.y + def.h >= GROUND.y) {
    p.y = GROUND.y - def.h;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }
}

export function stepGame(
  state: GameState,
  inputs: Record<CharacterId, PlayerInput>,
  dt: number,
): void {
  state.time += dt;
  for (const id of CHARACTER_IDS) {
    stepPlayer(state.players[id], inputs[id], dt);
  }
}
