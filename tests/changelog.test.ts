import { describe, expect, it } from "vitest";
import {
  CHANGELOG,
  changelogFor,
  compareVersions,
  isCurrentVersion,
  latestReleased,
} from "../src/changelog";
import { APP_VERSION } from "../src/version";
import { checkForUpdate, describeCheckResult } from "../src/updater";

describe("更新日志数据", () => {
  it("版本号唯一、从新到旧排列，每条都有内容", () => {
    const versions = CHANGELOG.map((e) => e.version);
    expect(new Set(versions).size).toBe(versions.length);
    for (let i = 1; i < CHANGELOG.length; i++) {
      expect(compareVersions(CHANGELOG[i - 1]!.version, CHANGELOG[i]!.version)).toBeGreaterThan(0);
    }
    for (const entry of CHANGELOG) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.highlights.length).toBeGreaterThan(0);
      expect(entry.highlights.every((h) => h.trim().length > 0)).toBe(true);
    }
  });

  it("v0.3.0 是已发布的当前版本，含 14 项更新内容", () => {
    const current = changelogFor(APP_VERSION);
    expect(APP_VERSION).toBe("0.3.0");
    expect(current?.version).toBe("0.3.0");
    expect(current?.status).toBe("released");
    expect(isCurrentVersion(current!)).toBe(true);
    expect(latestReleased()?.version).toBe(APP_VERSION);
    expect(current?.highlights).toHaveLength(14);
    const text = current!.highlights.join(" ");
    for (const keyword of ["传送门", "蒲公英风扇", "蜂蜜罐箱子", "饼干崩塌砖", "冰面", "彩虹桥", "逃亡模式", "爱心钻石", "海边夏日", "每日一关", "精灵图"]) {
      expect(text).toContain(keyword);
    }
    expect(changelogFor("0.2.0")?.status).toBe("released");
  });

  it("版本号比较按数字段比，不是字符串比", () => {
    expect(compareVersions("0.10.0", "0.9.0")).toBeGreaterThan(0);
    expect(compareVersions("1.0.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareVersions("0.2.0", "0.2.0")).toBe(0);
    expect(compareVersions("0.2", "0.2.0")).toBe(0);
  });
});

describe("主菜单检查更新（网页版）", () => {
  it("网页版点击提示当前版本并指去 GitHub，不报错", async () => {
    const result = await checkForUpdate({ tauri: false });
    expect(result.status).toBe("web");
    const text = describeCheckResult(result);
    expect(text).toContain(`v${APP_VERSION}`);
    expect(text).toContain("GitHub");
  });
});
