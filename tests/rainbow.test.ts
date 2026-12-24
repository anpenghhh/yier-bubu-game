import { describe, expect, it } from "vitest";
import { applyFeatureFlags, FEATURES } from "../src/features";
import {
  createGame, isBarrierOpen, mirrorAngleDeg, stepGame, traceRainbowBeam,
} from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import type { Level, RainbowPuzzle } from "../src/level";
import { IDLE_INPUT } from "../src/types";

function puzzle(partial: Partial<RainbowPuzzle> = {}): RainbowPuzzle {
  return {
    id: "rainbow1",
    source: { x: 100, y: 100, angleDeg: 0 }, // 阳光向右
    mirrors: [{ id: "mirror1", x: 300, y: 100, angles: [45] }],
    sensor: { x: 300, y: 300, radius: 24, barrierId: "gate" },
    ...partial,
  };
}

function testLevel(partial: Partial<Level>): Level {
  return {
    name: "测试关", theme: "forest",
    spawns: { yier: { x: 80, feetY: 596 }, bubu: { x: 860, feetY: 596 } },
    platforms: [{ x: 0, y: 596, w: 960, h: 44 }],
    pools: [], buttons: [],
    barriers: [{ id: "gate", rect: { x: 600, y: 466, w: 16, h: 130 }, owner: "yier" }],
    seesaws: [], collectibles: [],
    doors: { yier: { x: 880, y: 524, w: 48, h: 72 }, bubu: { x: 20, y: 524, w: 48, h: 72 } },
    rainbow: [puzzle()],
    ...partial,
  };
}

const idle = { yier: IDLE_INPUT, bubu: IDLE_INPUT };
function run(state: ReturnType<typeof createGame>, seconds: number, inputs = idle) {
  for (let t = 0; t < seconds; t += 1 / 120) stepGame(state, inputs, 1 / 120);
}

