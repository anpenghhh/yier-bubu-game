import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT, WORLD_W } from "../src/constants";
import { createGame, stepGame } from "../src/game";
import { inputFor } from "../src/input";
import { IDLE_INPUT } from "../src/types";

function run(state: ReturnType<typeof createGame>, inputs: Parameters<typeof stepGame>[1], seconds: number) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) stepGame(state, inputs, FIXED_DT);
}

describe("功能点1：双角色区分", () => {
  it("一二是白熊猫属牛奶，布布是棕熊属蜂蜜，个头稍大", () => {
    expect(CHARACTERS.yier.name).toBe("一二");
    expect(CHARACTERS.yier.element).toBe("milk");
    expect(CHARACTERS.yier.bodyColor).toBe("#ffffff");
    expect(CHARACTERS.bubu.name).toBe("布布");
    expect(CHARACTERS.bubu.element).toBe("honey");
    expect(CHARACTERS.bubu.w).toBeGreaterThan(CHARACTERS.yier.w);
    expect(CHARACTERS.bubu.h).toBeGreaterThan(CHARACTERS.yier.h);
    expect(CHARACTERS.yier.accentColor).not.toBe(CHARACTERS.bubu.accentColor);
  });
});

describe("功能点1：双人同键盘操作", () => {
  it("一二用 WASD，布布用方向键，互不串键", () => {
    const pressed = new Set(["KeyA", "KeyW", "ArrowRight"]);
    expect(inputFor("yier", pressed)).toEqual({ left: true, right: false, jump: true });
    expect(inputFor("bubu", pressed)).toEqual({ left: false, right: true, jump: false });
  });

  it("两人可同时反向移动", () => {
    const s = createGame();
    const y0 = s.players.yier.x;
    const b0 = s.players.bubu.x;
    run(s, { yier: { left: false, right: true, jump: false }, bubu: { left: true, right: false, jump: false } }, 0.5);
    expect(s.players.yier.x).toBeGreaterThan(y0 + 80);
    expect(s.players.bubu.x).toBeLessThan(b0 - 80);
  });

  it("按跳跃键起跳，松开后落回地面", () => {
    const s = createGame();
    const feet0 = s.players.yier.y + CHARACTERS.yier.h;
    run(s, { yier: { left: false, right: false, jump: true }, bubu: IDLE_INPUT }, 0.2);
    expect(s.players.yier.y + CHARACTERS.yier.h).toBeLessThan(feet0 - 40);
    run(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, 1);
    expect(s.players.yier.onGround).toBe(true);
    expect(s.players.yier.y + CHARACTERS.yier.h).toBeCloseTo(596, 5);
  });

  it("角色不能走出画面左右边界", () => {
    const s = createGame();
    s.players.bubu.x = 500;
    s.players.bubu.y = 250 - CHARACTERS.bubu.h; // 顶层平台上（蜂蜜池布布能进），右侧无遮挡
    run(s, { yier: { left: true, right: false, jump: false }, bubu: { left: false, right: true, jump: false } }, 5);
    expect(s.players.yier.x).toBe(0);
    expect(s.players.bubu.x).toBe(WORLD_W - CHARACTERS.bubu.w);
  });
});
