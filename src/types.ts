export type CharacterId = "yier" | "bubu";

/** 一二属牛奶（粉），布布属蜂蜜（橘）：只模仿冰火人的区分机制，命名贴合一二布布。 */
export type ElementKind = "milk" | "honey";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export const IDLE_INPUT: PlayerInput = { left: false, right: false, jump: false };

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
