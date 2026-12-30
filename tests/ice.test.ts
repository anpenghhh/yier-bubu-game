import { describe, expect, it } from "vitest";
import { applyFeatureFlags, FEATURES } from "../src/features";
import { createGame, playerOnIce, stepGame, ICE_BRAKE_ACCEL } from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import { LEVEL5, type Level } from "../src/level";
import { IDLE_INPUT, type PlayerInput } from "../src/types";

function testLevel(partial: Partial<Level>): Level {
  return {
    name: "测试关", theme: "snow",
    spawns: { yier: { x: 120, feetY: 596 }, bubu: { x: 300, feetY: 596 } },
    platforms: [{ x: 0, y: 596, w: 960, h: 44 }],
    pools: [], buttons: [], barriers: [], seesaws: [], collectibles: [],
    doors: { yier: { x: 880, y: 524, w: 48, h: 72 }, bubu: { x: 20, y: 524, w: 48, h: 72 } },
    // 整段地面都是冰面，方便测摩擦（个别用例覆盖）
    iceZones: [{ rect: { x: 0, y: 596, w: 960, h: 14 } }],
    ...partial,
  };
}

const idle = { yier: IDLE_INPUT, bubu: IDLE_INPUT };
const right: PlayerInput = { left: false, right: true, jump: false };
function run(state: ReturnType<typeof createGame>, seconds: number, inputs = idle) {
  for (let t = 0; t < seconds; t += 1 / 120) stepGame(state, inputs, 1 / 120);
}

describe("冰面滑动（布布打滑、一二站稳）", () => {
  it("起步加速：布布在冰面上明显慢于一二", () => {
    const state = createGame(testLevel({}));
    run(state, 0.25, { yier: right, bubu: right });
    expect(state.players.yier.onIce).toBe(true);
    expect(state.players.bubu.onIce).toBe(true);
    expect(state.players.yier.vx).toBeCloseTo(220, 0); // 一二站稳，照常加速到满速
    expect(state.players.bubu.vx).toBeGreaterThan(60);
    expect(state.players.bubu.vx).toBeLessThan(150); // 布布打滑，0.25 秒还没加速起来
  });

  it("刹车滑行：同速松手，布布滑很远，一二立刻停", () => {
    const state = createGame(testLevel({}));
    state.players.yier.vx = 220;
    state.players.bubu.vx = 220;
    const yierX = state.players.yier.x;
    const bubuX = state.players.bubu.x;
    run(state, 0.5);
    expect(state.players.yier.vx).toBe(0);
    expect(state.players.yier.x - yierX).toBeLessThan(15);
    // 布布按 ICE_BRAKE_ACCEL 减速，0.5 秒后还在滑
    expect(state.players.bubu.vx).toBeGreaterThan(220 - ICE_BRAKE_ACCEL * 0.5 - 15);
    expect(state.players.bubu.x - bubuX).toBeGreaterThan(70);
  });

  it("满速刹车滑距约 80px：滑但可控（第十一关冰面 130–150px 宽停得住）", () => {
    const state = createGame(testLevel({}));
    state.players.bubu.vx = 220; // 满速
    const startX = state.players.bubu.x;
    run(state, 2); // 松手滑到停
    expect(state.players.bubu.vx).toBe(0);
    const slide = state.players.bubu.x - startX;
    expect(slide).toBeGreaterThan(70);
    expect(slide).toBeLessThan(90);
  });

  it("反打方向也刹不住：布布先滑一段才掉头", () => {
    const state = createGame(testLevel({}));
    state.players.bubu.vx = 220;
    const startX = state.players.bubu.x;
    run(state, 0.4, { yier: IDLE_INPUT, bubu: { left: true, right: false, jump: false } });
    expect(state.players.bubu.x).toBeGreaterThan(startX + 30); // 还在往右滑
    expect(state.players.bubu.vx).toBeGreaterThan(0);
  });

  it("离开冰面立刻恢复正常摩擦", () => {
    const state = createGame(testLevel({
      iceZones: [{ rect: { x: 0, y: 596, w: 400, h: 14 } }],
    }));
    const bubu = state.players.bubu;
    bubu.x = 340; bubu.vx = 220;
    expect(playerOnIce(state, bubu)).toBe(true);
    // 滑出冰面范围（中心越过 400）后松手，应很快停下
    run(state, 0.6);
    expect(bubu.x + 19).toBeGreaterThan(400);
    expect(playerOnIce(state, bubu)).toBe(false);
    expect(bubu.vx).toBe(0);
  });

  it("冰面上跳跃高度不变，空中控制不受影响", () => {
    const state = createGame(testLevel({}));
    const bubu = state.players.bubu;
    run(state, 0.1, { yier: IDLE_INPUT, bubu: { left: false, right: false, jump: true } });
    expect(bubu.vy).toBeLessThan(-400);
    expect(bubu.onGround).toBe(false);
    expect(bubu.onIce).toBe(false); // 离地即不在冰面
  });

  it("判定以身体中心为准：中心滑出冰面边缘即恢复", () => {
    const state = createGame(testLevel({
      iceZones: [{ rect: { x: 200, y: 596, w: 200, h: 14 } }],
    }));
    const bubu = state.players.bubu;
    bubu.x = 200 - 19; // 中心正好在冰面左边缘
    expect(playerOnIce(state, bubu)).toBe(true);
    bubu.x = 200 - 20; // 中心滑出
    expect(playerOnIce(state, bubu)).toBe(false);
  });

  it("开关门控：只管实验沙盒关，正式关冰面恒生效（v0.3.0）", () => {
    expect(applyFeatureFlags(LAB_LEVEL, new Set()).iceZones).toBeUndefined();
    expect(applyFeatureFlags(LAB_LEVEL, new Set(["ice"])).iceZones).toHaveLength(1);
    // 雪地关（第 5 关）是正式关：stable 无开关时冰面也在，平台几何不变
    expect(LEVEL5.iceZones).toHaveLength(2);
    const stable = applyFeatureFlags(LEVEL5, new Set());
    expect(stable.iceZones).toHaveLength(2);
    expect(stable.platforms).toEqual(LEVEL5.platforms);
  });
});
