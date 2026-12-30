import { describe, expect, it } from "vitest";
import { createGame, startFan } from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import { render } from "../src/render";

/** 用记录型假 ctx 跑一遍渲染，保证手绘代码不抛错、确实画了东西。 */
function fakeCtx() {
  const calls: string[] = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "createLinearGradient") return () => gradient;
        return (...args: unknown[]) => {
          calls.push(String(prop));
          void args;
        };
      },
      set() {
        return true;
      },
    },
  );
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe("渲染冒烟", () => {
  it("第一关整帧渲染不抛错且绘制调用充足", () => {
    const { ctx, calls } = fakeCtx();
    const s = createGame();
    s.time = 1.23;
    render(ctx, s);
    expect(calls.length).toBeGreaterThan(200);
    expect(calls).toContain("ellipse");
    expect(calls).toContain("fillText");
  });

  it("沙盒关全机关（传送门/风扇运行中/蜂蜜罐箱子）渲染不抛错", () => {
    const { ctx, calls } = fakeCtx();
    const s = createGame(LAB_LEVEL);
    s.time = 2.34;
    startFan(s, LAB_LEVEL.fans![0]!); // 风扇运行态：气流线+种子
    render(ctx, s);
    expect(calls.length).toBeGreaterThan(400);
    expect(calls).toContain("ellipse");
  });
});
