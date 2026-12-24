import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import {
  createGame,
  isInDoor,
  poolKills,
  seesawSurfaceY,
  stepGame,
  type GameState,
} from "../src/game";
import { LEVEL1 } from "../src/level";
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

function feet(s: GameState, id: CharacterId) {
  return s.players[id].y + CHARACTERS[id].h;
}

/** 简易机器人：朝目标 x 走，前面有致命池子就跳。用来验证关卡路线真的能走通。 */
function botInput(s: GameState, id: CharacterId, targetX: number): PlayerInput {
  const p = s.players[id];
  const def = CHARACTERS[id];
  const centerX = p.x + def.w / 2;
  const dx = targetX - centerX;
  if (Math.abs(dx) < 6) return IDLE_INPUT;
  const dir = dx > 0 ? 1 : -1;
  let jump = false;
  if (p.onGround) {
    for (const pool of s.level.pools) {
      if (!poolKills(pool.kind, def.element)) continue;
      const gap =
        dir > 0 ? pool.rect.x - (p.x + def.w) : p.x - (pool.rect.x + pool.rect.w);
      const sameLevel = Math.abs(feet(s, id) - (pool.rect.y + pool.rect.h)) < 24;
      if (sameLevel && gap >= -4 && gap <= 18) jump = true;
    }
  }
  return { left: dir < 0, right: dir > 0, jump: jump || !p.onGround };
}

function runBots(
  s: GameState,
  targets: Record<CharacterId, number>,
  seconds: number,
  done: () => boolean,
) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    stepGame(
      s,
      { yier: botInput(s, "yier", targets.yier), bubu: botInput(s, "bubu", targets.bubu) },
      FIXED_DT,
    );
    if (done()) return true;
  }
  return done();
}

