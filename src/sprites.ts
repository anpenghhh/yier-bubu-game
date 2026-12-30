import type { CharacterId } from "./types";
// 精灵表以 base64 文本内嵌（src/assets/*-sheet.ts），单文件 HTML 双击可玩，
// 推送通道也能带、fresh clone 直接构建。素材来源：agent-sprite-forge 流程
// 生成（生图 + 抠图切帧），3 行 x 4 列：待机/走路/跳跃，朝右。
import { YIER_SHEET_DATA_URI } from "./assets/yier-sheet";
import { BUBU_SHEET_DATA_URI } from "./assets/bubu-sheet";

export type SpriteAction = "idle" | "walk" | "jump";

export interface SpriteFrame {
  action: SpriteAction;
  /** 0..3 */
  col: number;
}

const ROW: Record<SpriteAction, number> = { idle: 0, walk: 1, jump: 2 };
const CELL = 256;
/** 每帧画布里角色的实际身高与脚底基线（切帧时定版） */
const CHAR_H: Record<CharacterId, number> = { yier: 216, bubu: 232 };
const BASELINE = 242;

const SHEET_URL: Record<CharacterId, string> = { yier: YIER_SHEET_DATA_URI, bubu: BUBU_SHEET_DATA_URI };
const images: Partial<Record<CharacterId, HTMLImageElement>> = {};

function sheetImage(id: CharacterId): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  let img = images[id];
  if (!img) {
    img = new Image();
    img.src = SHEET_URL[id];
    images[id] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** 按玩家状态选帧：空中按竖直速度分上升/最高点/下落，落地瞬间下蹲。 */
export function spriteFrame(
  p: { onGround: boolean; vx: number; vy: number; landTimer: number },
  time: number,
  id: CharacterId = "yier",
): SpriteFrame {
  if (!p.onGround) {
    const col = p.vy < -200 ? 1 : p.vy < 140 ? 2 : 3;
    return { action: "jump", col };
  }
  if (p.landTimer > 0.08) return { action: "jump", col: 0 };
  if (Math.abs(p.vx) > 10) {
    return { action: "walk", col: Math.floor(time * 8) % 4 };
  }
  const phase = id === "bubu" ? 1 : 0;
  return { action: "idle", col: (Math.floor(time * 2.2) + phase) % 4 };
}

/**
 * 在 (cx, feetY) 按指定视觉身高画精灵帧，facing=-1 时水平翻转。
 * 图片未加载完返回 false，调用方回退到代码手绘。
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  cx: number,
  feetY: number,
  visualH: number,
  facing: 1 | -1,
  frame: SpriteFrame,
): boolean {
  const img = sheetImage(id);
  if (!img) return false;
  const scale = visualH / CHAR_H[id];
  const w = CELL * scale;
  const h = CELL * scale;
  ctx.save();
  ctx.translate(cx, feetY);
  ctx.scale(facing, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    img,
    frame.col * CELL,
    ROW[frame.action] * CELL,
    CELL,
    CELL,
    -w / 2,
    -BASELINE * scale,
    w,
    h,
  );
  ctx.restore();
  return true;
}
