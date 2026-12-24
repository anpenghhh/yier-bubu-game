import { describe, expect, it } from "vitest";
import { applyFeatureFlags, FEATURES } from "../src/features";
import { createGame, portalAt, portalPair, stepGame, PORTAL_COOLDOWN } from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import { LEVELS, type Level, type Portal } from "../src/level";
import { IDLE_INPUT, type PlayerInput } from "../src/types";

const MILK_A: Portal = { id: "milk-a", pairId: "milk", kind: "milk", rect: { x: 200, y: 524, w: 44, h: 72 } };
const MILK_B: Portal = { id: "milk-b", pairId: "milk", kind: "milk", rect: { x: 700, y: 524, w: 44, h: 72 } };
const HONEY_A: Portal = { id: "honey-a", pairId: "honey", kind: "honey", rect: { x: 200, y: 338, w: 44, h: 72 } };
const HONEY_B: Portal = { id: "honey-b", pairId: "honey", kind: "honey", rect: { x: 700, y: 338, w: 44, h: 72 } };

function testLevel(partial: Partial<Level>): Level {
  return {
    name: "测试关", theme: "forest",
    spawns: { yier: { x: 60, feetY: 596 }, bubu: { x: 860, feetY: 596 } },
    platforms: [
      { x: 0, y: 596, w: 960, h: 44 },
      { x: 0, y: 410, w: 960, h: 18 },
    ],
    pools: [], buttons: [], barriers: [], seesaws: [], collectibles: [],
    doors: { yier: { x: 880, y: 338, w: 48, h: 72 }, bubu: { x: 20, y: 338, w: 48, h: 72 } },
    ...partial,
  };
}

const idle = { yier: IDLE_INPUT, bubu: IDLE_INPUT };
function run(state: ReturnType<typeof createGame>, seconds: number, inputs = idle) {
  for (let t = 0; t < seconds; t += 1 / 120) stepGame(state, inputs, 1 / 120);
}

/** 把角色中心放到某扇门中心（脚底对齐门底边）。 */
function putInPortal(state: ReturnType<typeof createGame>, id: "yier" | "bubu", portal: Portal) {
  const p = state.players[id];
  const w = id === "yier" ? 34 : 38;
  const h = id === "yier" ? 38 : 42;
  p.x = portal.rect.x + portal.rect.w / 2 - w / 2;
  p.y = portal.rect.y + portal.rect.h - h;
  p.vx = 0; p.vy = 0; p.onGround = true;
}

