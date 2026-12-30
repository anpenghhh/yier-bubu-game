import { APP_VERSION } from "./version";

/**
 * App 自动更新（Tauri updater）。
 *
 * - 只有 Tauri 桌面版才真正检查更新：靠 window 上的 __TAURI__ /
 *   __TAURI_INTERNALS__ 判断（Tauri 2 默认不开 withGlobalTauri，
 *   所以两个都认）。网页版 / 测试环境 HTML 直接跳过，不报错。
 * - 更新清单指向 GitHub Releases 的 latest.json（见
 *   src-tauri/tauri.conf.json 的 plugins.updater.endpoints，
 *   两处要保持一致）；更新包必须用签名私钥签名，App 用
 *   tauri.conf.json 里的公钥验签，验不过不会安装。
 * - 插件包用动态 import 加载，网页版不会把 Tauri 代码拉进首屏逻辑，
 *   也不会因为没有 Tauri 运行时而报错。
 */

export const UPDATE_ENDPOINT =
  "https://github.com/anpenghhh/yier-bubu-game/releases/latest/download/latest.json";
export const RELEASES_URL =
  "https://github.com/anpenghhh/yier-bubu-game/releases/latest";

/** 是否跑在 Tauri 桌面版里（网页版为 false）。 */
export function isTauriEnv(win: unknown = globalThis): boolean {
  if (typeof win !== "object" || win === null) return false;
  const w = win as Record<string, unknown>;
  return "__TAURI__" in w || "__TAURI_INTERNALS__" in w;
}

export interface DownloadProgress {
  downloaded: number;
  total?: number;
}

/** 一个可用更新（对 @tauri-apps/plugin-updater 的 Update 做最小封装，方便测试注入）。 */
export interface AvailableUpdate {
  version: string;
  currentVersion: string;
  /** 发布说明（latest.json 的 notes），可能为空 */
  body?: string;
  date?: string;
  /** 下载、验签、安装，完成后重启 App（macOS 需 relaunch 才跑新版） */
  downloadAndInstall: (onProgress?: (p: DownloadProgress) => void) => Promise<void>;
  /** 不安装时释放 Rust 侧资源 */
  close?: () => Promise<void>;
}

export type UpdateCheckResult =
  | { status: "web"; currentVersion: string }
  | { status: "up-to-date"; currentVersion: string }
  | { status: "available"; currentVersion: string; update: AvailableUpdate }
  | { status: "error"; currentVersion: string; message: string };

export interface CheckDeps {
  /** 注入用：是否 Tauri 环境，默认自动检测 */
  tauri?: boolean;
  /** 注入用：真正的检查函数，默认动态加载 Tauri updater 插件 */
  checkFn?: () => Promise<AvailableUpdate | null>;
  currentVersion?: string;
}

async function defaultCheck(): Promise<AvailableUpdate | null> {
  const [{ check }, { relaunch }] = await Promise.all([
    import("@tauri-apps/plugin-updater"),
    import("@tauri-apps/plugin-process"),
  ]);
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    currentVersion: update.currentVersion,
    body: update.body,
    date: update.date,
    downloadAndInstall: async (onProgress) => {
      let downloaded = 0;
      let total: number | undefined;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength;
          onProgress?.({ downloaded, total });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          onProgress?.({ downloaded, total });
        } else if (event.event === "Finished") {
          onProgress?.({ downloaded: total ?? downloaded, total });
        }
      });
      await relaunch();
    },
    close: () => update.close(),
  };
}

/**
 * 检查更新。网页版直接返回 web 状态；Tauri 版检查失败返回 error 状态，
 * 两种情况都不抛错，调用方按状态给提示即可。
 */
export async function checkForUpdate(deps: CheckDeps = {}): Promise<UpdateCheckResult> {
  const currentVersion = deps.currentVersion ?? APP_VERSION;
  const tauri = deps.tauri ?? isTauriEnv();
  if (!tauri) return { status: "web", currentVersion };
  try {
    const update = await (deps.checkFn ?? defaultCheck)();
    if (!update) return { status: "up-to-date", currentVersion };
    return { status: "available", currentVersion: update.currentVersion || currentVersion, update };
  } catch (err) {
    return {
      status: "error",
      currentVersion,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

/** 手动检查时给玩家看的一句话（available 时弹窗展示，不走这里）。 */
export function describeCheckResult(result: UpdateCheckResult): string {
  switch (result.status) {
    case "web":
      return `当前版本 v${result.currentVersion}（网页版刷新页面即是最新，桌面版更新去 GitHub Releases 看）`;
    case "up-to-date":
      return `已经是最新版啦（v${result.currentVersion}）`;
    case "available":
      return `发现新版本 v${result.update.version}（当前 v${result.currentVersion}）`;
    case "error":
      return `检查更新失败，先确认网络再试试（当前 v${result.currentVersion}）`;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * 有更新时弹窗：展示新版本号和发布说明，「立即更新」下载安装并重启，
 * 「稍后再说」关闭弹窗（下次启动还会再提示）。
 * 发布说明来自服务器，一律用 textContent 塞，避免 HTML 注入。
 */
export function showUpdateDialog(
  update: AvailableUpdate,
  opts: { onError?: (message: string) => void } = {},
): void {
  document.querySelector(".update-backdrop")?.remove();
  const backdrop = el("div", "update-backdrop");
  const card = el("div", "card update-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "发现新版本");

  card.appendChild(el("h2", "", "🎉 发现新版本"));
  card.appendChild(
    el("p", "story", `v${update.currentVersion} → v${update.version}，更新后会自动重启，一二布布继续贴贴闯关。`),
  );
  if (update.body?.trim()) {
    card.appendChild(el("div", "update-notes", update.body.trim()));
  }
  const status = el("p", "tiny update-status", "");
  const row = el("div", "row");
  const installBtn = el("button", "btn primary", "⬇ 立即更新");
  installBtn.type = "button";
  const laterBtn = el("button", "btn", "稍后再说");
  laterBtn.type = "button";
  row.append(installBtn, laterBtn);
  card.append(status, row);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  const close = () => {
    backdrop.remove();
    void update.close?.().catch(() => undefined);
  };
  laterBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  installBtn.addEventListener("click", () => {
    installBtn.disabled = true;
    laterBtn.disabled = true;
    status.textContent = "正在下载更新……";
    void update
      .downloadAndInstall(({ downloaded, total }) => {
        status.textContent = total
          ? `正在下载更新…… ${Math.min(100, Math.round((downloaded / total) * 100))}%`
          : `正在下载更新…… ${Math.round(downloaded / 1024)} KB`;
      })
      .then(() => {
        status.textContent = "更新完成，正在重启……";
      })
      .catch((err: unknown) => {
        installBtn.disabled = false;
        laterBtn.disabled = false;
        status.textContent = "更新失败，检查网络后再试试，或去 GitHub Releases 手动下载。";
        opts.onError?.(err instanceof Error ? err.message : String(err));
      });
  });
}

/**
 * 启动时静默检查：网页版跳过；没更新 / 检查失败都不打扰玩家；
 * 有更新才弹窗。注入参数供测试。
 */
export async function checkUpdateOnStartup(
  deps: CheckDeps & { showDialog?: (update: AvailableUpdate) => void } = {},
): Promise<UpdateCheckResult> {
  const result = await checkForUpdate(deps);
  if (result.status === "available") {
    (deps.showDialog ?? ((u) => showUpdateDialog(u)))(result.update);
  } else if (result.status === "error") {
    console.warn("[updater] 启动检查更新失败：", result.message);
  }
  return result;
}
