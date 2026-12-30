import { APP_VERSION } from "./version";

/**
 * 更新日志数据：主菜单「更新日志」弹窗展示，最新版本排最前面。
 * 发版时把对应条目 status 改为 released、补上 date 和 highlights；
 * 下一版先留一条 upcoming 预告占位，后续批次往里补内容。
 * 注意本文件不决定版本号，版本号以 src/version.ts 的 APP_VERSION 为准。
 */

export type ChangelogStatus = "released" | "upcoming";

export interface ChangelogEntry {
  version: string;
  title: string;
  status: ChangelogStatus;
  /** 发布日期 YYYY-MM-DD，未发布或不确定时省略，不编造 */
  date?: string;
  highlights: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.3.0",
    title: "海边夏日大更新",
    status: "released",
    date: "2026-12-30",
    highlights: [
      "桌面版 App 自动更新：启动自动检查，有新版弹窗下载安装",
      "主菜单新增「检查更新」和「更新日志」入口",
      "网页版上线：打开链接即玩最新正式版",
      "角色精灵图：待机/走路/跳跃帧动画，一二布布更像原形象了",
      "新机关 · 传送门：牛奶门 / 蜂蜜门成对出现，两只熊都能钻",
      "新机关 · 蒲公英风扇：气流把熊熊托起来，按钮/拉杆开关，限时自动停",
      "新机关 · 蜂蜜罐箱子：可推动，压住按钮或垫脚上高台，掉池重生",
      "新机关 · 饼干崩塌砖：踩上 0.8 秒就碎、3 秒后重生",
      "新机关 · 冰面滑动：布布在冰面打滑，一二脚掌抓地站稳",
      "新机关 · 彩虹桥光线：碰镜子转角度，把阳光反射到向日葵上开挡板",
      "逃亡模式：苦瓜汁涨潮追赶跑酷，两人逃到顶部双门通关，主菜单直达",
      "爱心钻石特殊关：拿到爱心钻石才解锁出口双门，结算有特殊标识",
      "海边夏日新章节：沙滩/海浪/贝壳主题新增 6 关，共 12 关，新机关逐关登场",
      "每日一关 + 计时速通榜：按日期选关同日固定，本地记录每关前 5 名用时",
    ],
  },
  {
    version: "0.2.0",
    title: "双人合作闯关完整版",
    status: "released",
    highlights: [
      "6 关双人合作闯关：一二 WASD、布布方向键，牛奶池 / 蜂蜜池 / 苦瓜汁池规则",
      "按钮挡板、跷跷板、弹簧、移动平台、拉杆等合作机关",
      "糖葫芦与大鸡腿收集、爱心评级、选关地图、成就墙、熊熊换装",
      "加载页与主菜单、背景音乐与音效、触屏双人按键、本地存档",
      "研发体系：实验功能开关、测试沙盒关、单文件测试环境、版本渠道标识",
    ],
  },
];

/** 比较语义化版本号：a>b 返回正数，a<b 负数，相等 0。 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number(n) || 0);
  const pb = b.split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function changelogFor(version: string): ChangelogEntry | undefined {
  return CHANGELOG.find((e) => e.version === version);
}

/** 最近一个已发布版本（预告条目不算）。 */
export function latestReleased(): ChangelogEntry | undefined {
  return CHANGELOG.find((e) => e.status === "released");
}

export function isCurrentVersion(entry: ChangelogEntry, current: string = APP_VERSION): boolean {
  return compareVersions(entry.version, current) === 0;
}

export const STATUS_TEXT: Record<ChangelogStatus, string> = {
  released: "已发布",
  upcoming: "即将到来",
};
