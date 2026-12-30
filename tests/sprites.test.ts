import { describe, expect, it } from "vitest";
import { spriteFrame } from "../src/sprites";

const ground = { onGround: true, vx: 0, vy: 0, landTimer: 0 };

describe("spriteFrame 精灵图选帧", () => {
  it("站立待机帧随时间轮换", () => {
    expect(spriteFrame(ground, 0).action).toBe("idle");
    expect(spriteFrame(ground, 0).col).not.toBe(spriteFrame(ground, 1).col);
  });

  it("移动走路帧轮换", () => {
    const p = { ...ground, vx: 180 };
    expect(spriteFrame(p, 0).action).toBe("walk");
    const cols = new Set([0, 0.13, 0.26, 0.39].map((t) => spriteFrame(p, t).col));
    expect(cols.size).toBe(4);
  });

  it("空中按竖直速度分上升/最高点/下落", () => {
    const air = { onGround: false, vx: 0, landTimer: 0 };
    expect(spriteFrame({ ...air, vy: -400 }, 0)).toEqual({ action: "jump", col: 1 });
    expect(spriteFrame({ ...air, vy: 0 }, 0)).toEqual({ action: "jump", col: 2 });
    expect(spriteFrame({ ...air, vy: 400 }, 0)).toEqual({ action: "jump", col: 3 });
  });

  it("落地瞬间下蹲帧", () => {
    expect(spriteFrame({ ...ground, landTimer: 0.15 }, 0)).toEqual({ action: "jump", col: 0 });
  });
});
