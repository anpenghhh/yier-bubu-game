/**
 * 版本与渠道标识。
 * APP_VERSION 必须与 package.json、src-tauri/tauri.conf.json、
 * src-tauri/Cargo.toml 三处保持一致，发版时一起改（见 docs/RELEASE.md）。
 */
export const APP_VERSION = "0.3.0";

export type Channel = "dev" | "stable";

/**
 * 渠道判定：
 * - 构建时注入 VITE_CHANNEL=dev 的是实验版（npm run build:exp），
 *   VITE_CHANNEL=stable 的是正式版；
 * - 没注入时，vite dev 开发服务器算 dev，正式构建算 stable。
 */
export function resolveChannel(envChannel: string | undefined, viteDev: boolean): Channel {
  if (envChannel === "dev" || envChannel === "stable") return envChannel;
  return viteDev ? "dev" : "stable";
}

export const CHANNEL: Channel = resolveChannel(
  import.meta.env.VITE_CHANNEL as string | undefined,
  import.meta.env.DEV,
);

/** 游戏内展示用，如「v0.3.0 · dev 实验版」/「v0.3.0 · stable 正式版」 */
export function versionLabel(channel: Channel = CHANNEL): string {
  return `v${APP_VERSION} · ${channel} ${channel === "dev" ? "实验版" : "正式版"}`;
}
