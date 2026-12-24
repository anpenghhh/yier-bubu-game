import type { CharacterId, ElementKind } from "./types";

export interface CharacterDef {
  id: CharacterId;
  /** 显示名 */
  name: string;
  element: ElementKind;
  /** 碰撞盒尺寸（布布个头稍大） */
  w: number;
  h: number;
  /** 主色 / 描边 / 腮红，Canvas 手绘用，不使用任何网上素材图 */
  bodyColor: string;
  bellyColor: string;
  earColor: string;
  blushColor: string;
  outlineColor: string;
  /** 代表色（门、按钮、挡板）：一二粉、布布橘 */
  accentColor: string;
  /** 操作键位说明 */
  keysLabel: string;
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  yier: {
    id: "yier",
    name: "一二",
    element: "milk",
    w: 34,
    h: 38,
    bodyColor: "#ffffff",
    bellyColor: "#f2f6ff",
    earColor: "#3a2e2a",
    blushColor: "#ffb7c9",
    outlineColor: "#4a3a34",
    accentColor: "#ff8fb8",
    keysLabel: "A / D 移动，W 跳",
  },
  bubu: {
    id: "bubu",
    name: "布布",
    element: "honey",
    w: 38,
    h: 42,
    bodyColor: "#c98a5e",
    bellyColor: "#f3ddc4",
    earColor: "#8a5a38",
    blushColor: "#ffb84d",
    outlineColor: "#5a3d28",
    accentColor: "#ffa03d",
    keysLabel: "← / → 移动，↑ 跳",
  },
};

export const CHARACTER_IDS: CharacterId[] = ["yier", "bubu"];