describe("彩虹桥光线", () => {
  it("反射路径：45° 镜子把向右阳光折向下，照亮向日葵开挡板", () => {
    const state = createGame(testLevel({}));
    const beam = traceRainbowBeam(state, state.level.rainbow![0]!);
    expect(beam.lit).toBe(true);
    expect(beam.points).toHaveLength(3);
    expect(beam.points[0]).toEqual({ x: 100, y: 100 });
    expect(beam.points[1]!.x).toBeCloseTo(300, 0);
    expect(beam.points[1]!.y).toBeCloseTo(100, 0);
    expect(beam.points[2]!.x).toBeCloseTo(300, 0);
    expect(beam.points[2]!.y).toBeCloseTo(276, 0); // 停在传感器圆边 300-24
    expect(isBarrierOpen(state, "gate")).toBe(true);
  });

  it("未命中不触发：镜子角度不对时光束折走，挡板保持关闭", () => {
    const state = createGame(testLevel({
      rainbow: [puzzle({ mirrors: [{ id: "mirror1", x: 300, y: 100, angles: [90] }] })],
    }));
    const beam = state.rainbowBeams["rainbow1"]!;
    expect(beam.lit).toBe(false);
    // 90° 竖镜把光原路折回向左，射出画面左边界
    expect(beam.points[beam.points.length - 1]!.x).toBeCloseTo(0, 0);
    expect(isBarrierOpen(state, "gate")).toBe(false);
  });

  it("直射也能点亮：传感器在光源正前方时不用镜子", () => {
    const state = createGame(testLevel({
      rainbow: [puzzle({
        mirrors: [],
        sensor: { x: 400, y: 100, radius: 24, barrierId: "gate" },
      })],
    }));
    expect(state.rainbowBeams["rainbow1"]!.lit).toBe(true);
    expect(isBarrierOpen(state, "gate")).toBe(true);
  });

  it("平台遮挡：光束被平台挡住停下，照不到后面的传感器", () => {
    const state = createGame(testLevel({
      platforms: [
        { x: 0, y: 596, w: 960, h: 44 },
        { x: 260, y: 200, w: 80, h: 16 }, // 横在反射光束正下方
      ],
    }));
    const beam = state.rainbowBeams["rainbow1"]!;
    expect(beam.lit).toBe(false);
    const end = beam.points[beam.points.length - 1]!;
    expect(end.x).toBeCloseTo(300, 0);
    expect(end.y).toBeCloseTo(200, 0); // 停在平台顶面
    expect(isBarrierOpen(state, "gate")).toBe(false);
  });

  it("两面镜子接力反射也能点亮", () => {
    const state = createGame(testLevel({
      rainbow: [puzzle({
        mirrors: [
          { id: "m1", x: 300, y: 100, angles: [45] },  // 向右 -> 向下
          { id: "m2", x: 300, y: 320, angles: [135] }, // 向下 -> 向左
        ],
        sensor: { x: 120, y: 320, radius: 24, barrierId: "gate" },
      })],
    }));
    const beam = state.rainbowBeams["rainbow1"]!;
    expect(beam.lit).toBe(true);
    expect(beam.points).toHaveLength(4);
    expect(isBarrierOpen(state, "gate")).toBe(true);
  });

  it("碰镜子切换角度：边沿触发，站着不连转，离开再碰才再转", () => {
    const state = createGame(testLevel({
      rainbow: [puzzle({
        mirrors: [{ id: "mirror1", x: 300, y: 100, angles: [22.5, 45, 67.5] }],
      })],
    }));
    const pz = state.level.rainbow![0]!;
    const mirror = pz.mirrors[0]!;
    expect(mirrorAngleDeg(state, pz, mirror)).toBe(22.5);
    expect(state.rainbowBeams["rainbow1"]!.lit).toBe(false);
    expect(isBarrierOpen(state, "gate")).toBe(false);

    // 一二碰到镜子：转到 45°，光束直下点亮开门
    const p = state.players.yier;
    const touchMirror = () => { p.x = 300 - 17; p.y = 100 - 19; p.vx = 0; p.vy = 0; };
    touchMirror();
    run(state, 1 / 60);
    expect(mirrorAngleDeg(state, pz, mirror)).toBe(45);
    expect(state.events).toContain("mirror");
    expect(state.events).toContain("rainbow-on");
    expect(state.rainbowBeams["rainbow1"]!.lit).toBe(true);
    expect(isBarrierOpen(state, "gate")).toBe(true);

    // 一直贴着镜子不连转
    for (let t = 0; t < 0.4; t += 1 / 120) {
      touchMirror();
      stepGame(state, idle, 1 / 120);
    }
    expect(mirrorAngleDeg(state, pz, mirror)).toBe(45);

    // 离开再碰：转到 67.5°，光束偏走，挡板关闭
    p.x = 80; p.y = 596 - 38; p.vy = 0;
    run(state, 0.1);
    touchMirror();
    run(state, 1 / 60);
    expect(mirrorAngleDeg(state, pz, mirror)).toBe(67.5);
    expect(state.rainbowBeams["rainbow1"]!.lit).toBe(false);
    expect(isBarrierOpen(state, "gate")).toBe(false);
  });

  it("开关门控：未开 rainbow 时沙盒关光线被剔除；状态为 testing", () => {
    expect(applyFeatureFlags(LAB_LEVEL, new Set()).rainbow).toBeUndefined();
    expect(applyFeatureFlags(LAB_LEVEL, new Set(["rainbow"])).rainbow).toHaveLength(1);
    expect(FEATURES.find((f) => f.id === "rainbow")?.status).toBe("ready");
  });

  it("沙盒关初始光束斜射被跷跷板挡住，碰一次镜子即可点亮开 gate1", () => {
    const level = applyFeatureFlags(LAB_LEVEL, new Set(["rainbow"]));
    const state = createGame(level);
    const beam = state.rainbowBeams["rainbow1"]!;
    expect(beam.lit).toBe(false);
    const end = beam.points[beam.points.length - 1]!;
    expect(end.y).toBeCloseTo(368, 0); // 停在跷跷板板面
    expect(isBarrierOpen(state, "gate1")).toBe(false);
    // 碰一下镜子（22.5° -> 45°）
    const p = state.players.yier;
    p.x = 236 - 17; p.y = 250 - 19; p.vx = 0; p.vy = 0;
    run(state, 1 / 60);
    expect(state.rainbowBeams["rainbow1"]!.lit).toBe(true);
    expect(isBarrierOpen(state, "gate1")).toBe(true);
  });
});
