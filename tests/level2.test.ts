import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import {
  createGame,
  isBarrierOpen,
  poolKills,
  seesawSurfaceY,
  settlementRating,
  stepGame,
  type GameState,
} from "../src/game";
import { LEVEL2, LEVELS } from "../src/level";
import { IDLE_INPUT, rectsOverlap, type CharacterId, type PlayerInput } from "../src/types";

function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x;
  p.y = feetY - CHARACTERS[id].h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.surface = "platform";
}

function botInput(s: GameState, id: CharacterId, targetX: number): PlayerInput {
  const p = s.players[id];
  const def = CHARACTERS[id];
  const dx = targetX - (p.x + def.w / 2);
  if (Math.abs(dx) < 6) return IDLE_INPUT;
  const dir = dx > 0 ? 1 : -1;
  let jump = false;
  if (p.onGround) {
    for (const pool of s.level.pools) {
      if (!poolKills(pool.kind, def.element)) continue;
      const gap = dir > 0 ? pool.rect.x - (p.x + def.w) : p.x - (pool.rect.x + pool.rect.w);
      const sameLevel = Math.abs(p.y + def.h - (pool.rect.y + pool.rect.h)) < 24;
      if (sameLevel && gap >= -4 && gap <= 18) jump = true;
    }
  }
  return { left: dir < 0, right: dir > 0, jump: jump || !p.onGround };
}

function runBots(s: GameState, targets: Record<CharacterId, number>, seconds: number, done: () => boolean) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    stepGame(s, { yier: botInput(s, "yier", targets.yier), bubu: botInput(s, "bubu", targets.bubu) }, FIXED_DT);
    if (done()) return true;
  }
  return done();
}

describe("第二关 · 蜂蜜小径", () => {
  it("关卡列表第二关是夕阳主题，第二关是夕阳主题", () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(2);
    expect(LEVEL2.theme).toBe("sunset");
  });

  it("数据完整性：出生点安全、双门在顶层、收集物齐全", () => {
    for (const id of ["yier", "bubu"] as const) {
      const spawn = LEVEL2.spawns[id];
      const rect = { x: spawn.x, y: spawn.feetY - CHARACTERS[id].h, w: CHARACTERS[id].w, h: CHARACTERS[id].h };
      for (const pool of LEVEL2.pools) expect(rectsOverlap(rect, pool.rect)).toBe(false);
      for (const b of LEVEL2.barriers) expect(rectsOverlap(rect, b.rect)).toBe(false);
    }
    expect(LEVEL2.doors.yier.y + LEVEL2.doors.yier.h).toBe(250);
    expect(LEVEL2.doors.bubu.y + LEVEL2.doors.bubu.h).toBe(250);
    expect(LEVEL2.collectibles.filter((c) => c.element === "milk")).toHaveLength(3);
    expect(LEVEL2.collectibles.filter((c) => c.element === "honey")).toHaveLength(3);
  });

  it("底层：两人从右侧出生点向左跳过池子到达左侧", () => {
    const s = createGame(LEVEL2);
    const ok = runBots(s, { yier: 205, bubu: 205 }, 12, () =>
      (["yier", "bubu"] as const).every(
        (id) => Math.abs(s.players[id].x + CHARACTERS[id].w / 2 - 205) < 10,
      ),
    );
    expect(ok).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it("挡板：布布踩左按钮放行一二，一二踩右按钮放行布布", () => {
    const s = createGame(LEVEL2);
    // 挡板 x352~368，左按钮 x226~270，右按钮 x416~460，中层 y410
    place(s, "bubu", 232, 410);
    place(s, "yier", 300, 410);
    for (let i = 0; i < Math.round(1.2 / FIXED_DT); i++) {
      stepGame(s, { yier: { left: false, right: true, jump: false }, bubu: IDLE_INPUT }, FIXED_DT);
    }
    expect(isBarrierOpen(s, "gate1")).toBe(true);
    expect(s.players.yier.x).toBeGreaterThan(380);
    place(s, "yier", 422, 410);
    for (let i = 0; i < Math.round(1.5 / FIXED_DT); i++) {
      stepGame(s, { yier: IDLE_INPUT, bubu: { left: false, right: true, jump: false } }, FIXED_DT);
    }
    expect(s.players.bubu.x).toBeGreaterThan(380);
    expect(s.deaths).toBe(0);
  });

  it("跷跷板：布布压右端把一二抬起，一二跳上顶层", () => {
    const s = createGame(LEVEL2);
    const seesaw = LEVEL2.seesaws[0]!;
    place(s, "bubu", 736, seesawSurfaceY(seesaw, 0, 755));
    place(s, "yier", 593, seesawSurfaceY(seesaw, 0, 610));
    s.players.bubu.surface = "seesaw";
    s.players.bubu.seesawIndex = 0;
    s.players.yier.surface = "seesaw";
    s.players.yier.seesawIndex = 0;
    for (let i = 0; i < Math.round(1.8 / FIXED_DT); i++) {
      stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
    }
    expect(s.seesawTilts[0]).toBeGreaterThan(0.3); // 右低左高
    let landed = false;
    for (let i = 0; i < Math.round(2.5 / FIXED_DT); i++) {
      const yier = s.players.yier;
      stepGame(
        s,
        { yier: { left: true, right: false, jump: yier.onGround || !landed }, bubu: IDLE_INPUT },
        FIXED_DT,
      );
      if (yier.onGround && yier.surface === "platform" && Math.abs(yier.y + CHARACTERS.yier.h - 250) < 1) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it("顶层：两人向左走到各自门前通关", () => {
    const s = createGame(LEVEL2);
    place(s, "yier", 470, 250);
    place(s, "bubu", 470, 250);
    const ok = runBots(s, { yier: 146, bubu: 66 }, 10, () => s.won);
    expect(ok).toBe(true);
    expect(s.deaths).toBe(0);
  });
});

describe("通关结算评级", () => {
  it("全收集零死亡 3 颗心，收集过半少死亡 2 颗，否则 1 颗", () => {
    const s = createGame();
    s.collectibles.forEach((c) => (c.collected = true));
    expect(settlementRating(s)).toBe(3);
    s.deaths = 2;
    expect(settlementRating(s)).toBe(2);
    s.collectibles.forEach((c, i) => (c.collected = i < 2));
    s.deaths = 5;
    expect(settlementRating(s)).toBe(1);
  });
});
