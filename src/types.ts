export type CharacterId = "yier" | "bubu";

/** 一二属水（蓝），布布属火（红），沿用冰火人的元素区分规则。 */
export type ElementKind = "water" | "fire";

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