describe("传送门", () => {
  it("进入牛奶门从配对的另一扇牛奶门出来，脚底对齐门底边", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B] }));
    putInPortal(state, "yier", MILK_A);
    run(state, 0.05);
    const p = state.players.yier;
    expect(p.x + 17).toBeCloseTo(MILK_B.rect.x + MILK_B.rect.w / 2);
    expect(p.y + 38).toBeCloseTo(MILK_B.rect.y + MILK_B.rect.h);
    expect(state.events).toContain("portal");
  });

  it("两只熊都能用任意颜色的门，门色只区分配对", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B, HONEY_A, HONEY_B] }));
    putInPortal(state, "bubu", MILK_A); // 布布钻牛奶门
    putInPortal(state, "yier", HONEY_A); // 一二钻蜂蜜门
    run(state, 0.05);
    expect(state.players.bubu.x + 19).toBeCloseTo(MILK_B.rect.x + MILK_B.rect.w / 2);
    expect(state.players.yier.x + 17).toBeCloseTo(HONEY_B.rect.x + HONEY_B.rect.w / 2);
  });

  it("配对按 pairId 区分：蜂蜜门不会传到牛奶门", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B, HONEY_A, HONEY_B] }));
    expect(portalPair(state, HONEY_A)?.id).toBe("honey-b");
    expect(portalPair(state, MILK_B)?.id).toBe("milk-a");
    putInPortal(state, "yier", HONEY_B);
    run(state, 0.05);
    expect(state.players.yier.x + 17).toBeCloseTo(HONEY_A.rect.x + HONEY_A.rect.w / 2);
    expect(state.players.yier.y + 38).toBeCloseTo(HONEY_A.rect.y + HONEY_A.rect.h);
  });

  it("防抖：站在出口门里超过冷却也不会被传回去", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B] }));
    putInPortal(state, "yier", MILK_A);
    run(state, 0.05);
    expect(portalAt(state, state.players.yier)?.id).toBe("milk-b");
    run(state, PORTAL_COOLDOWN + 1.5); // 一直站着不动
    expect(portalAt(state, state.players.yier)?.id).toBe("milk-b");
    expect(state.events.filter((e) => e === "portal")).toHaveLength(1);
  });

  it("离开触发区并等冷却结束后再进入，才能传回去", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B] }));
    putInPortal(state, "yier", MILK_A);
    run(state, 0.05);
    // 走出出口门（向左走 0.6 秒，冷却也随之结束）
    const left: PlayerInput = { left: true, right: false, jump: false };
    run(state, 0.7, { yier: left, bubu: IDLE_INPUT });
    expect(portalAt(state, state.players.yier)).toBeNull();
    // 走回门里 -> 传回 A
    const right: PlayerInput = { left: false, right: true, jump: false };
    for (let t = 0; t < 1 && state.events.filter((e) => e === "portal").length < 2; t += 1 / 120) {
      stepGame(state, { yier: right, bubu: IDLE_INPUT }, 1 / 120);
    }
    expect(portalAt(state, state.players.yier)?.id).toBe("milk-a");
  });

  it("冷却期间快速离开再进入不会立刻再传，要再离开一次", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B] }));
    putInPortal(state, "yier", MILK_A);
    run(state, 0.05);
    // 瞬移到门外一小步再马上回来（冷却还没结束）
    state.players.yier.x = MILK_B.rect.x + MILK_B.rect.w + 30;
    run(state, 0.05);
    putInPortal(state, "yier", MILK_B);
    run(state, PORTAL_COOLDOWN + 0.5); // 站着等冷却结束也不被吸走
    expect(portalAt(state, state.players.yier)?.id).toBe("milk-b");
    // 离开再进入才传
    state.players.yier.x = MILK_B.rect.x + MILK_B.rect.w + 30;
    run(state, 0.05);
    putInPortal(state, "yier", MILK_B);
    run(state, 0.05);
    expect(portalAt(state, state.players.yier)?.id).toBe("milk-a");
  });

  it("落单的门（没有配对）不传送也不报错", () => {
    const state = createGame(testLevel({ portals: [MILK_A] }));
    putInPortal(state, "yier", MILK_A);
    run(state, 0.5);
    expect(portalAt(state, state.players.yier)?.id).toBe("milk-a");
    expect(state.events).not.toContain("portal");
  });

  it("擦边走过门框（中心没进框）不触发", () => {
    const state = createGame(testLevel({ portals: [MILK_A, MILK_B] }));
    const p = state.players.yier;
    p.x = MILK_A.rect.x - 30; // 身体与门框重叠但中心在框外
    p.y = 596 - 38;
    run(state, 0.3);
    expect(state.events).not.toContain("portal");
  });

  it("开关门控：未开 portal 时沙盒关传送门被剔除，开了才保留；状态为 testing", () => {
    expect(applyFeatureFlags(LAB_LEVEL, new Set()).portals).toBeUndefined();
    expect(applyFeatureFlags(LAB_LEVEL, new Set(["portal"])).portals).toHaveLength(4);
    expect(FEATURES.find((f) => f.id === "portal")?.status).toBe("ready");
  });

  it("所有关卡的传送门不能压在跷跷板站人区上（试玩回归）", () => {
    // 第七关出口原在跷跷板左端，布布站左端压板会被传送回地面，关卡配合被打断。
    for (const level of [...LEVELS, LAB_LEVEL]) {
      for (const portal of level.portals ?? []) {
        for (const seesaw of level.seesaws) {
          const sweep = {
            x: seesaw.cx - seesaw.halfLength,
            y: seesaw.cy - seesaw.maxTilt * seesaw.halfLength - 42,
            w: seesaw.halfLength * 2,
            h: seesaw.maxTilt * seesaw.halfLength * 2 + 42,
          };
          const overlapX = Math.min(portal.rect.x + portal.rect.w, sweep.x + sweep.w) - Math.max(portal.rect.x, sweep.x);
          const overlapY = Math.min(portal.rect.y + portal.rect.h, sweep.y + sweep.h) - Math.max(portal.rect.y, sweep.y);
          expect(overlapX <= 0 || overlapY <= 0, `${level.name} 传送门 ${portal.id} 压住跷跷板`).toBe(true);
        }
      }
    }
  });

  it("沙盒关摆了牛奶/蜂蜜各一对，配对完整同色", () => {
    const portals = LAB_LEVEL.portals ?? [];
    for (const kind of ["milk", "honey"] as const) {
      const pair = portals.filter((p) => p.kind === kind);
      expect(pair).toHaveLength(2);
      expect(pair[0]!.pairId).toBe(pair[1]!.pairId);
    }
  });
});
