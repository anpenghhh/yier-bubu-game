import { CHARACTERS } from "./characters";
import { WORLD_H, WORLD_W } from "./constants";
import type { GameState, Player } from "./game";
import type { Rect } from "./types";

/**
 * 全部画面用 Canvas 代码手绘，不使用任何网上下载的一二布布素材图。
 * 一二 = 白熊猫 + 黑耳 + 黑领结 + 粉腮红；布布 = 棕熊 + 橘腮红，个头稍大。
 */

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
}

export function drawBackground(ctx: CanvasRenderingContext2D, time: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, "#173d2c");
  grad.addColorStop(0.6, "#1e4d36");
  grad.addColorStop(1, "#143325");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 石砖纹理（确定性伪随机，避免每帧闪烁）
  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.lineWidth = 1;
  for (let y = 0; y <= WORLD_H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_W, y);
    ctx.stroke();
    const offset = (y / 40) % 2 === 0 ? 0 : 40;
    for (let x = offset; x <= WORLD_W; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 40);
      ctx.stroke();
    }
  }

  // 顶部藤蔓
  ctx.strokeStyle = "rgba(90, 170, 100, 0.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * 68;
    const len = 26 + ((i * 37) % 34) + Math.sin(time * 0.8 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 6, len / 2, x - 3, len);
    ctx.stroke();
    ctx.fillStyle = "rgba(110, 200, 120, 0.7)";
    ctx.beginPath();
    ctx.ellipse(x - 3, len, 6, 4, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlatform(ctx: CanvasRenderingContext2D, r: Rect): void {
  ctx.fillStyle = "#5d6b5a";
  roundRect(ctx, r, 5);
  ctx.fill();
  ctx.strokeStyle = "#39463a";
  ctx.lineWidth = 2;
  ctx.stroke();
  // 顶部苔藓
  ctx.fillStyle = "#6fae5f";
  roundRect(ctx, { x: r.x, y: r.y, w: r.w, h: Math.min(8, r.h) }, 4);
  ctx.fill();
  // 石纹
  ctx.strokeStyle = "rgba(0,0,0,0.16)";
  ctx.lineWidth = 1;
  for (let x = r.x + 26; x < r.x + r.w - 6; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, r.y + 10);
    ctx.lineTo(x, r.y + r.h - 4);
    ctx.stroke();
  }
}

export function drawCharacter(ctx: CanvasRenderingContext2D, p: Player, time: number): void {
  const def = CHARACTERS[p.id];
  const cx = p.x + def.w / 2;
  const feetY = p.y + def.h;
  const bob = p.onGround && p.vx !== 0 ? Math.abs(Math.sin(time * 14)) * 2.5 : 0;
  const squash = !p.onGround ? 1.04 : 1;
  const bodyH = def.h * squash;
  const bodyY = feetY - bodyH - bob;
  const cy = bodyY + bodyH / 2;

  ctx.save();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = def.outlineColor;

  // 脚
  ctx.fillStyle = def.earColor;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * def.w * 0.24, feetY - 3 - bob * 0.4, def.w * 0.17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 耳朵
  ctx.fillStyle = def.earColor;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * def.w * 0.34, bodyY + 5, def.w * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = def.blushColor;
    ctx.beginPath();
    ctx.arc(cx + s * def.w * 0.34, bodyY + 5, def.w * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.earColor;
  }

  // 身体（圆滚滚一坨）
  ctx.fillStyle = def.bodyColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy, def.w / 2, bodyH / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 肚皮
  ctx.fillStyle = def.bellyColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy + bodyH * 0.2, def.w * 0.3, bodyH * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // 手
  ctx.fillStyle = def.bodyColor;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(
      cx + s * def.w * 0.5,
      cy + bodyH * 0.08 + (p.onGround && p.vx !== 0 ? Math.sin(time * 14) * s * 2 : 0),
      def.w * 0.13,
      def.h * 0.16,
      s * 0.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }

  const look = p.facing * 2.2;
  // 腮红
  ctx.fillStyle = def.blushColor;
  ctx.globalAlpha = 0.85;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * def.w * 0.32 + look * 0.5, cy + 2, def.w * 0.14, def.h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 眼睛
  ctx.fillStyle = "#2b211d";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * def.w * 0.17 + look, cy - bodyH * 0.08, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 嘴
  ctx.strokeStyle = "#2b211d";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (p.id === "yier") {
    // 一二的 ω 小嘴
    ctx.arc(cx - 3 + look, cy + bodyH * 0.05, 3, 0.15 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 3 + look, cy + bodyH * 0.05, 3, 0.05 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    // 布布吐舌头
    ctx.arc(cx + look, cy + bodyH * 0.03, 4, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.ellipse(cx + look, cy + bodyH * 0.14, 3.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 一二的标志性黑领结
  if (p.id === "yier") {
    const by = bodyY + bodyH * 0.78;
    ctx.fillStyle = "#3a2e2a";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx + s * 9, by - 5);
      ctx.lineTo(cx + s * 9, by + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 名字 + 元素色小标，方便区分谁是谁
  ctx.save();
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = def.accentColor;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 3;
  const label = def.name;
  ctx.strokeText(label, cx, bodyY - 10);
  ctx.fillText(label, cx, bodyY - 10);
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, state: GameState): void {
  drawBackground(ctx, state.time);
  for (const platform of state.level.platforms) drawPlatform(ctx, platform);
  drawCharacter(ctx, state.players.yier, state.time);
  drawCharacter(ctx, state.players.bubu, state.time);
}
