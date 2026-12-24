import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import { createGame, poolKills, stepGame, type GameState } from "../src/game";
import { LEVELS } from "../src/level";
import { IDLE_INPUT, rectsOverlap, type CharacterId, type PlayerInput } from "../src/types";

function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x; p.y = feetY - CHARACTERS[id].h;
  p.vx = 0; p.vy = 0; p.onGround = true; p.surface = "platform";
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
  for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) {
    stepGame(s, { yier: botInput(s, "yier", targets.yier), bubu: botInput(s, "bubu", targets.bubu) }, FIXED_DT);
    if (done()) return true;
  }
  return done();
}

describe("六关完整性", () => {
  it("共 6 关，主题各不相同", () => {
    expect(LEVELS).toHaveLength(6);
    expect(new Set(LEVELS.map((l) => l.theme)).size).toBe(6);
  });

  it("每关出生点安全、收集物 3+3、池宽可跳过、双门落在平台上", () => {
    for (const level of LEVELS) {
      for (const id of ["yier", "bubu"] as const) {
        const spawn = level.spawns[id];
        const rect = { x: spawn.x, y: spawn.feetY - CHARACTERS[id].h, w: CHARACTERS[id].w, h: CHARACTERS[id].h };
        for (const pool of level.pools) expect(rectsOverlap(rect, pool.rect)).toBe(false);
        const door = level.doors[id];
        const doorFeet = door.y + door.h;
        expect(level.platforms.some((pf) => pf.y === doorFeet && door.x >= pf.x && door.x + door.w <= pf.x + pf.w)).toBe(true);
      }
      expect(level.collectibles.filter((c) => c.element === "milk")).toHaveLength(3);
      expect(level.collectibles.filter((c) => c.element === "honey")).toHaveLength(3);
      for (const pool of level.pools) expect(pool.rect.w).toBeLessThanOrEqual(100);
    }
  });

  it("新关卡都带新机关组合", () => {
    expect(LEVELS[2]!.springs?.length).toBeGreaterThan(0);
    expect(LEVELS[2]!.levers?.length).toBeGreaterThan(0);
    expect(LEVELS[3]!.movers?.length).toBeGreaterThan(0);
    expect(LEVELS[4]!.springs?.length).toBe(2);
    expect(LEVELS[5]!.movers?.length).toBeGreaterThan(0);
    expect(LEVELS[5]!.springs?.length).toBeGreaterThan(0);
    expect(LEVELS[5]!.levers?.length).toBeGreaterThan(0);
  });

  it.each([2, 4])("第 %i 关（左往右）地面机器人路线可达右侧", (idx) => {
    const s = createGame(LEVELS[idx]);
    // 第五关地面有蹦床，机器人会被弹起，目标放宽到 x>680
    const ok = runBots(s, { yier: 735, bubu: 735 }, 16, () =>
      ["yier", "bubu"].every((id) => s.players[id as CharacterId].x > 680));
    expect(ok).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it.each([3, 5])("第 %i 关（右往左）地面机器人路线可达左侧", (idx) => {
    const s = createGame(LEVELS[idx]);
    const ok = runBots(s, { yier: 225, bubu: 225 }, 16, () =>
      ["yier", "bubu"].every((id) => s.players[id as CharacterId].x < 280));
    expect(ok).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it.each([2, 3, 4, 5])("第 %i 关顶层机器人走到双门通关", (idx) => {
    const level = LEVELS[idx]!;
    const s = createGame(level);
    const topY = level.doors.yier.y + level.doors.yier.h;
    const startX = level.doors.yier.x > 480 ? 460 : 460;
    place(s, "yier", startX, topY);
    place(s, "bubu", startX, topY);
    const ok = runBots(
      s,
      { yier: level.doors.yier.x + 24, bubu: level.doors.bubu.x + 24 },
      12,
      () => s.won,
    );
    expect(ok).toBe(true);
    expect(s.deaths).toBe(0);
  });
});
