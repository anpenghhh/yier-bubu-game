import { describe, expect, it } from "vitest";
import { createGame, isBarrierOpen, moverRect, stepGame } from "../src/game";
import type { Level } from "../src/level";
import { IDLE_INPUT } from "../src/types";

function testLevel(partial: Partial<Level>): Level {
  return {
    name: "测试关", theme: "forest",
    spawns: { yier: { x: 100, feetY: 596 }, bubu: { x: 800, feetY: 596 } },
    platforms: [{ x: 0, y: 596, w: 960, h: 44 }],
    pools: [], buttons: [], barriers: [], seesaws: [], collectibles: [],
    doors: { yier: { x: 880, y: 524, w: 48, h: 72 }, bubu: { x: 20, y: 524, w: 48, h: 72 } },
    ...partial,
  };
}
const idle = { yier: IDLE_INPUT, bubu: IDLE_INPUT };
function run(state: ReturnType<typeof createGame>, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 120) stepGame(state, idle, 1 / 120);
}

describe("新机关", () => {
  it("棉花糖蹦床把下落的角色弹起来", () => {
    const state = createGame(testLevel({ springs: [{ rect: { x: 90, y: 584, w: 56, h: 12 }, power: 980 }] }));
    state.players.yier.y = 480;
    state.players.yier.vy = 300;
    state.players.yier.onGround = false;
    let minY = 999;
    for (let t = 0; t < 0.9; t += 1 / 120) {
      stepGame(state, idle, 1 / 120);
      minY = Math.min(minY, state.players.yier.y);
    }
    expect(state.events).toContain("spring");
    expect(minY).toBeLessThan(330); // 弹起高度远超普通跳跃
  });

  it("云朵平台往复移动且能载人", () => {
    const mover = { rect: { x: 300, y: 420, w: 110, h: 16 }, axis: "x" as const, range: 80, speed: 1, phase: 0 };
    expect(moverRect(mover, 0).x).toBe(300);
    expect(moverRect(mover, Math.PI / 2).x).toBeCloseTo(380);
    const state = createGame(testLevel({ movers: [mover] }));
    const p = state.players.yier;
    p.x = 330; p.y = 420 - 38; p.onGround = true;
    const startX = p.x;
    run(state, 1);
    expect(p.x).toBeGreaterThan(startX + 15);
  });

  it("拉杆碰一次扳开挡板并保持，站着不反复切换", () => {
    const state = createGame(testLevel({
      barriers: [{ id: "gate", rect: { x: 500, y: 466, w: 16, h: 130 }, owner: "yier" }],
      levers: [{ x: 120, feetY: 596, barrierId: "gate", owner: "yier" }],
    }));
    run(state, 0.5);
    expect(isBarrierOpen(state, "gate")).toBe(true);
    run(state, 1);
    expect(isBarrierOpen(state, "gate")).toBe(true);
    // 走开再回来碰一次 -> 关闭
    state.players.yier.x = 300;
    run(state, 0.2);
    state.players.yier.x = 110;
    run(state, 0.2);
    expect(isBarrierOpen(state, "gate")).toBe(false);
  });
});
