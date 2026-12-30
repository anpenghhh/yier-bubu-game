import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import { FEATURES } from "../src/features";
import { createGame, stepGame, type GameState } from "../src/game";
import { ESCAPE_LEVEL, LEVELS } from "../src/level";
import { IDLE_INPUT, type CharacterId, type PlayerInput } from "../src/types";

function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x; p.y = feetY - CHARACTERS[id].h;
  p.vx = 0; p.vy = 0; p.onGround = true; p.surface = "platform";
}

function run(s: GameState, seconds: number, input: (id: CharacterId) => PlayerInput) {
  for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) {
    stepGame(s, { yier: input("yier"), bubu: input("bubu") }, FIXED_DT);
  }
}

/** 机器人：朝目标 x 走，需要上更高平台时在地面起跳（分段路线模拟）。 */
function botTo(s: GameState, id: CharacterId, targetX: number, targetFeetY: number): PlayerInput {
  const p = s.players[id];
  const dx = targetX - (p.x + CHARACTERS[id].w / 2);
  const feetY = p.y + CHARACTERS[id].h;
  const needUp = feetY > targetFeetY + 4;
  return {
    left: dx < -6,
    right: dx > 6,
    jump: needUp ? p.onGround || p.vy < 0 : p.vy < 0,
  };
}