describe("功能点5：跷跷板机关", () => {
  it("一端站人下沉，另一端翘起把伙伴抬高", () => {
    const s = createGame();
    const seesaw = LEVEL1.seesaws[0]!;
    // 一二站左端，布布站右端偏内侧
    place(s, "yier", 188, seesawSurfaceY(seesaw, 0, 205));
    place(s, "bubu", 331, seesawSurfaceY(seesaw, 0, 350));
    s.players.yier.surface = "seesaw";
    s.players.yier.seesawIndex = 0;
    s.players.bubu.surface = "seesaw";
    s.players.bubu.seesawIndex = 0;
    const bubuFeet0 = feet(s, "bubu");
    for (let i = 0; i < Math.round(1.8 / FIXED_DT); i++) {
      stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
    }
    expect(s.seesawTilts[0]).toBeLessThan(-0.3); // 左低右高
    expect(feet(s, "bubu")).toBeLessThan(bubuFeet0 - 14); // 布布被抬高
    expect(feet(s, "yier")).toBeGreaterThan(seesaw.cy); // 一二一端下沉
  });

  it("被抬高的伙伴能跳上顶层平台", () => {
    const s = createGame();
    const seesaw = LEVEL1.seesaws[0]!;
    place(s, "yier", 188, seesawSurfaceY(seesaw, 0, 205));
    place(s, "bubu", 331, seesawSurfaceY(seesaw, 0, 350));
    s.players.yier.surface = "seesaw";
    s.players.yier.seesawIndex = 0;
    s.players.bubu.surface = "seesaw";
    s.players.bubu.seesawIndex = 0;
    for (let i = 0; i < Math.round(1.8 / FIXED_DT); i++) {
      stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
    }
    // 布布向右跳上顶层（y=250）
    let landed = false;
    for (let i = 0; i < Math.round(2.5 / FIXED_DT); i++) {
      const bubu = s.players.bubu;
      const jump = bubu.onGround || !landed;
      stepGame(
        s,
        { yier: IDLE_INPUT, bubu: { left: false, right: true, jump } },
        FIXED_DT,
      );
      if (bubu.onGround && bubu.surface === "platform" && Math.abs(feet(s, "bubu") - 250) < 1) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it("伙伴上去后，剩下的人能跳上翘起的一端借力上顶层", () => {
    const s = createGame();
    s.seesawTilts[0] = -0.34; // 左低右高（伙伴刚被抬上去后的状态）
    place(s, "bubu", 700, 250); // 布布已在顶层
    place(s, "yier", 320, 410); // 一二在中层
    let landed = false;
    let touchedSeesaw = false;
    let jumpHoldSteps = 0;
    for (let i = 0; i < Math.round(4 / FIXED_DT); i++) {
      const yier = s.players.yier;
      const onSeesaw = yier.onGround && yier.surface === "seesaw";
      if (onSeesaw) touchedSeesaw = true;
      const jumpFromGround =
        !touchedSeesaw && yier.onGround && yier.surface === "platform" && yier.x > 315;
      if (onSeesaw || jumpFromGround) jumpHoldSteps = 30; // 起跳后按住 0.25s 再松开
      // 跳上板时松开方向键落到板上，站稳立刻向右跳上顶层
      const centerX = yier.x + CHARACTERS.yier.w / 2;
      const moveRight = touchedSeesaw || centerX < 365;
      stepGame(
        s,
        {
          yier: { left: false, right: moveRight, jump: jumpHoldSteps > 0 },
          bubu: IDLE_INPUT,
        },
        FIXED_DT,
      );
      if (jumpHoldSteps > 0) jumpHoldSteps--;
      if (yier.onGround && yier.surface === "platform" && Math.abs(feet(s, "yier") - 250) < 1) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it("没人站时跷跷板保持倾斜（摩擦）", () => {
    const s = createGame();
    s.seesawTilts[0] = 0.2;
    for (let i = 0; i < Math.round(0.5 / FIXED_DT); i++) {
      stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
    }
    expect(s.seesawTilts[0]).toBe(0.2);
  });
});

describe("功能点5：完整第一关可通关（分段路线模拟）", () => {
  it("底层：两人从出生点跳过各自致命池到达右侧", () => {
    const s = createGame();
    const ok = runBots(s, { yier: 735, bubu: 735 }, 12, () =>
      ["yier", "bubu"].every(
        (id) => Math.abs(s.players[id as CharacterId].x + CHARACTERS[id as CharacterId].w / 2 - 735) < 10,
      ),
    );
    expect(ok).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it("顶层：两人走到各自门前通关（一二跳蜂蜜池，布布走过去）", () => {
    const s = createGame();
    place(s, "yier", 460, 250);
    place(s, "bubu", 460, 250);
    const ok = runBots(s, { yier: 814, bubu: 894 }, 10, () => s.won);
    expect(ok).toBe(true);
    expect(isInDoor(s, "yier")).toBe(true);
    expect(isInDoor(s, "bubu")).toBe(true);
    expect(s.deaths).toBe(0);
  });
});

describe("功能点5：关卡数据完整性", () => {
  it("出生点不在池子里、不在挡板里", () => {
    for (const id of ["yier", "bubu"] as const) {
      const spawn = LEVEL1.spawns[id];
      const rect = {
        x: spawn.x,
        y: spawn.feetY - CHARACTERS[id].h,
        w: CHARACTERS[id].w,
        h: CHARACTERS[id].h,
      };
      for (const pool of LEVEL1.pools) expect(rectsOverlap(rect, pool.rect)).toBe(false);
      for (const b of LEVEL1.barriers) expect(rectsOverlap(rect, b.rect)).toBe(false);
    }
  });

  it("双门落在顶层平台上，按钮落在中层平台上", () => {
    expect(LEVEL1.doors.yier.y + LEVEL1.doors.yier.h).toBe(250);
    expect(LEVEL1.doors.bubu.y + LEVEL1.doors.bubu.h).toBe(250);
    for (const btn of LEVEL1.buttons) {
      expect(btn.rect.y + btn.rect.h).toBe(410);
    }
  });

  it("池子宽度都在可跳过范围内（<=100px）", () => {
    for (const pool of LEVEL1.pools) expect(pool.rect.w).toBeLessThanOrEqual(100);
  });

  it("收集物齐全：糖葫芦和大鸡腿各 3 个", () => {
    expect(LEVEL1.collectibles.filter((c) => c.element === "milk")).toHaveLength(3);
    expect(LEVEL1.collectibles.filter((c) => c.element === "honey")).toHaveLength(3);
  });
});
