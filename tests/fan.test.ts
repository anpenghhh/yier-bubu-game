import { describe, expect, it } from "vitest";
import { applyFeatureFlags, FEATURES } from "../src/features";
import { createGame, fanTimeLeft, isFanOn, stepGame, FAN_DEFAULT_DURATION } from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import { LEVELS, type Fan, type Level } from "../src/level";
import { IDLE_INPUT, type PlayerInput } from "../src/types";

const FAN: Fan = {
  id: "dandelion1", x: 435, feetY: 596,
  zone: { x: 400, y: 300, w: 70, h: 296 }, owner: "bubu",
};

function testLevel(partial: Partial<Level>): Level {
  return {
    name: "测试关", theme: "forest",
    // 一二出生在风扇按钮上，布布出生在气流区里
    spawns: { yier: { x: 100, feetY: 596 }, bubu: { x: 418, feetY: 596 } },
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
const fanButton = { fanId: "dandelion1", rect: { x: 92, y: 584, w: 44, h: 12 }, owner: "bubu" as const };

describe("蒲公英风扇", () => {
  it("按钮踩下触发，气流把区内的熊托起来", () => {
    const state = createGame(testLevel({ fans: [FAN], buttons: [fanButton] }));
    run(state, 0.1);
    expect(isFanOn(state, "dandelion1")).toBe(true);
    expect(state.events).toContain("fan");
    const startFeet = 596;
    run(state, 1);
    const bubu = state.players.bubu;
    expect(bubu.y + 42).toBeLessThan(startFeet - 120); // 被托高高
    expect(bubu.onGround).toBe(false);
  });

  it("气流中可左右飘移控制方向", () => {
    const state = createGame(testLevel({ fans: [FAN], buttons: [fanButton] }));
    run(state, 0.8); // 先升起来
    const bubu = state.players.bubu;
    const startX = bubu.x;
    const startFeet = bubu.y + 42;
    const left: PlayerInput = { left: true, right: false, jump: false };
    run(state, 0.35, { yier: IDLE_INPUT, bubu: left });
    expect(bubu.x).toBeLessThan(startX - 25); // 向左飘出气流区
    expect(bubu.y + 42).toBeLessThan(startFeet + 40); // 飘移时没有直接掉回地面
  });

  it("默认限时 5 秒自动停，停后熊落回地面", () => {
    const state = createGame(testLevel({ fans: [FAN], buttons: [fanButton] }));
    run(state, 0.1);
    expect(fanTimeLeft(state, "dandelion1")).toBeGreaterThan(FAN_DEFAULT_DURATION - 0.3);
    expect(fanTimeLeft(state, "dandelion1")).toBeLessThanOrEqual(FAN_DEFAULT_DURATION);
    // 一二离开按钮，风扇照常运行到时
    state.players.yier.x = 200;
    run(state, FAN_DEFAULT_DURATION);
    expect(isFanOn(state, "dandelion1")).toBe(false);
    expect(state.events).toContain("fan-off");
    run(state, 1.5);
    expect(state.players.bubu.y + 42).toBeCloseTo(596);
    expect(state.players.bubu.onGround).toBe(true);
  });

  it("duration 可数据配置；踩住按钮不延长运行", () => {
    const state = createGame(testLevel({
      fans: [{ ...FAN, duration: 1 }],
      buttons: [fanButton],
    }));
    run(state, 0.1);
    expect(isFanOn(state, "dandelion1")).toBe(true);
    run(state, 1.2); // 一二一直踩着按钮，风扇仍按 1 秒停
    expect(isFanOn(state, "dandelion1")).toBe(false);
    // 松开再踩，重新触发一轮
    state.players.yier.x = 200;
    run(state, 0.2);
    state.players.yier.x = 100;
    run(state, 0.1);
    expect(isFanOn(state, "dandelion1")).toBe(true);
  });

  it("拉杆碰一次开启，运行中再碰提前关", () => {
    const state = createGame(testLevel({
      fans: [FAN],
      levers: [{ x: 117, feetY: 596, fanId: "dandelion1", owner: "yier" }],
    }));
    run(state, 0.2); // 一二出生在拉杆旁，碰到开启
    expect(isFanOn(state, "dandelion1")).toBe(true);
    run(state, 0.5); // 站着不动不反复切换
    expect(isFanOn(state, "dandelion1")).toBe(true);
    state.players.yier.x = 250;
    run(state, 0.2);
    state.players.yier.x = 100;
    run(state, 0.2); // 再碰一次提前关
    expect(isFanOn(state, "dandelion1")).toBe(false);
  });

  it("风扇没开时气流区不托人", () => {
    const state = createGame(testLevel({ fans: [FAN], buttons: [fanButton] }));
    state.players.yier.x = 250; // 没人踩按钮
    run(state, 0.8);
    expect(isFanOn(state, "dandelion1")).toBe(false);
    expect(state.players.bubu.y + 42).toBeCloseTo(596);
  });

  it("开关门控：未开 fan 时沙盒关风扇与它的按钮被剔除；状态为 testing", () => {
    const off = applyFeatureFlags(LAB_LEVEL, new Set());
    expect(off.fans).toBeUndefined();
    expect(off.buttons.some((b) => b.fanId)).toBe(false);
    const on = applyFeatureFlags(LAB_LEVEL, new Set(["fan"]));
    expect(on.fans).toHaveLength(1);
    expect(on.buttons.some((b) => b.fanId === on.fans![0]!.id)).toBe(true);
    expect(FEATURES.find((f) => f.id === "fan")?.status).toBe("ready");
  });

  it("所有关卡的风扇气流区上方不能有平台挡住竖井（试玩回归）", () => {
    // 气流区若被平台横穿，熊会被顶在平台底下出不去，风扇等于摆设。
    for (const level of [...LEVELS, LAB_LEVEL]) {
      for (const fan of level.fans ?? []) {
        for (const p of level.platforms) {
          const overlapX = Math.min(p.x + p.w, fan.zone.x + fan.zone.w) - Math.max(p.x, fan.zone.x);
          const overlapY = Math.min(p.y + p.h, fan.zone.y + fan.zone.h) - Math.max(p.y, fan.zone.y);
          expect(overlapX <= 0 || overlapY <= 0, `${level.name} 风扇 ${fan.id} 气流区被平台挡住`).toBe(true);
        }
      }
    }
  });

  it("沙盒关风扇有按钮联动且限时 5 秒", () => {
    const fan = LAB_LEVEL.fans![0]!;
    expect(fan.duration).toBe(5);
    expect(LAB_LEVEL.buttons.some((b) => b.fanId === fan.id)).toBe(true);
    expect(fan.zone.y + fan.zone.h).toBe(fan.feetY);
  });
});
