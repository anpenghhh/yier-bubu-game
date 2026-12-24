import type { Level } from "./level";
import { CHANNEL, type Channel } from "./version";

/**
 * 实验功能开关（feature flags）。
 *
 * 研发流程：新玩法先在这里登记一个 flag（默认关），在 dev 分支实现，
 * 只在测试环境 HTML 里用 ?exp=xxx 开启时生效；验证通过后再合并 main 并在正式版默认开启
 * （或直接去掉开关）。正式版（stable 渠道且没带 ?dev=1）所有实验功能强制关闭，
 * 就算 URL 里写了 ?exp= 也不会生效，保证正式版稳定。
 */

export type FeatureStatus = "planned" | "testing" | "ready";

export interface FeatureFlag {
  id: string;
  name: string;
  desc: string;
  status: FeatureStatus;
}

export const FEATURES: FeatureFlag[] = [
  { id: "portal", name: "传送门", desc: "牛奶门 / 蜂蜜门成对出现，两只熊都能钻，门色只区分配对", status: "ready" },
  { id: "fan", name: "蒲公英风扇", desc: "气流把熊熊托起来，按钮/拉杆开关，限时自动停", status: "ready" },
  { id: "box", name: "蜂蜜罐箱子", desc: "可推动的蜂蜜罐，压住按钮或垫脚上高台，掉池重生", status: "ready" },
  { id: "crumble", name: "饼干崩塌砖", desc: "踩上 0.8 秒就碎、3 秒后重生的饼干平台，熊和箱子踩都计时", status: "ready" },
  { id: "ice", name: "冰面滑动", desc: "布布毛厚在冰面打滑起步慢刹车远，一二脚掌抓地站稳", status: "ready" },
  { id: "rainbow", name: "彩虹桥光线", desc: "碰镜子转角度，把阳光反射到向日葵上开挡板", status: "ready" },
  { id: "escape", name: "逃亡模式", desc: "苦瓜汁涨潮在后面追，两人一起跑酷逃生（v0.3.0 正式内容，主菜单直达）", status: "ready" },
  { id: "online", name: "双人联机", desc: "房号 / 二维码加入，各控一只熊（WebRTC）", status: "planned" },
];

export const FEATURE_IDS: ReadonlySet<string> = new Set(FEATURES.map((f) => f.id));

export const STATUS_LABEL: Record<FeatureStatus, string> = {
  planned: "待开发",
  testing: "测试中",
  ready: "可发版",
};

/**
 * 是否处于研发/实验模式：dev 渠道构建、vite dev 服务器，或 URL 带 ?dev=1。
 * 正式版默认不是，实验功能全关。
 */
export function isDevMode(
  search: string,
  channel: Channel = CHANNEL,
  viteDev: boolean = import.meta.env.DEV,
): boolean {
  if (channel === "dev" || viteDev) return true;
  return new URLSearchParams(search).get("dev") === "1";
}

/** 解析 ?exp=portal,fan，只保留已登记的 flag id。 */
export function parseExpParam(search: string): Set<string> {
  const raw = new URLSearchParams(search).get("exp");
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter((id) => FEATURE_IDS.has(id)),
  );
}

/**
 * 计算当前实际开启的实验功能：
 * - 非实验模式：永远为空（正式版保护）；
 * - 实验模式：只认 URL ?exp= 参数。
 */
export function resolveEnabledFeatures(opts: {
  search: string;
  devMode: boolean;
}): Set<string> {
  if (!opts.devMode) return new Set();
  return parseExpParam(opts.search);
}

/**
 * 按已开启的实验功能过滤关卡数据。
 * v0.3.0 起新机关已进正式关卡（海边夏日章节逐关引入），正式关机关恒生效、
 * stable 构建完整可玩；开关只门控实验沙盒关（level.experimental），
 * 沙盒关里没开的功能其机关直接剔除，测试环境用 ?exp=portal 等逐个开启。
 */
export function applyFeatureFlags(level: Level, enabled: ReadonlySet<string>): Level {
  if (!level.experimental) return level;
  const fanOn = enabled.has("fan");
  return {
    ...level,
    portals: enabled.has("portal") ? level.portals : undefined,
    fans: fanOn ? level.fans : undefined,
    boxes: enabled.has("box") ? level.boxes : undefined,
    crumbles: enabled.has("crumble") ? level.crumbles : undefined,
    // 冰面只是平台顶面一层：关掉后退化为普通平台，雪地关正式版原样可通关
    iceZones: enabled.has("ice") ? level.iceZones : undefined,
    rainbow: enabled.has("rainbow") ? level.rainbow : undefined,
    // 风扇没开时，连它的按钮/拉杆一起剔除，沙盒关里不留无效机关
    buttons: fanOn ? level.buttons : level.buttons.filter((b) => !b.fanId),
    levers: fanOn ? level.levers : level.levers?.filter((l) => !l.fanId),
  };
}
