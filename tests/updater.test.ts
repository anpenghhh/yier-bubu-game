import { describe, expect, it, vi } from "vitest";
import {
  RELEASES_URL,
  UPDATE_ENDPOINT,
  checkForUpdate,
  checkUpdateOnStartup,
  describeCheckResult,
  isTauriEnv,
  type AvailableUpdate,
} from "../src/updater";

function fakeUpdate(over: Partial<AvailableUpdate> = {}): AvailableUpdate {
  return {
    version: "0.3.0",
    currentVersion: "0.2.0",
    body: "新关卡和新机关",
    downloadAndInstall: vi.fn(async () => undefined),
    ...over,
  };
}

describe("自动更新：环境判定", () => {
  it("认 __TAURI__ 和 __TAURI_INTERNALS__，普通网页不是 Tauri", () => {
    expect(isTauriEnv({ __TAURI__: {} })).toBe(true);
    expect(isTauriEnv({ __TAURI_INTERNALS__: {} })).toBe(true);
    expect(isTauriEnv({})).toBe(false);
    expect(isTauriEnv(null)).toBe(false);
    expect(isTauriEnv(undefined)).toBe(false);
  });

  it("更新清单指向 GitHub Releases 的 latest.json", () => {
    expect(UPDATE_ENDPOINT).toBe(
      "https://github.com/anpenghhh/yier-bubu-game/releases/latest/download/latest.json",
    );
    expect(RELEASES_URL).toContain("github.com/anpenghhh/yier-bubu-game/releases");
  });
});

describe("自动更新：检查逻辑", () => {
  it("网页版直接跳过，不调用检查函数、不报错", async () => {
    const checkFn = vi.fn(async () => fakeUpdate());
    const result = await checkForUpdate({ tauri: false, checkFn, currentVersion: "0.2.0" });
    expect(result).toEqual({ status: "web", currentVersion: "0.2.0" });
    expect(checkFn).not.toHaveBeenCalled();
    expect(describeCheckResult(result)).toContain("v0.2.0");
  });

  it("Tauri 版没有更新时是 up-to-date", async () => {
    const result = await checkForUpdate({
      tauri: true,
      checkFn: async () => null,
      currentVersion: "0.2.0",
    });
    expect(result.status).toBe("up-to-date");
    expect(describeCheckResult(result)).toContain("最新版");
  });

  it("Tauri 版有更新时带回新版本信息", async () => {
    const update = fakeUpdate();
    const result = await checkForUpdate({ tauri: true, checkFn: async () => update });
    expect(result.status).toBe("available");
    if (result.status === "available") {
      expect(result.update.version).toBe("0.3.0");
      expect(result.currentVersion).toBe("0.2.0");
    }
    expect(describeCheckResult(result)).toContain("v0.3.0");
  });

  it("检查抛错时转成 error 状态，不往外抛", async () => {
    const result = await checkForUpdate({
      tauri: true,
      checkFn: async () => {
        throw new Error("network down");
      },
      currentVersion: "0.2.0",
    });
    expect(result).toEqual({ status: "error", currentVersion: "0.2.0", message: "network down" });
    expect(describeCheckResult(result)).toContain("失败");
  });
});

describe("自动更新：启动检查", () => {
  it("有更新才弹窗，没更新和网页版都不弹窗", async () => {
    const showDialog = vi.fn();
    await checkUpdateOnStartup({ tauri: false, showDialog });
    await checkUpdateOnStartup({ tauri: true, checkFn: async () => null, showDialog });
    expect(showDialog).not.toHaveBeenCalled();

    const update = fakeUpdate();
    await checkUpdateOnStartup({ tauri: true, checkFn: async () => update, showDialog });
    expect(showDialog).toHaveBeenCalledWith(update);
  });

  it("启动检查失败只记日志，不弹窗不抛错", async () => {
    const showDialog = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await checkUpdateOnStartup({
      tauri: true,
      checkFn: async () => {
        throw new Error("offline");
      },
      showDialog,
    });
    expect(result.status).toBe("error");
    expect(showDialog).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
