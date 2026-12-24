import { CHARACTERS } from "./characters";
import { WORLD_H, WORLD_W } from "./constants";
import { isBarrierOpen, isButtonPressed, isInDoor, type GameState, type Player } from "./game";
import type { Barrier, ButtonSwitch, Pool, Seesaw } from "./level";
import type { CharacterId } from "./types";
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

const POOL_STYLE: Record<Pool["kind"], { main: string; light: string; label: string }> = {
  milk: { main: "#f7ead2", light: "#ffffff", label: "牛奶池" },
  honey: { main: "#e8a33d", light: "#ffd98a", label: "蜂蜜池" },
  bitter: { main: "#4fae4a", light: "#a8e063", label: "苦瓜汁池" },
};

export function drawPool(ctx: CanvasRenderingContext2D, pool: Pool, time: number): void {
  const { rect } = pool;
  const colors = POOL_STYLE[pool.kind];
  ctx.save();
  ctx.fillStyle = colors.main;
  roundRect(ctx, { x: rect.x, y: rect.y, w: rect.w, h: rect.h + 6 }, 5);
  ctx.fill();
  // 液面波浪
  ctx.strokeStyle = colors.light;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = rect.x; x <= rect.x + rect.w; x += 4) {
    const y = rect.y + 2 + Math.sin(time * 4 + x * 0.14) * 1.8;
    if (x === rect.x) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // 液面气泡点缀（确定性位置）
  ctx.fillStyle = colors.light;
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < Math.floor(rect.w / 22); i++) {
    const bx = rect.x + 12 + i * 22 + Math.sin(time * 2 + i * 1.7) * 3;
    const by = rect.y + 6 + Math.cos(time * 3 + i * 2.3) * 2;
    ctx.beginPath();
    ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 3;
  const lx = rect.x + rect.w / 2;
  ctx.strokeText(colors.label, lx, rect.y - 5);
  ctx.fillText(colors.label, lx, rect.y - 5);
  ctx.restore();
}

