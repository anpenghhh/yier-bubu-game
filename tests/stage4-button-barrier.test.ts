import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import { createGame, isBarrierOpen, isButtonPressed, stepGame, type GameState } from "../src/game";
import { IDLE_INPUT, type CharacterId, type PlayerInput } from "../src/types";

const LEFT: PlayerInput = { left: true, right: false, jump: false };
const RIGHT: PlayerInput = { left: false, right: true, jump: false };

function run(
  s: GameState,
  inputs: Partial<Record<CharacterId, PlayerInput>>,
  seconds: number,
) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    stepGame(
      s,
      { yier: inputs.yier ?? IDLE_INPUT, bubu: inputs.bubu ?? IDLE_INPUT },
      FIXED_DT,
    );
  }
}

function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x;
  p.y = feetY - CHARACTERS[id].h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
}

// 挡板 x592~608（中层 y410），右按钮 x690~734，左按钮 x500~544
describe("功能点4：按钮 + 挡板机关", () => {
  it("没人踩按钮时挡板关闭，挡住去路且跳不过去", () => {
    const s = createGame();
    place(s, "yier", 640, 410); // 中层右段
    run(s, { yier: LEFT }, 1);
    expect(isBarrierOpen(s, "gate1")).toBe(false);
    expect(s.players.yier.x).toBeCloseTo(608, 5); // 被挡在挡板右侧

    // 跳也跳不过 130px 高的挡板
    let minX = Infinity;
    for (let i = 0; i < Math.round(1.5 / FIXED_DT); i++) {
      stepGame(
        s,
        { yier: { left: true, right: false, jump: i % 90 === 0 }, bubu: IDLE_INPUT },
        FIXED_DT,
      );
      minX = Math.min(minX, s.players.yier.x);
    }
    expect(minX).toBeGreaterThanOrEqual(607);
  });

  it("踩住按钮挡板打开，松开关闭", () => {
    const s = createGame();
    place(s, "bubu", 695, 410); // 右按钮上
    run(s, {}, 0.1);
    expect(isButtonPressed(s, s.level.buttons[0]!)).toBe(true);
    expect(isBarrierOpen(s, "gate1")).toBe(true);

    place(s, "bubu", 640, 410); // 走开
    run(s, {}, 0.1);
    expect(isBarrierOpen(s, "gate1")).toBe(false);
  });

  it("跳过按钮（空中）不算踩住", () => {
    const s = createGame();
    place(s, "bubu", 695, 400); // 按钮上方空中
    s.players.bubu.onGround = false;
    stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
    expect(isBarrierOpen(s, "gate1")).toBe(false);
  });

  it("双人配合全流程：一人踩右按钮放行，另一人过后踩左按钮放行回来的人", () => {
    const s = createGame();
    // 布布踩右按钮，一二从右段走过挡板到左段
    place(s, "bubu", 695, 410);
    place(s, "yier", 640, 410);
    run(s, { yier: LEFT }, 1.2);
    expect(s.players.yier.x).toBeLessThan(560); // 已穿过挡板位置
    expect(isBarrierOpen(s, "gate1")).toBe(true);

    // 一二走到左按钮踩住，布布离开右按钮走过来
    place(s, "yier", 505, 410);
    run(s, {}, 0.1);
    expect(isBarrierOpen(s, "gate1")).toBe(true);
    run(s, { bubu: LEFT }, 1.5);
    expect(s.players.bubu.x).toBeLessThan(560);
    expect(s.deaths).toBe(0);
  });

  it("挡板关闭时正站在挡板里的人被推出，不会卡死", () => {
    const s = createGame();
    place(s, "bubu", 695, 410); // 踩住打开
    place(s, "yier", 583, 410); // 站在挡板正下方位置
    run(s, {}, 0.1);
    expect(isBarrierOpen(s, "gate1")).toBe(true);
    place(s, "bubu", 640, 410); // 松开，挡板关闭
    run(s, {}, 0.3);
    expect(isBarrierOpen(s, "gate1")).toBe(false);
    const yier = s.players.yier;
    const insideBarrier = yier.x < 608 && yier.x + CHARACTERS.yier.w > 592;
    expect(insideBarrier).toBe(false);
  });

  it("按钮配色：一二粉、布布橘", () => {
    const s = createGame();
    const owners = s.level.buttons.map((b) => b.owner).sort();
    expect(owners).toEqual(["bubu", "yier"]);
    expect(CHARACTERS.yier.accentColor).toBe("#ff8fb8");
    expect(CHARACTERS.bubu.accentColor).toBe("#ffa03d");
  });
});
