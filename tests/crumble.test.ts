import { describe, expect, it } from "vitest";
import { applyFeatureFlags, FEATURES } from "../src/features";
import {
  createGame, isCrumbleSolid, stepGame,
  CRUMBLE_DEFAULT_BREAK_AFTER, CRUMBLE_DEFAULT_RESPAWN_AFTER,
} from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import type { Level } from "../src/level";
import { IDLE_INPUT } from "../src/types";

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
function run(state: ReturnType<typeof createGame>, seconds: number, inputs = idle) {
  for (let t = 0; t < seconds; t += 1 / 120) stepGame(state, inputs, 1 / 120);
}

/** 把一二放到砖面上站稳。 */
function standYierOnBrick(state: ReturnType<typeof createGame>, brickIndex = 0) {
  const brick = state.crumbles[brickIndex]!;
  const p = state.players.yier;
  p.x = brick.rect.x + brick.rect.w / 2 - 17;
  p.y = brick.rect.y - 38;
  p.vx = 0; p.vy = 0; p.onGround = true;
}

describe("饼干崩塌砖", () => {
  it("没被踩过永远不碎", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 110, h: 16 } }],
    }));
    run(state, 5);
    expect(state.crumbles[0]!.phase).toBe("idle");
    expect(isCrumbleSolid(state.crumbles[0]!)).toBe(true);
  });

  it("踩上开始计时，0.8 秒后碎裂，站上面的人掉下去", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 110, h: 16 } }],
    }));
    standYierOnBrick(state);
    run(state, 0.2);
    expect(state.crumbles[0]!.phase).toBe("cracking");
    expect(state.events).toContain("crumble-crack");
    run(state, CRUMBLE_DEFAULT_BREAK_AFTER - 0.35);
    expect(state.crumbles[0]!.phase).toBe("cracking"); // 还没到时间不碎
    run(state, 0.3);
    expect(state.crumbles[0]!.phase).toBe("gone");
    expect(isCrumbleSolid(state.crumbles[0]!)).toBe(false);
    expect(state.events).toContain("crumble-break");
    // 人掉回地面
    run(state, 0.8);
    expect(state.players.yier.y + 38).toBeCloseTo(596, 0);
    expect(state.deaths).toBe(0);
  });

  it("计时一旦开始不回头：中途跳开砖照样碎", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 110, h: 16 } }],
    }));
    standYierOnBrick(state);
    run(state, 0.15);
    expect(state.crumbles[0]!.phase).toBe("cracking");
    // 跳开回地面等着
    const p = state.players.yier;
    p.x = 80; p.y = 596 - 38; p.vy = 0; p.onGround = true;
    run(state, CRUMBLE_DEFAULT_BREAK_AFTER);
    expect(state.crumbles[0]!.phase).toBe("gone");
  });

  it("碎裂 3 秒后原地重生，可再次踩碎", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 110, h: 16 } }],
    }));
    standYierOnBrick(state);
    run(state, CRUMBLE_DEFAULT_BREAK_AFTER + 0.1);
    expect(state.crumbles[0]!.phase).toBe("gone");
    // 人先离开砖的位置等重生
    const p = state.players.yier;
    p.x = 80; p.y = 596 - 38; p.vy = 0; p.onGround = true;
    run(state, CRUMBLE_DEFAULT_RESPAWN_AFTER - 0.3);
    expect(state.crumbles[0]!.phase).toBe("gone"); // 还没到重生时间
    run(state, 0.5);
    expect(state.crumbles[0]!.phase).toBe("idle");
    expect(state.events).toContain("crumble-respawn");
    // 重生后能再站、再碎
    standYierOnBrick(state);
    run(state, CRUMBLE_DEFAULT_BREAK_AFTER + 0.1);
    expect(state.crumbles[0]!.phase).toBe("gone");
  });

  it("重生位置被占着时顺延，不把人挤飞", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 110, h: 16 }, breakAfter: 0.3, respawnAfter: 0.5 }],
    }));
    standYierOnBrick(state);
    run(state, 0.45);
    expect(state.crumbles[0]!.phase).toBe("gone");
    // 人悬停占着砖的位置（模拟正穿过砖面）
    const p = state.players.yier;
    for (let t = 0; t < 1; t += 1 / 120) {
      p.x = 340; p.y = 500 - 20; p.vx = 0; p.vy = 0; p.onGround = false;
      stepGame(state, idle, 1 / 120);
    }
    expect(state.crumbles[0]!.phase).toBe("gone");
    // 人离开后很快重生
    p.x = 80; p.y = 596 - 38; p.onGround = true;
    run(state, 0.3);
    expect(state.crumbles[0]!.phase).toBe("idle");
  });

  it("蜂蜜罐箱子站上砖面同样计时碎裂，箱子随之掉落", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 130, h: 16 } }],
      boxes: [{ x: 340, feetY: 500 }],
    }));
    run(state, 0.3);
    expect(state.crumbles[0]!.phase).toBe("cracking");
    expect(state.crumbles[0]!.occupied).toBe(true);
    run(state, CRUMBLE_DEFAULT_BREAK_AFTER);
    expect(state.crumbles[0]!.phase).toBe("gone");
    run(state, 0.8);
    expect(state.boxes[0]!.y + state.boxes[0]!.h).toBeCloseTo(596, 0);
    expect(state.boxes[0]!.hidden).toBe(false);
  });

  it("两只熊同站不加速，碎裂时间与单人相同", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 160, h: 16 } }],
    }));
    standYierOnBrick(state);
    const bubu = state.players.bubu;
    bubu.x = 320; bubu.y = 500 - 42; bubu.vx = 0; bubu.vy = 0; bubu.onGround = true;
    run(state, CRUMBLE_DEFAULT_BREAK_AFTER - 0.15);
    expect(state.crumbles[0]!.phase).toBe("cracking");
    run(state, 0.3);
    expect(state.crumbles[0]!.phase).toBe("gone");
  });

  it("breakAfter / respawnAfter 可数据配置", () => {
    const state = createGame(testLevel({
      crumbles: [{ rect: { x: 300, y: 500, w: 110, h: 16 }, breakAfter: 2, respawnAfter: 1 }],
    }));
    standYierOnBrick(state);
    run(state, 1.2);
    expect(state.crumbles[0]!.phase).toBe("cracking"); // 配置 2 秒，1.2 秒还没碎
    run(state, 1);
    expect(state.crumbles[0]!.phase).toBe("gone");
    const p = state.players.yier;
    p.x = 80; p.y = 596 - 38; p.vy = 0; p.onGround = true;
    run(state, 1.2);
    expect(state.crumbles[0]!.phase).toBe("idle");
  });

  it("开关门控：未开 crumble 时沙盒关饼干砖被剔除；状态为 testing", () => {
    expect(applyFeatureFlags(LAB_LEVEL, new Set()).crumbles).toBeUndefined();
    expect(applyFeatureFlags(LAB_LEVEL, new Set(["crumble"])).crumbles).toHaveLength(2);
    expect(FEATURES.find((f) => f.id === "crumble")?.status).toBe("ready");
  });
});
