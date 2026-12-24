import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT, MOVE_SPEED } from "../src/constants";
import { createGame, isBarrierOpen, stepGame, type GameState } from "../src/game";
import { IDLE_INPUT, type CharacterId, type PlayerInput } from "../src/types";

const RIGHT: PlayerInput = { left: false, right: true, jump: false };

function run(s: GameState, inputs: Partial<Record<CharacterId, PlayerInput>>, seconds: number) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    stepGame(s, { yier: inputs.yier ?? IDLE_INPUT, bubu: inputs.bubu ?? IDLE_INPUT }, FIXED_DT);
  }
}
function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x; p.y = feetY - CHARACTERS[id].h; p.vx = 0; p.vy = 0; p.onGround = true; p.surface = "platform";
}

describe("打磨：移动手感", () => {
  it("起步加速到全速，松开减速停下", () => {
    const s = createGame();
    stepGame(s, { yier: RIGHT, bubu: IDLE_INPUT }, FIXED_DT);
    expect(s.players.yier.vx).toBeGreaterThan(0);
    expect(s.players.yier.vx).toBeLessThan(MOVE_SPEED);
    run(s, { yier: RIGHT }, 0.3);
    expect(s.players.yier.vx).toBeCloseTo(MOVE_SPEED, 5);
    run(s, {}, 0.3);
    expect(Math.abs(s.players.yier.vx)).toBeLessThan(1);
  });

  it("高处落地有挤压计时和尘土粒子", () => {
    const s = createGame();
    place(s, "yier", 500, 300);
    s.players.yier.onGround = false;
    s.players.yier.vy = 700;
    run(s, {}, 0.5);
    expect(s.players.yier.onGround).toBe(true);
    expect(s.particles.some((p) => p.kind === "dust")).toBe(true);
  });
});

describe("打磨：反馈粒子与文案", () => {
  it("吃到糖葫芦冒爱心粒子和 +1 飘字", () => {
    const s = createGame();
    place(s, "yier", 328, 596);
    run(s, {}, 0.05);
    expect(s.particles.some((p) => p.kind === "heart")).toBe(true);
    expect(s.particles.some((p) => p.kind === "text" && p.text?.includes("糖葫芦"))).toBe(true);
  });

  it("死亡有可爱提示文案和 poof 粒子，快速重置", () => {
    const s = createGame();
    place(s, "bubu", 330, 596); // 牛奶池
    run(s, {}, 0.05);
    expect(s.deaths).toBe(1);
    expect(s.deathMessage).toContain("布布");
    expect(s.deathMessage).toContain("牛奶池");
    expect(s.particles.some((p) => p.kind === "poof")).toBe(true);
    expect(s.players.bubu.x).toBe(s.level.spawns.bubu.x);
  });

  it("挡板开合有过渡进度", () => {
    const s = createGame();
    place(s, "bubu", 695, 410); // 右按钮
    run(s, {}, 0.1);
    expect(isBarrierOpen(s, "gate1")).toBe(true);
    const mid = s.barrierAmounts["gate1"]!;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    run(s, {}, 0.5);
    expect(s.barrierAmounts["gate1"]).toBeCloseTo(1, 5);
  });

  it("通关后持续冒爱心", () => {
    const s = createGame();
    place(s, "yier", 797, 250);
    place(s, "bubu", 875, 250);
    run(s, {}, 0.2);
    expect(s.won).toBe(true);
    const before = s.particles.filter((p) => p.kind === "heart").length;
    run(s, {}, 0.6);
    expect(s.particles.filter((p) => p.kind === "heart").length).toBeGreaterThan(before);
  });
});
