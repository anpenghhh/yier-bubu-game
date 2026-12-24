import type { CharacterId, PlayerInput } from "./types";

/**
 * 双人同键盘键位（用 KeyboardEvent.code，不受输入法/布局影响）：
 * 一二 = WASD（W 跳），布布 = 方向键（↑ 跳）。
 */
export const KEY_BINDINGS: Record<CharacterId, { left: string; right: string; jump: string }> = {
  yier: { left: "KeyA", right: "KeyD", jump: "KeyW" },
  bubu: { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp" },
};

export function inputFor(id: CharacterId, pressed: ReadonlySet<string>): PlayerInput {
  const b = KEY_BINDINGS[id];
  return {
    left: pressed.has(b.left),
    right: pressed.has(b.right),
    jump: pressed.has(b.jump),
  };
}

export function isGameKey(code: string): boolean {
  return Object.values(KEY_BINDINGS).some(
    (b) => b.left === code || b.right === code || b.jump === code,
  );
}