export function drawCollectible(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  element: "milk" | "honey",
  time: number,
): void {
  const bobY = y + Math.sin(time * 3 + x * 0.05) * 3;
  ctx.save();
  ctx.translate(x, bobY);
  ctx.rotate(Math.sin(time * 2 + x) * 0.12);
  if (element === "milk") {
    // 糖葫芦：一二的收集物，竹签串三颗红山楂
    ctx.strokeStyle = "#c9a06a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.stroke();
    for (const dy of [-10, 0, 10]) {
      ctx.fillStyle = "#d93a2b";
      ctx.strokeStyle = "rgba(0,0,0,0.3)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, dy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.beginPath();
      ctx.arc(-2.5, dy - 2.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 大鸡腿：布布的收集物，肉 + 骨头
    ctx.rotate(-0.6);
    ctx.fillStyle = "#b06a35";
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -4, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,220,180,0.7)";
    ctx.beginPath();
    ctx.ellipse(-3.5, -8, 3.5, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f3ead8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 15);
    ctx.stroke();
    ctx.fillStyle = "#f3ead8";
    for (const dx of [-3.5, 3.5]) {
      ctx.beginPath();
      ctx.arc(dx, 16, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawDoor(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  id: CharacterId,
  occupied: boolean,
  time: number,
): void {
  const def = CHARACTERS[id];
  ctx.save();
  // 石框
  ctx.fillStyle = "#6b7a68";
  roundRect(ctx, { x: rect.x - 6, y: rect.y - 8, w: rect.w + 12, h: rect.h + 8 }, 8);
  ctx.fill();
  ctx.strokeStyle = "#39463a";
  ctx.lineWidth = 2;
  ctx.stroke();
  // 门洞（站对人时发光）
  const glow = occupied ? 0.55 + Math.sin(time * 6) * 0.2 : 0.22;
  ctx.fillStyle = def.accentColor;
  ctx.globalAlpha = glow;
  roundRect(ctx, rect, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 2.5;
  roundRect(ctx, rect, 6);
  ctx.stroke();
  // 门标记：一二黑色领结，布布蜂蜜罐
  const mx = rect.x + rect.w / 2;
  const my = rect.y + 18;
  if (id === "yier") {
    ctx.fillStyle = "#3a2e2a";
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + sgn * 13, my - 7);
      ctx.lineTo(mx + sgn * 13, my + 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#e8a33d";
    ctx.strokeStyle = "#8a5a1d";
    ctx.lineWidth = 1.5;
    roundRect(ctx, { x: mx - 10, y: my - 8, w: 20, h: 17 }, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a5a1d";
    roundRect(ctx, { x: mx - 7, y: my - 13, w: 14, h: 6 }, 3);
    ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath();
    ctx.ellipse(mx, my + 1, 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 门楣名字
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 3;
  ctx.strokeText(def.name, rect.x + rect.w / 2, rect.y - 14);
  ctx.fillText(def.name, rect.x + rect.w / 2, rect.y - 14);
  ctx.restore();
}

export function drawButton(
  ctx: CanvasRenderingContext2D,
  button: ButtonSwitch,
  pressed: boolean,
): void {
  const def = CHARACTERS[button.owner];
  const { rect } = button;
  ctx.save();
  // 底座
  ctx.fillStyle = "#4a5a4c";
  roundRect(ctx, { x: rect.x - 3, y: rect.y + rect.h - 5, w: rect.w + 6, h: 6 }, 3);
  ctx.fill();
  // 按钮面（踩住时压扁发光）
  const h = pressed ? 5 : 10;
  ctx.fillStyle = def.accentColor;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, { x: rect.x, y: rect.y + rect.h - 5 - h, w: rect.w, h }, 5);
  ctx.fill();
  ctx.stroke();
  if (pressed) {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    roundRect(ctx, { x: rect.x + 4, y: rect.y + rect.h - 5 - h + 1, w: rect.w - 8, h: 2.5 }, 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBarrier(
  ctx: CanvasRenderingContext2D,
  barrier: Barrier,
  open: boolean,
  time: number,
): void {
  const { rect } = barrier;
  ctx.save();
  if (open) {
    // 打开时只留淡淡虚线框，示意这里有挡板
    ctx.strokeStyle = "rgba(255,143,184,0.4)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
    return;
  }
  // 粉橘斜纹挡板
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.fillStyle = "#ff8fb8";
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = "#ffa03d";
  const stripe = 16;
  const offset = (time * 24) % (stripe * 2);
  for (let y = rect.y - stripe * 2 + offset; y < rect.y + rect.h + stripe; y += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(rect.x, y);
    ctx.lineTo(rect.x + rect.w, y + stripe * 0.7);
    ctx.lineTo(rect.x + rect.w, y + stripe * 1.4);
    ctx.lineTo(rect.x, y + stripe * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "#5a3d4a";
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

export function drawSeesaw(
  ctx: CanvasRenderingContext2D,
  seesaw: Seesaw,
  tilt: number,
): void {
  const angle = Math.atan(tilt);
  ctx.save();
  // 支点底座（坐在中层平台上）
  ctx.fillStyle = "#6b7a68";
  ctx.strokeStyle = "#39463a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(seesaw.cx - 26, seesaw.cy + 42);
  ctx.lineTo(seesaw.cx + 26, seesaw.cy + 42);
  ctx.lineTo(seesaw.cx, seesaw.cy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 木板
  ctx.translate(seesaw.cx, seesaw.cy);
  ctx.rotate(angle);
  ctx.fillStyle = "#b07a45";
  roundRect(ctx, { x: -seesaw.halfLength, y: -6, w: seesaw.halfLength * 2, h: 12 }, 6);
  ctx.fill();
  ctx.strokeStyle = "#6e4a26";
  ctx.stroke();
  ctx.strokeStyle = "rgba(110,74,38,0.5)";
  ctx.lineWidth = 1.5;
  for (let x = -seesaw.halfLength + 24; x < seesaw.halfLength; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, -5);
    ctx.lineTo(x, 5);
    ctx.stroke();
  }
  // 两端粉/橘垫子，提示站人位置
  ctx.fillStyle = "#ff8fb8";
  roundRect(ctx, { x: -seesaw.halfLength + 4, y: -11, w: 44, h: 7 }, 4);
  ctx.fill();
  ctx.fillStyle = "#ffa03d";
  roundRect(ctx, { x: seesaw.halfLength - 48, y: -11, w: 44, h: 7 }, 4);
  ctx.fill();
  ctx.restore();
  // 支点圆钉
  ctx.save();
  ctx.fillStyle = "#39463a";
  ctx.beginPath();
  ctx.arc(seesaw.cx, seesaw.cy + 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, state: GameState): void {
  drawBackground(ctx, state.time);
  for (const platform of state.level.platforms) drawPlatform(ctx, platform);
  for (const pool of state.level.pools) drawPool(ctx, pool, state.time);
  for (const barrier of state.level.barriers) {
    drawBarrier(ctx, barrier, isBarrierOpen(state, barrier.id), state.time);
  }
  state.level.seesaws.forEach((seesaw, i) => {
    drawSeesaw(ctx, seesaw, state.seesawTilts[i] ?? 0);
  });
  for (const button of state.level.buttons) {
    drawButton(ctx, button, isButtonPressed(state, button));
  }
  drawDoor(ctx, state.level.doors.yier, "yier", isInDoor(state, "yier"), state.time);
  drawDoor(ctx, state.level.doors.bubu, "bubu", isInDoor(state, "bubu"), state.time);
  for (const item of state.collectibles) {
    if (!item.collected) drawCollectible(ctx, item.x, item.y, item.element, state.time);
  }
  drawCharacter(ctx, state.players.yier, state.time);
  drawCharacter(ctx, state.players.bubu, state.time);
}
