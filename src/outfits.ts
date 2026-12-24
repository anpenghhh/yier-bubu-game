import type { CharacterId } from "./types";

/** 换装目录：配饰全部 Canvas 代码手绘，按累计爱心解锁，给通关收集一个目标。 */
export interface Outfit {
  id: string;
  name: string;
  /** 解锁所需累计爱心 */
  hearts: number;
  desc: string;
}

export const OUTFITS: Record<CharacterId, Outfit[]> = {
  yier: [
    { id: "classic", name: "经典黑领结", hearts: 0, desc: "一二的标志，永久黑领结" },
    { id: "bow-pink", name: "粉色蝴蝶结", hearts: 0, desc: "头顶大蝴蝶结，粉粉嫩嫩" },
    { id: "straw", name: "情侣草帽", hearts: 2, desc: "和布布同款大草帽，防晒又可爱" },
    { id: "scarf", name: "爱心蓝围巾", hearts: 4, desc: "亲手织的围巾，暖乎乎" },
    { id: "sakura", name: "樱花发夹", hearts: 6, desc: "耳边一朵小樱花" },
    { id: "chef", name: "小厨师帽", hearts: 9, desc: "今天给布布做大餐" },
    { id: "sunglasses", name: "酷酷墨镜", hearts: 12, desc: "糖果森林最酷的熊猫" },
  ],
  bubu: [
    { id: "classic", name: "经典原样", hearts: 0, desc: "安静温和的布布本布" },
    { id: "bow-orange", name: "橘色小领结", hearts: 0, desc: "和一二凑一对领结" },
    { id: "straw", name: "情侣草帽", hearts: 2, desc: "和一二同款大草帽" },
    { id: "scarf", name: "爱心红围巾", hearts: 4, desc: "一二织的，布布超幸福" },
    { id: "honey-pack", name: "蜂蜜罐背包", hearts: 6, desc: "随身带一罐蜂蜜，饿了就舔一口" },
    { id: "chef", name: "大厨帽", hearts: 9, desc: "鸡腿料理大师" },
    { id: "sunglasses", name: "酷酷墨镜", hearts: 12, desc: "和一二一起耍酷" },
  ],
};

export function isOutfitUnlocked(outfit: Outfit, hearts: number): boolean {
  return hearts >= outfit.hearts;
}

export function outfitById(id: CharacterId, outfitId: string): Outfit {
  return OUTFITS[id].find((o) => o.id === outfitId) ?? OUTFITS[id][0]!;
}
