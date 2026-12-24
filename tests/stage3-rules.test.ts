import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/characters";
import { FIXED_DT } from "../src/constants";
import {
  collectedCount,
  createGame,
  isInDoor,
  poolKills,
  stepGame,
  type GameState,
} from "../src/game";
import { IDLE_INPUT, type CharacterId } from "../src/types";

function run(s: GameState, seconds = 0.2) {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
  }
}

/** 把角色放到指定脚底位置 */
function place(s: GameState, id: CharacterId, x: number, feetY: number) {
  const p = s.players[id];
  p.x = x;
  p.y = feetY - CHARACTERS[id].h;
  p.vx = 0;
  p.vy = 0;
}

describe("功能点3：元素池子规则", () => {
  it("poolKills 真值表", () => {
    expect(poolKills("milk", "milk")).toBe(false);
    expect(poolKills("milk", "honey")).toBe(true);
    expect(poolKills("honey", "honey")).toBe(false);
    expect(poolKills("honey", "milk")).toBe(true);
    expect(poolKills("bitter", "milk")).toBe(true);
    expect(poolKills("bitter", "honey")).toBe(true);
  });

  it("一二进牛奶池没事，布布进牛奶池死亡重开", () => {
    const s = createGame();
    place(s, "yier", 320, 596); // 牛奶池 x300~390
    run(s);
    expect(s.deaths).toBe(0);
    place(s, "bubu", 330, 596);
    run(s, 0.05);
    expect(s.deaths).toBe(1);
    expect(s.lastDeath).toBe("bubu");
    // 两人回出生点
    expect(s.players.yier.x).toBe(s.level.spawns.yier.x);
    expect(s.players.bubu.x).toBe(s.level.spawns.bubu.x);
  });

  it("布布进蜂蜜池没事，一二进蜂蜜池死亡", () => {
    const s = createGame();
    place(s, "bubu", 500, 596); // 蜂蜜池 x470~560
    run(s);
    expect(s.deaths).toBe(0);
    place(s, "yier", 510, 596);
    run(s, 0.05);
    expect(s.deaths).toBe(1);
    expect(s.lastDeath).toBe("yier");
  });

  it("绿色苦瓜汁池两人碰都死", () => {
    for (const id of ["yier", "bubu"] as const) {
      const s = createGame();
      place(s, id, 660, 596); // 苦瓜汁池 x640~710
      run(s, 0.05);
      expect(s.deaths).toBe(1);
      expect(s.lastDeath).toBe(id);
    }
  });

  it("跳过苦瓜汁池不死（空中不碰池面）", () => {
    const s = createGame();
    place(s, "yier", 600, 596);
    let jumped = false;
    for (let i = 0; i < Math.round(2 / FIXED_DT); i++) {
      const wantJump = !jumped && s.players.yier.x > 605;
      if (wantJump) jumped = true;
      stepGame(
        s,
        {
          yier: { left: false, right: true, jump: wantJump || (jumped && !s.players.yier.onGround) },
          bubu: IDLE_INPUT,
        },
        FIXED_DT,
      );
      if (jumped && s.players.yier.onGround && s.players.yier.x > 710) break;
    }
    expect(s.deaths).toBe(0);
    expect(s.players.yier.x).toBeGreaterThan(710);
  });
});

describe("功能点3：收集物收集规则", () => {
  it("糖葫芦只有一二能吃，布布碰到不收集", () => {
    const s = createGame();
    place(s, "bubu", 330, 596); // 糖葫芦 (345,558) 下方，但布布站在牛奶池里会死，换个位置验证
    s.players.bubu.y = 558 - CHARACTERS.bubu.h; // 悬空贴住收集物
    stepGame(s, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, FIXED_DT);
    expect(collectedCount(s, "milk")).toBe(0);
    expect(s.deaths).toBe(0);
  });

  it("一二吃糖葫芦、布布吃大鸡腿，计数正确", () => {
    const s = createGame();
    place(s, "yier", 328, 596); // 牛奶池里的糖葫芦
    place(s, "bubu", 498, 596); // 蜂蜜池里的大鸡腿
    run(s, 0.05);
    expect(collectedCount(s, "milk")).toBe(1);
    expect(collectedCount(s, "honey")).toBe(1);
    expect(s.deaths).toBe(0);
  });

  it("死亡后收集物重置", () => {
    const s = createGame();
    place(s, "yier", 328, 596);
    run(s, 0.05);
    expect(collectedCount(s, "milk")).toBe(1);
    place(s, "yier", 660, 596); // 苦瓜汁池
    run(s, 0.05);
    expect(s.deaths).toBe(1);
    expect(collectedCount(s, "milk")).toBe(0);
  });
});

describe("功能点3：出口双门通关", () => {
  it("只有一人到门前不通关，两人同时到各自门前才通关", () => {
    const s = createGame();
    place(s, "yier", 797, 270); // 一二的门 x790~838，顶层
    run(s, 0.1);
    expect(isInDoor(s, "yier")).toBe(true);
    expect(s.won).toBe(false);
    place(s, "bubu", 875, 270); // 布布的门 x870~918
    run(s, 0.1);
    expect(isInDoor(s, "bubu")).toBe(true);
    expect(s.won).toBe(true);
  });

  it("站到对方的门前不算", () => {
    const s = createGame();
    place(s, "yier", 877, 270); // 一二站布布的门
    place(s, "bubu", 795, 270); // 布布站一二的门
    run(s, 0.1);
    expect(isInDoor(s, "yier")).toBe(false);
    expect(isInDoor(s, "bubu")).toBe(false);
    expect(s.won).toBe(false);
  });
});
