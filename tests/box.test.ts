import { describe, expect, it } from "vitest";
import { applyFeatureFlags, FEATURES } from "../src/features";
import {
  createGame, isBarrierOpen, isButtonPressed, stepGame,
  BOX_PUSH_SPEED, BOX_RESPAWN_DELAY,
} from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import type { Level } from "../src/level";
import { IDLE_INPUT, type PlayerInput } from "../src/types";

function testLevel(partial: Partial<Level>): Level {
  return {
    name: "测试关", theme: "forest",
    spawns: { yier: { x: 80, feetY: 596 }, bubu: { x: 860, feetY: 596 } },
    platforms: [{ x: 0, y: 596, w: 960, h: 44 }],
    pools: [], buttons: [], barriers: [], seesaws: [], collectibles: [],
    doors: { yier: { x: 880, y: 524, w: 48, h: 72 }, bubu: { x: 20, y: 524, w: 48, h: 72 } },
    ...partial,
  };
}

const idle = { yier: IDLE_INPUT, bubu: IDLE_INPUT };
const right: PlayerInput = { left: false, right: true, jump: false };
function run(state: ReturnType<typeof createGame>, seconds: number, inputs = idle) {
  for (let t = 0; t < seconds; t += 1 / 120) stepGame(state, inputs, 1 / 120);
}

