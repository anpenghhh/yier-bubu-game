import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import { createGame, stepGame, type GameState } from "../src/game";
import { LEVEL1, LEVEL_DIAMOND } from "../src/level";
import { IDLE_INPUT, type CharacterId } from "../src/types";

function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x; p.y = feetY - CHARACTERS[id].h;
  p.vx = 0; p.vy = 0; p.onGround = true; p.surface = "platform";
}

function idle(s: GameState, seconds: number) {
  for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) {
    stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
  }
}

function atDoors(s: GameState) {
  place(s, "yier", s.level.doors.yier.x + 7, s.level.doors.yier.y + s.level.doors.yier.h);
  place(s, "bubu", s.level.doors.bubu.x + 5, s.level.doors.bubu.y + s.level.doors.bubu.h);
}

describe("爱心钻石特殊关", () => {
  it("特殊关数据带钻石，普通关不带", () => {
    expect(LEVEL_DIAMOND.heartDiamond).toBeDefined();
    expect(LEVEL1.heartDiamond).toBeUndefined();
  });

  it("没拿到钻石时双门锁定：两人站门前也不通关", () => {
    const s = createGame(LEVEL_DIAMOND);
    atDoors(s);
    idle(s, 1);
    expect(s.diamondCollected).toBe(false);
    expect(s.won).toBe(false);
  });

  it("任意一只熊碰到钻石即拿到并解锁双门", () => {
    for (const id of ["yier", "bubu"] as const) {
      const s = createGame(LEVEL_DIAMOND);
      const d = LEVEL_DIAMOND.heartDiamond!;
      place(s, id, d.x - CHARACTERS[id].w / 2, d.y + CHARACTERS[id].h / 2);
      idle(s, 0.2);
      expect(s.diamondCollected).toBe(true);
      expect(s.diamondBy).toBe(id);
      atDoors(s);
      idle(s, 0.5);
      expect(s.won).toBe(true);
    }
  });

  it("死亡重开后钻石重置，需要重新拿", () => {
    const s = createGame(LEVEL_DIAMOND);
    const d = LEVEL_DIAMOND.heartDiamond!;
    place(s, "yier", d.x - 17, d.y + 19);
    idle(s, 0.2);
    expect(s.diamondCollected).toBe(true);
    // 布布掉进牛奶池（中层左端）触发重开
    place(s, "bubu", 80, 410);
    idle(s, 0.5);
    expect(s.deaths).toBe(1);
    expect(s.diamondCollected).toBe(false);
    expect(s.diamondBy).toBeNull();
  });

  it("钻石位置机器人可达：中层右段平台走过去就能碰到", () => {
    const s = createGame(LEVEL_DIAMOND);
    place(s, "yier", 620, 410);
    place(s, "bubu", 760, 596);
    for (let i = 0; i < Math.round(6 / FIXED_DT) && !s.diamondCollected; i++) {
      stepGame(s, {
        yier: { left: false, right: true, jump: false },
        bubu: IDLE_INPUT,
      }, FIXED_DT);
    }
    expect(s.diamondCollected).toBe(true);
    expect(s.deaths).toBe(0);
  });
});