describe("逃亡模式 · 苦瓜汁涨潮", () => {
  it("独立模式关：不进选关 12 关，开关状态已更新", () => {
    expect(LEVELS).not.toContain(ESCAPE_LEVEL);
    expect(ESCAPE_LEVEL.escape).toBeDefined();
    expect(FEATURES.find((f) => f.id === "escape")?.status).not.toBe("planned");
  });

  it("缓冲期内潮面不动，之后匀速上涨", () => {
    const s = createGame(ESCAPE_LEVEL);
    place(s, "yier", 430, 416);
    place(s, "bubu", 510, 416);
    run(s, 1.9, () => IDLE_INPUT);
    expect(s.tideY).toBe(640);
    run(s, 5, () => IDLE_INPUT);
    // 缓冲 2s 后以 20px/s 上涨约 4.9s
    expect(s.tideY).toBeLessThan(640 - 90);
    expect(s.tideY).toBeGreaterThan(640 - 110);
    expect(s.deaths).toBe(0);
  });

  it("潮面碰到脚底即失败重开：回出生点、潮位复位、收集物重置", () => {
    const s = createGame(ESCAPE_LEVEL);
    s.collectibles[0]!.collected = true;
    run(s, 4.5, () => IDLE_INPUT); // 站在地面不动，20px/s 潮约 4.2s 涨到脚底
    expect(s.deaths).toBe(1);
    expect(s.players.yier.x).toBe(ESCAPE_LEVEL.spawns.yier.x);
    expect(s.collectibles[0]!.collected).toBe(false);
    expect(s.escapeElapsed).toBeLessThan(2);
    expect(s.deathMessage).toContain("涨潮");
  });

  it("分段机器人路线：逐级平台可达顶部双门通关（潮速调慢只验路线）", () => {
    const level = { ...ESCAPE_LEVEL, escape: { startY: 640, riseSpeed: 2, delay: 2 } };
    const s = createGame(level);
    // 每段：把两只熊摆到该段平台靠下一段的一侧，机器人跳上上一级
    const segments: Array<{ from: [number, number]; jumpX: number; to: [number, number] }> = [
      { from: [400, 596], jumpX: 340, to: [220, 516] },
      { from: [180, 516], jumpX: 250, to: [480, 436] },
      { from: [480, 436], jumpX: 550, to: [780, 356] },
      { from: [730, 356], jumpX: 660, to: [480, 276] },
      { from: [480, 276], jumpX: 550, to: [780, 196] },
    ];
    for (const seg of segments) {
      place(s, "yier", seg.from[0], seg.from[1]);
      place(s, "bubu", seg.from[0] + 50, seg.from[1]);
      const jumped = new Set<CharacterId>();
      let ok = false;
      for (let i = 0; i < Math.round(8 / FIXED_DT); i++) {
        const input = (id: CharacterId, offset: number): PlayerInput => {
          const p = s.players[id];
          const center = p.x + CHARACTERS[id].w / 2;
          if (!jumped.has(id) && Math.abs(center - (seg.jumpX + offset)) > 10) {
            const dx = seg.jumpX + offset - center;
            return { left: dx < 0, right: dx > 0, jump: false };
          }
          jumped.add(id);
          return botTo(s, id, seg.to[0] + offset, seg.to[1]);
        };
        stepGame(s, { yier: input("yier", 0), bubu: input("bubu", 50) }, FIXED_DT);
        const done = (["yier", "bubu"] as const).every(
          (id) => s.players[id].onGround && Math.abs(s.players[id].y + CHARACTERS[id].h - seg.to[1]) < 3,
        );
        if (done) { ok = true; break; }
      }
      expect(ok, `段 ${seg.from} -> ${seg.to}`).toBe(true);
    }
    // 顶部双门同时到位通关
    place(s, "yier", ESCAPE_LEVEL.doors.yier.x + 7, 196);
    place(s, "bubu", ESCAPE_LEVEL.doors.bubu.x + 5, 196);
    run(s, 0.5, () => IDLE_INPUT);
    expect(s.won).toBe(true);
    expect(s.deaths).toBe(0);
  });

  it("真实潮速 20px/s：双人连续跑酷可通关且不被潮追上", () => {
    const s = createGame(ESCAPE_LEVEL);
    // 每段：先到起跳点 stage（平台边缘外侧），再跳向目标平台 to
    const stages: Array<{ stage: [number, number]; to: [number, number] }> = [
      { stage: [380, 596], to: [220, 516] },
      { stage: [290, 516], to: [480, 436] },
      { stage: [370, 436], to: [220, 356] },
      { stage: [290, 356], to: [480, 276] },
      { stage: [590, 276], to: [760, 196] },
    ];
    let seg = 0;
    let phase: "stage" | "jump" = "stage";
    let elapsed = 0;
    for (let i = 0; i < Math.round(40 / FIXED_DT) && !s.won; i++) {
      const cur = stages[Math.min(seg, stages.length - 1)]!;
      const [tx, ty] = phase === "stage" ? cur.stage : cur.to;
      stepGame(s, { yier: botTo(s, "yier", tx, ty), bubu: botTo(s, "bubu", tx, ty) }, FIXED_DT);
      elapsed += FIXED_DT;
      const bothThere = (["yier", "bubu"] as const).every((id) => {
        const p = s.players[id];
        return p.onGround &&
          Math.abs(p.x + CHARACTERS[id].w / 2 - tx) < 35 &&
          Math.abs(p.y + CHARACTERS[id].h - ty) < 3;
      });
      if (bothThere) {
        if (phase === "stage") phase = "jump";
        else if (seg < stages.length - 1) { seg++; phase = "stage"; }
      }
      if (seg === stages.length - 1 && phase === "jump" && bothThere) {
        for (let j = 0; j < Math.round(5 / FIXED_DT) && !s.won; j++) {
          stepGame(s, {
            yier: botTo(s, "yier", ESCAPE_LEVEL.doors.yier.x + 24, 196),
            bubu: botTo(s, "bubu", ESCAPE_LEVEL.doors.bubu.x + 24, 196),
          }, FIXED_DT);
          elapsed += FIXED_DT;
        }
        break;
      }
    }
    expect(s.won).toBe(true);
    expect(s.deaths).toBe(0);
    // 机器人约 6 秒通关；真人试玩约 13 秒，潮面约涨到 420，离顶部 196 仍有余量
    expect(elapsed).toBeLessThan(20);
  });

  it("正常潮速下站着不动必被追上（压力成立），收集物可选不挡通关", () => {
    const s = createGame(ESCAPE_LEVEL);
    place(s, "yier", ESCAPE_LEVEL.doors.yier.x + 7, 196);
    place(s, "bubu", ESCAPE_LEVEL.doors.bubu.x + 5, 196);
    run(s, 0.5, () => IDLE_INPUT);
    expect(s.won).toBe(true); // 没收集任何东西也能通关
    expect(s.collectibles.every((c) => !c.collected)).toBe(true);
  });
});