describe("蜂蜜罐箱子", () => {
  it("横向推挤移动：匀速慢推，人不穿箱", () => {
    const state = createGame(testLevel({ boxes: [{ x: 160, feetY: 596 }] }));
    run(state, 1, { yier: right, bubu: IDLE_INPUT });
    const box = state.boxes[0]!;
    const p = state.players.yier;
    expect(box.x).toBeGreaterThan(160 + 50);
    expect(box.x).toBeLessThan(160 + BOX_PUSH_SPEED + 10); // 推速有上限
    expect(p.x + 34).toBeLessThanOrEqual(box.x + 0.5);
    expect(box.y + box.h).toBeCloseTo(596);
  });

  it("松手即停：停止推挤后箱子不滑行", () => {
    const state = createGame(testLevel({ boxes: [{ x: 160, feetY: 596 }] }));
    run(state, 0.8, { yier: right, bubu: IDLE_INPUT });
    const stoppedAt = state.boxes[0]!.x;
    run(state, 0.6);
    expect(state.boxes[0]!.x).toBeCloseTo(stoppedAt, 0);
  });

  it("被墙挡住时箱子与人都停下", () => {
    const state = createGame(testLevel({
      platforms: [
        { x: 0, y: 596, w: 960, h: 44 },
        { x: 300, y: 500, w: 20, h: 96 },
      ],
      boxes: [{ x: 240, feetY: 596 }],
    }));
    run(state, 1.2, { yier: right, bubu: IDLE_INPUT });
    const box = state.boxes[0]!;
    expect(box.x + box.w).toBeCloseTo(300, 0);
    expect(state.players.yier.x + 34).toBeLessThanOrEqual(box.x + 0.5);
  });

  it("有重力落在平台上，滑动受摩擦停下", () => {
    const state = createGame(testLevel({ boxes: [{ x: 400, feetY: 420 }] }));
    run(state, 1);
    const box = state.boxes[0]!;
    expect(box.y + box.h).toBeCloseTo(596);
    expect(box.onGround).toBe(true);
    box.vx = 320;
    run(state, 1);
    expect(box.vx).toBe(0);
    expect(box.x).toBeGreaterThan(400 + 10);
    expect(box.x).toBeLessThan(400 + 90); // 摩擦大，滑不远
  });

  it("压住按钮开挡板，人离开也保持", () => {
    const state = createGame(testLevel({
      barriers: [{ id: "gate", rect: { x: 600, y: 466, w: 16, h: 130 }, owner: "yier" }],
      buttons: [{ barrierId: "gate", rect: { x: 300, y: 584, w: 44, h: 12 }, owner: "yier" }],
      boxes: [{ x: 160, feetY: 596 }],
    }));
    expect(isBarrierOpen(state, "gate")).toBe(false);
    // 把箱子推到按钮上
    for (let t = 0; t < 3 && !isButtonPressed(state, state.level.buttons[0]!); t += 1 / 120) {
      stepGame(state, { yier: right, bubu: IDLE_INPUT }, 1 / 120);
    }
    expect(isButtonPressed(state, state.level.buttons[0]!)).toBe(true);
    expect(isBarrierOpen(state, "gate")).toBe(true);
    // 人走开，箱子继续压着
    state.players.yier.x = 80;
    run(state, 0.5);
    expect(isBarrierOpen(state, "gate")).toBe(true);
    // 箱子移开后挡板关闭
    state.boxes[0]!.x = 450;
    run(state, 0.2);
    expect(isBarrierOpen(state, "gate")).toBe(false);
  });

  it("可垫脚站立并从箱顶跳起", () => {
    const state = createGame(testLevel({ boxes: [{ x: 300, feetY: 596 }] }));
    const p = state.players.yier;
    p.x = 302; p.y = 596 - 38 - 90; p.vy = 0; p.onGround = false;
    run(state, 0.7);
    const box = state.boxes[0]!;
    expect(p.onGround).toBe(true);
    expect(p.surface).toBe("box");
    expect(p.y + 38).toBeCloseTo(box.y);
    const standY = p.y;
    run(state, 0.25, { yier: { left: false, right: false, jump: true }, bubu: IDLE_INPUT });
    expect(p.y).toBeLessThan(standY - 40);
  });

  it("伙伴推箱时，站在箱顶的人被带着走", () => {
    const state = createGame(testLevel({ boxes: [{ x: 200, feetY: 596 }] }));
    const bubu = state.players.bubu;
    bubu.x = 200; bubu.y = 596 - 38 - 42; bubu.onGround = true;
    run(state, 0.2);
    const startX = bubu.x;
    run(state, 1, { yier: right, bubu: IDLE_INPUT });
    expect(state.boxes[0]!.x).toBeGreaterThan(240);
    expect(bubu.x).toBeGreaterThan(startX + 30);
    expect(bubu.y + 42).toBeCloseTo(state.boxes[0]!.y, 0);
  });

  it("推入苦瓜汁池沉底消失，延迟后重生回出生点，不扣死亡", () => {
    const state = createGame(testLevel({
      pools: [{ kind: "bitter", rect: { x: 420, y: 584, w: 90, h: 12 } }],
      boxes: [{ x: 300, feetY: 596 }],
    }));
    for (let t = 0; t < 3 && !state.boxes[0]!.hidden; t += 1 / 120) {
      stepGame(state, { yier: right, bubu: IDLE_INPUT }, 1 / 120);
    }
    const box = state.boxes[0]!;
    expect(box.hidden).toBe(true);
    expect(state.events).toContain("box-splash");
    expect(state.deaths).toBe(0);
    run(state, BOX_RESPAWN_DELAY + 0.3);
    expect(box.hidden).toBe(false);
    expect(box.x).toBe(300);
    expect(box.y + box.h).toBeCloseTo(596);
    expect(state.events).toContain("box-respawn");
    expect(state.deaths).toBe(0);
  });

  it("掉进牛奶池/蜂蜜池同样沉底重生（任意池子都算）", () => {
    for (const kind of ["milk", "honey"] as const) {
      const state = createGame(testLevel({
        pools: [{ kind, rect: { x: 420, y: 584, w: 90, h: 12 } }],
        boxes: [{ x: 200, feetY: 596 }],
      }));
      state.boxes[0]!.x = 440; // 模拟箱子落进池中
      run(state, 0.1);
      expect(state.boxes[0]!.hidden).toBe(true);
      run(state, BOX_RESPAWN_DELAY + 0.3);
      expect(state.boxes[0]!.hidden).toBe(false);
      expect(state.boxes[0]!.x).toBe(200);
    }
  });

  it("开关门控：未开 box 时沙盒关箱子被剔除；状态为 testing", () => {
    expect(applyFeatureFlags(LAB_LEVEL, new Set()).boxes).toBeUndefined();
    expect(applyFeatureFlags(LAB_LEVEL, new Set(["box"])).boxes).toHaveLength(1);
    expect(FEATURES.find((f) => f.id === "box")?.status).toBe("ready");
  });

  it("沙盒关箱子在中层按钮旁，可推上按钮", () => {
    const box = LAB_LEVEL.boxes![0]!;
    const button = LAB_LEVEL.buttons.find((b) => b.barrierId === "gate1" && b.rect.y === 398 && b.rect.x < 600)!;
    expect(box.feetY).toBe(410);
    expect(box.x).toBeLessThan(button.rect.x);
    expect(button.rect.x - (box.x + 38)).toBeLessThan(40);
  });
});
