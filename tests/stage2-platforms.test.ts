import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT, WORLD_H, WORLD_W } from "../src/constants";
import { createGame, stepGame, type GameState } from "../src/game";
import { LEVEL1 } from "../src/level";
import { IDLE_INPUT, type PlayerInput } from "../src/types";

const LEFT: PlayerInput = { left: true, right: false, jump: false };
const RIGHT: PlayerInput = { left: false, right: true, jump: false };
const RIGHT_JUMP: PlayerInput = { left: false, right: true, jump: true };
const LEFT_JUMP: PlayerInput = { left: true, right: false, jump: true };

function run(s: GameState, yier: PlayerInput, seconds: number) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) stepGame(s, { yier, bubu: IDLE_INPUT }, FIXED_DT);
}

function feet(s: GameState) {
  return s.players.yier.y + CHARACTERS.yier.h;
}

describe("功能点2：一屏一关 + 多层平台数据", () => {
  it("所有平台都在一屏内，且有多层", () => {
    const ys = new Set(LEVEL1.platforms.map((p) => p.y));
    expect(ys.size).toBeGreaterThanOrEqual(4);
    for (const p of LEVEL1.platforms) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(WORLD_W);
      expect(p.y + p.h).toBeLessThanOrEqual(WORLD_H);
    }
  });

  it("出生点在地面上", () => {
    const s = createGame();
    run(s, IDLE_INPUT, 0.3);
    expect(feet(s)).toBeCloseTo(596, 5);
    expect(s.players.bubu.y + CHARACTERS.bubu.h).toBeCloseTo(596, 5);
  });
});

describe("功能点2：平台碰撞", () => {
  it("从空中落到平台上站稳，不穿透", () => {
    const s = createGame();
    s.players.yier.x = 500;
    s.players.yier.y = 300; // 中层左段（y=430）上方
    s.players.yier.vy = 800; // 高速下落也不穿
    run(s, IDLE_INPUT, 1);
    expect(s.players.yier.onGround).toBe(true);
    expect(feet(s)).toBeCloseTo(430, 5);
  });

  it("侧面撞墙被挡住，不能穿墙", () => {
    const s = createGame({
      ...LEVEL1,
      pools: [],
      collectibles: [],
      name: "test",
      platforms: [
        { x: 0, y: 596, w: 960, h: 44 },
        { x: 800, y: 400, w: 30, h: 196 }, // 落地墙
      ],
    });
    s.players.yier.x = 700;
    run(s, RIGHT, 1.5);
    expect(s.players.yier.x).toBeCloseTo(800 - CHARACTERS.yier.w, 5);
    expect(feet(s)).toBeCloseTo(596, 5);
  });

  it("跳起顶到平台底面被挡回", () => {
    const s = createGame();
    s.players.yier.x = 500; // 中层左段正下方
    let minHead = Infinity;
    for (let i = 0; i < Math.round(1 / FIXED_DT); i++) {
      stepGame(s, { yier: { left: false, right: false, jump: i < 40 }, bubu: IDLE_INPUT }, FIXED_DT);
      minHead = Math.min(minHead, s.players.yier.y);
    }
    // 头顶最多碰到平台底面 430+18=448，不能穿进平台
    expect(minHead).toBeGreaterThanOrEqual(448 - 0.01);
    expect(feet(s)).toBeCloseTo(596, 5);
  });

  it("走出平台边缘会掉下去", () => {
    const s = createGame();
    s.players.yier.x = 760; // 中层右段（620~780）上
    s.players.yier.y = 430 - CHARACTERS.yier.h;
    run(s, RIGHT, 1.2);
    expect(feet(s)).toBeGreaterThan(430);
  });
});

describe("功能点2：台阶跳跃够得着（路线可行性）", () => {
  it("地面 -> 右侧台阶（515）", () => {
    const s = createGame();
    s.players.yier.x = 720; // 苦瓜汁池（640~710）之后
    let jumped = false;
    for (let i = 0; i < Math.round(3 / FIXED_DT); i++) {
      const wantJump = !jumped && s.players.yier.x > 735;
      if (wantJump) jumped = true;
      stepGame(s, { yier: wantJump || (jumped && !s.players.yier.onGround) ? RIGHT_JUMP : RIGHT, bubu: IDLE_INPUT }, FIXED_DT);
      if (jumped && s.players.yier.onGround) break;
    }
    expect(s.players.yier.onGround).toBe(true);
    expect(feet(s)).toBeCloseTo(515, 5);
  });

  it("右侧台阶 -> 中层右段（430）", () => {
    const s = createGame();
    s.players.yier.x = 880;
    s.players.yier.y = 515 - CHARACTERS.yier.h;
    let jumped = false;
    for (let i = 0; i < Math.round(3 / FIXED_DT); i++) {
      const wantJump = !jumped && s.players.yier.x < 825;
      if (wantJump) jumped = true;
      stepGame(s, { yier: wantJump || (jumped && !s.players.yier.onGround) ? LEFT_JUMP : LEFT, bubu: IDLE_INPUT }, FIXED_DT);
      if (jumped && s.players.yier.onGround) break;
    }
    expect(s.players.yier.onGround).toBe(true);
    expect(feet(s)).toBeCloseTo(430, 5);
  });
});
