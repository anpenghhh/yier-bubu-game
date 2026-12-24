import { describe, expect, it } from "vitest";
import {
  FEATURES,
  isDevMode,
  parseExpParam,
  resolveEnabledFeatures,
} from "../src/features";
import { createGame, stepGame } from "../src/game";
import { LAB_LEVEL } from "../src/lab-level";
import { LEVELS } from "../src/level";
import { IDLE_INPUT } from "../src/types";
import { APP_VERSION, resolveChannel, versionLabel } from "../src/version";

describe("实验功能开关", () => {
  it("每个实验功能都有唯一 id 且默认不开启", () => {
    const ids = FEATURES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(resolveEnabledFeatures({ search: "", devMode: true }).size).toBe(0);
  });

  it("?exp=portal,fan 解析并过滤未登记的 id", () => {
    expect([...parseExpParam("?exp=portal,fan")].sort()).toEqual(["fan", "portal"]);
    expect([...parseExpParam("?exp=portal,nope,")]).toEqual(["portal"]);
    expect(parseExpParam("").size).toBe(0);
  });

  it("正式版（非实验模式）就算带 ?exp= 也强制全关", () => {
    const enabled = resolveEnabledFeatures({
      search: "?exp=portal,fan",
      devMode: false,
    });
    expect(enabled.size).toBe(0);
  });

  it("测试模式下只认 URL ?exp= 参数", () => {
    const enabled = resolveEnabledFeatures({
      search: "?exp=portal,fan,nope",
      devMode: true,
    });
    expect([...enabled].sort()).toEqual(["fan", "portal"]);
  });

  it("实验模式判定：dev 渠道 / vite dev / ?dev=1，正式版默认关", () => {
    expect(isDevMode("", "dev", false)).toBe(true);
    expect(isDevMode("", "stable", true)).toBe(true);
    expect(isDevMode("?dev=1", "stable", false)).toBe(true);
    expect(isDevMode("", "stable", false)).toBe(false);
    expect(isDevMode("?dev=0", "stable", false)).toBe(false);
  });

});

describe("版本与渠道", () => {
  it("渠道判定与展示文案", () => {
    expect(resolveChannel("dev", false)).toBe("dev");
    expect(resolveChannel("stable", true)).toBe("stable");
    expect(resolveChannel(undefined, true)).toBe("dev");
    expect(resolveChannel(undefined, false)).toBe("stable");
    expect(versionLabel("dev")).toBe(`v${APP_VERSION} · dev 实验版`);
    expect(versionLabel("stable")).toBe(`v${APP_VERSION} · stable 正式版`);
  });
});

describe("测试沙盒关", () => {
  it("不进正式关卡列表，现有机关齐全", () => {
    expect(LEVELS).not.toContain(LAB_LEVEL);
    expect(LAB_LEVEL.buttons.length).toBeGreaterThan(0);
    expect(LAB_LEVEL.barriers.length).toBeGreaterThan(0);
    expect(LAB_LEVEL.seesaws.length).toBeGreaterThan(0);
    expect(LAB_LEVEL.springs?.length).toBeGreaterThan(0);
    expect(LAB_LEVEL.movers?.length).toBeGreaterThan(0);
    expect(LAB_LEVEL.levers?.length).toBeGreaterThan(0);
  });

  it("能正常创建并推进模拟，两只熊出生不死", () => {
    const state = createGame(LAB_LEVEL);
    for (let i = 0; i < 120; i++) {
      stepGame(state, { yier: IDLE_INPUT, bubu: IDLE_INPUT }, 1 / 120);
    }
    expect(state.deaths).toBe(0);
    expect(state.won).toBe(false);
  });
});
