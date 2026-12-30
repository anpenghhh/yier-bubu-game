import { CHARACTERS } from "./characters";
import { WORLD_H, WORLD_W } from "./constants";
import { fanTimeLeft, isBarrierOpen, isButtonPressed, isFanOn, isInDoor, mirrorAngleDeg, moverRect, type BoxState, type CrumbleState, type GameState, type Player } from "./game";
import type { Barrier, ButtonSwitch, Fan, IceZone, Lever, LevelTheme, Mover, Pool, Portal, RainbowPuzzle, Seesaw, Spring } from "./level";
import type { CharacterId } from "./types";
import type { Rect } from "./types";
import { drawSprite, spriteFrame } from "./sprites";

/**
 * 全部画面用 Canvas 代码手绘，不使用任何网上下载的一二布布素材图。
 * 一二 = 白熊猫 + 黑耳 + 黑领结 + 粉腮红；布布 = 棕熊 + 橘腮红，个头稍大。
 */

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.3, y + size * 0.1, x - size * 0.7, y - size * 0.9, x, y - size * 0.25);
  ctx.bezierCurveTo(x + size * 0.7, y - size * 0.9, x + size * 1.3, y + size * 0.1, x, y + size * 0.9);
  ctx.fill();
  ctx.restore();
}

/** 熊熊村糖果森林：暖粉天空、爱心云、糖果树、远山花草。theme 区分关卡氛围。 */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  time: number,
  theme: LevelTheme = "forest",
  parallaxX = 0,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  const palettes: Record<LevelTheme, [string, string, string]> = {
    forest: ["#ffe3ec", "#fff3d6", "#d8f3dc"],
    sunset: ["#ffd6a5", "#ffb4a2", "#e5989b"],
    sakura: ["#ffe0ef", "#fff0f5", "#ffe3ec"],
    night: ["#2b2d5c", "#4a4e8f", "#7a6ba8"],
    snow: ["#dff3ff", "#f4fbff", "#e8f6ff"],
    factory: ["#ffe8c9", "#ffd9a0", "#f7c98b"],
    beach: ["#aee7ff", "#d8f6ff", "#fff3d6"],
  };
  const [c0, c1, c2] = palettes[theme];
  grad.addColorStop(0, c0);
  grad.addColorStop(0.5, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 太阳（带腮红）
  const sunX = theme === "forest" || theme === "sakura" || theme === "snow" || theme === "beach" ? 852 : 108;
  ctx.save();
  ctx.fillStyle = theme === "night" ? "#fff3b0" : "#ffd93d";
  ctx.beginPath();
  ctx.arc(sunX, 74, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(230,160,40,0.6)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * 42, 74 + Math.sin(a) * 42);
    ctx.lineTo(sunX + Math.cos(a) * 52, 74 + Math.sin(a) * 52);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,150,150,0.7)";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sunX + sgn * 16, 82, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 爱心云（缓慢漂移）
  for (let i = 0; i < 6; i++) {
    const baseX = ((i * 173 + time * (6 + i * 2)) % (WORLD_W + 160)) - 80;
    const y = 52 + ((i * 53) % 110);
    const size = 13 + (i % 3) * 5;
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    for (const [dx, dy, r] of [[0, 0, size], [size * 0.9, 3, size * 0.75], [-size * 0.9, 3, size * 0.7]] as const) {
      ctx.beginPath();
      ctx.arc(baseX + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawHeart(ctx, baseX, y - 2, size * 0.42, "#ffb7c9", 0.9);
  }

  // 远山（两层圆润山丘）
  const hill = (baseY: number, amp: number, color: string, phase: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 24) {
      ctx.lineTo(x, baseY - Math.abs(Math.sin(x * 0.006 + phase)) * amp);
    }
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();
  };
  const hillColors: Record<LevelTheme, [string, string]> = {
    forest: ["rgba(149,213,178,0.55)", "rgba(116,198,157,0.5)"],
    sunset: ["rgba(229,152,155,0.5)", "rgba(181,131,141,0.45)"],
    sakura: ["rgba(255,183,201,0.55)", "rgba(255,143,171,0.45)"],
    night: ["rgba(58,60,110,0.7)", "rgba(42,44,88,0.75)"],
    snow: ["rgba(255,255,255,0.85)", "rgba(210,235,255,0.9)"],
    factory: ["rgba(217,164,101,0.5)", "rgba(190,130,70,0.45)"],
    beach: ["rgba(94,200,216,0.5)", "rgba(244,213,141,0.65)"],
  };
  hill(560, 130, hillColors[theme][0], 0.6 + parallaxX * 0.0006);
  hill(620, 90, hillColors[theme][1], 2.4 + parallaxX * 0.0012);
  drawThemeDecor(ctx, time, theme);

  // 糖果树（棒棒糖树冠，确定性位置，避开主要平台区视觉中心）
  const trees: Array<[number, number, string]> = [
    [52, 596, "#ff8fab"], [905, 596, "#ffb84d"], [470, 596, "#95d5b2"],
    [120, 410, "#ffc8dd"], [845, 410, "#a2d2ff"],
  ];
  for (const [tx, groundY, color] of trees) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#8a5a38";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(tx, groundY);
    ctx.lineTo(tx, groundY - 52);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tx, groundY - 72, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(tx, groundY - 72, 18, time * 0.15, time * 0.15 + 4.2);
    ctx.stroke();
    ctx.restore();
  }

  // 顶部藤蔓 + 小花
  ctx.strokeStyle = "rgba(82,160,95,0.65)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * 68;
    const len = 24 + ((i * 37) % 32) + Math.sin(time * 0.8 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 6, len / 2, x - 3, len);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? "#ff8fab" : "#ffd93d";
    for (let petal = 0; petal < 5; petal++) {
      const a = (petal / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x - 3 + Math.cos(a) * 4.5, len + Math.sin(a) * 4.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 飘浮小爱心
  for (let i = 0; i < 10; i++) {
    const x = (i * 97 + 40 + Math.sin(time * 0.7 + i * 1.9) * 14) % WORLD_W;
    const y = 120 + ((i * 61) % 420) + Math.cos(time * 0.9 + i) * 8;
    drawHeart(ctx, x, y, 5 + (i % 3) * 2, "#ff8fab", 0.35);
  }
}


/** 主题装饰与天气：樱花瓣/星星/雪花/工厂齿轮，确定性动画不依赖随机数。 */
function drawThemeDecor(ctx: CanvasRenderingContext2D, time: number, theme: LevelTheme): void {
  ctx.save();
  if (theme === "night") {
    for (let i = 0; i < 70; i++) {
      const x = (i * 137 + 23) % WORLD_W;
      const y = (i * 89 + 17) % 380;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.6 + i * 1.7));
      ctx.globalAlpha = tw;
      ctx.fillStyle = "#fff8d6";
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme === "sakura" || theme === "snow") {
    for (let i = 0; i < 46; i++) {
      const speed = theme === "snow" ? 26 : 34;
      const x = ((i * 173 + time * (12 + (i % 5) * 4)) % (WORLD_W + 40)) - 20;
      const y = ((i * 97 + time * speed) % (WORLD_H + 30)) - 15;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * (0.6 + (i % 4) * 0.25) + i);
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = theme === "snow" ? "#ffffff" : "#ffb7c9";
      ctx.beginPath();
      ctx.ellipse(0, 0, theme === "snow" ? 3.4 : 6, theme === "snow" ? 3.4 : 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (theme === "beach") {
    // 海面（中下部）+ 波浪线
    const sea = ctx.createLinearGradient(0, 452, 0, WORLD_H);
    sea.addColorStop(0, "rgba(64,190,216,0.55)");
    sea.addColorStop(1, "rgba(24,140,190,0.75)");
    ctx.fillStyle = sea;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 16) {
      ctx.lineTo(x, 452 + Math.sin(x * 0.03 + time * 1.6) * 5);
    }
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 16) {
        const wy = 470 + row * 34 + Math.sin(x * 0.04 + time * 2.2 + row * 1.7) * 4;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // 沙滩（底部）+ 贝壳 + 海星
    ctx.fillStyle = "rgba(250,226,170,0.95)";
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 16) {
      ctx.lineTo(x, 572 + Math.sin(x * 0.02 + 1) * 4);
    }
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 14; i++) {
      const sx = 36 + i * 68 + ((i * 37) % 23);
      const sy = 592 + ((i * 29) % 34);
      if (i % 3 === 2) {
        // 海星
        ctx.fillStyle = "#ffa03d";
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const r = k % 2 === 0 ? 11 : 5;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      } else {
        // 贝壳：扇形 + 放射纹
        ctx.fillStyle = i % 2 ? "#ffb7c9" : "#fff3d6";
        ctx.strokeStyle = "rgba(190,120,90,0.7)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 10, Math.PI, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + k * 4.4, sy - 9 + Math.abs(k));
          ctx.stroke();
        }
      }
    }
    // 椰子树 + 遮阳伞（背景层，半透明不抢平台）
    for (const [tx, flip] of [[66, 1], [894, -1]] as const) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "#8a5a38";
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tx, 596);
      ctx.quadraticCurveTo(tx + flip * 10, 520, tx + flip * 30, 452);
      ctx.stroke();
      ctx.strokeStyle = "#3f9e63";
      ctx.lineWidth = 6;
      for (let k = 0; k < 6; k++) {
        const a = Math.PI * (0.08 + k * 0.17);
        ctx.beginPath();
        ctx.moveTo(tx + flip * 30, 452);
        ctx.quadraticCurveTo(
          tx + flip * 30 + Math.cos(a) * flip * 44, 452 - Math.sin(a) * 34,
          tx + flip * 30 + Math.cos(a) * flip * 72, 452 - Math.sin(a) * 20 + 16,
        );
        ctx.stroke();
      }
      ctx.fillStyle = "#8a5a38";
      for (const dx of [-8, 8]) {
        ctx.beginPath(); ctx.arc(tx + flip * 30 + dx, 462, 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = "#b07a45";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(480, 596); ctx.lineTo(492, 528); ctx.stroke();
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? "#ff8fab" : "#ffffff";
      ctx.beginPath();
      ctx.moveTo(492, 520);
      ctx.arc(492, 528, 52, Math.PI + (k * Math.PI) / 6, Math.PI + ((k + 1) * Math.PI) / 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if (theme === "factory") {
    // 背景齿轮与蜂蜜罐剪影
    for (const [gx, gy, r, dir] of [[120, 150, 54, 1], [850, 190, 68, -1], [480, 110, 40, 1]] as const) {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(time * 0.18 * dir);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = "#b07a45";
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.roundRect(-9, -r - 12, 18, 24, 5);
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe3ba";
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawPlatform(ctx: CanvasRenderingContext2D, r: Rect, theme: LevelTheme = "forest"): void {
  ctx.save();
  // 木质主体（圆角）
  const wood = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  wood.addColorStop(0, "#c98a5e");
  wood.addColorStop(1, "#9c6642");
  ctx.fillStyle = wood;
  roundRect(ctx, r, 8);
  ctx.fill();
  ctx.strokeStyle = "#6e4a26";
  ctx.lineWidth = 2;
  ctx.stroke();
  // 木纹竖线
  ctx.strokeStyle = "rgba(110,74,38,0.45)";
  ctx.lineWidth = 1.5;
  for (let x = r.x + 26; x < r.x + r.w - 6; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, r.y + 11);
    ctx.lineTo(x, r.y + r.h - 5);
    ctx.stroke();
  }
  // 草皮顶（波浪边），颜色随主题：雪顶白、夜晚深绿、工厂焦糖
  const topColors: Record<LevelTheme, string> = {
    forest: "#74c69d", sunset: "#95d5b2", sakura: "#ffb7c9",
    night: "#3d6b5c", snow: "#ffffff", factory: "#e8a33d", beach: "#f4d58d",
  };
  ctx.fillStyle = topColors[theme];
  ctx.beginPath();
  ctx.moveTo(r.x, r.y + 9);
  for (let x = r.x; x <= r.x + r.w; x += 16) {
    ctx.quadraticCurveTo(x + 8, r.y + 13, x + 16, r.y + 9);
  }
  ctx.lineTo(r.x + r.w, r.y);
  ctx.lineTo(r.x, r.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#40916c";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(r.x, r.y + 1);
  ctx.lineTo(r.x + r.w, r.y + 1);
  ctx.stroke();
  // 草皮小花（确定性位置，长平台才有）
  if (r.w >= 120) {
    for (let i = 0; i < Math.floor(r.w / 90); i++) {
      const fx = r.x + 34 + i * 90 + ((r.y * 7 + i * 31) % 23);
      ctx.strokeStyle = "#40916c";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, r.y + 2);
      ctx.lineTo(fx, r.y - 7);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? "#ff8fab" : "#ffd93d";
      for (let petal = 0; petal < 5; petal++) {
        const a = (petal / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 3.6, r.y - 9 + Math.sin(a) * 3.6, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/**
 * 按原 IP 形象手绘一二/布布（对照参考图，不使用任何素材图）：
 * 大头占全身约 2/3、小身体藏在头下、粗深棕描边、大块圆形腮红贴脸颊边缘。
 * 一二：白头、黑色实心圆耳、无黑眼圈、ω 小嘴、黑蝴蝶领结、黑小脚；
 * 布布：奶茶棕全身、圆耳带深棕内耳、小嘴吐粉舌头、橘黄腮红，个头稍大。
 * 设计坐标：脚底为原点、向上为负，整体高 100、头宽 86；绘制时等比放大到
 * 碰撞盒约 2 倍高，头可以超出碰撞盒，但脚底始终对齐碰撞盒底边。
 */
function drawBear(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  time: number,
  walking: boolean,
  facing: number,
  outfit = "classic",
  mood: "normal" | "happy" | "dizzy" = "normal",
): void {
  const def = CHARACTERS[id];
  const outline = "#4a2c20";
  const look = facing * 2.4;
  const armSwing = walking ? Math.sin(time * 14) * 5 : Math.sin(time * 2.4) * 1.5;
  const legSwing = walking ? Math.sin(time * 14) * 6 : 0;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.4;

  // 脚：一二黑小脚，布布棕色小脚，露在身体下缘两侧
  for (const s of [-1, 1]) {
    ctx.fillStyle = id === "yier" ? "#3a2a24" : def.bodyColor;
    ctx.beginPath();
    ctx.ellipse(s * 16 + legSwing * s, -4, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 小身体：比头窄一圈，藏在头下面（无肚皮色块，和原图一致）
  ctx.fillStyle = def.bodyColor;
  ctx.beginPath();
  ctx.roundRect(-29, -42, 58, 40, 19);
  ctx.fill();
  ctx.stroke();

  // 小短手：贴在身体两侧，走路时前后摆
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 31, -31);
    ctx.rotate(s * 0.35 + (armSwing * s * Math.PI) / 180);
    ctx.fillStyle = def.bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 6, 8, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 耳朵：一二黑色实心圆耳；布布奶茶色圆耳 + 深棕内耳
  for (const s of [-1, 1]) {
    ctx.fillStyle = id === "yier" ? "#3a2a24" : def.bodyColor;
    ctx.beginPath();
    ctx.arc(s * 33, -94, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (id === "bubu") {
      ctx.fillStyle = "#8a5a38";
      ctx.beginPath();
      ctx.arc(s * 33, -94, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 大头：圆润偏方的白色/奶茶色大头，占全身约 2/3
  ctx.fillStyle = def.bodyColor;
  ctx.beginPath();
  ctx.roundRect(-43, -104, 86, 72, 35);
  ctx.fill();
  ctx.stroke();

  // 大块圆形腮红：贴在脸颊下缘，一二粉、布布橘黄
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-43, -104, 86, 72, 35);
  ctx.clip();
  ctx.fillStyle = def.blushColor;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 36 + look * 0.4, -50, 11.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 眼睛：小黑圆点，间距宽，无黑眼圈；开心时弯成月牙，晕乎时变成 ><
  ctx.fillStyle = "#33231c";
  ctx.strokeStyle = "#33231c";
  ctx.lineWidth = 3.2;
  for (const s of [-1, 1]) {
    if (mood === "happy") {
      ctx.beginPath();
      ctx.arc(s * 18 + look, -60, 5.5, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    } else if (mood === "dizzy") {
      ctx.beginPath();
      ctx.moveTo(s * 18 + look - 4, -67);
      ctx.lineTo(s * 18 + look + 4, -59);
      ctx.moveTo(s * 18 + look + 4, -67);
      ctx.lineTo(s * 18 + look - 4, -59);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(s * 18 + look, -63, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 嘴：一二 ω 小嘴；布布小嘴吐粉色小舌头
  ctx.strokeStyle = "#33231c";
  ctx.lineWidth = 3;
  if (id === "yier") {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(look + s * 4.4, -55, 4.4, 0.1 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(look, -58, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#ff8fa3";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(look, -49, 4.6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 领结：一二标志性黑领结（粉色款换色），布布橘领结款；围巾款被围巾盖住
  const showBow = outfit !== "scarf" && (id === "yier" || outfit === "bow-orange");
  if (showBow) {
    ctx.fillStyle = outfit === "bow-pink" ? "#ff7096" : outfit === "bow-orange" ? "#ffa03d" : "#3a2a24";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -31);
      ctx.quadraticCurveTo(s * 15, -42, s * 16, -31);
      ctx.quadraticCurveTo(s * 15, -20, 0, -31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, -31, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawAccessory(ctx, id, outfit, look, time);
}

/** 换装配饰（设计坐标同 drawBear：脚底原点、头顶约 -108）。 */
function drawAccessory(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  outfit: string,
  look: number,
  time: number,
): void {
  const outline = "#4a2c20";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (outfit === "bow-pink") {
    // 头顶大粉蝴蝶结
    ctx.fillStyle = "#ff8fab";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(24, -102);
      ctx.quadraticCurveTo(24 + s * 20, -118, 24 + s * 21, -102);
      ctx.quadraticCurveTo(24 + s * 20, -86, 24, -102);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(24, -102, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (outfit === "straw") {
    // 情侣大草帽：宽帽檐 + 圆帽顶 + 缎带
    ctx.fillStyle = "#f6d67c";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.ellipse(0, -96, 58, 13, -0.04, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -96, 30, Math.PI, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = id === "yier" ? "#ff7096" : "#e07b2a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, -96, 29, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
  } else if (outfit === "scarf") {
    // 爱心围巾：一二蓝、布布红，垂下一截带爱心
    const main = id === "yier" ? "#7ec8e3" : "#ff8fa3";
    const dark = id === "yier" ? "#4a9ec4" : "#e75480";
    ctx.fillStyle = main;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.roundRect(-34, -40, 68, 17, 9);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    for (const x of [-22, -8, 6, 20]) {
      ctx.beginPath(); ctx.moveTo(x, -39); ctx.lineTo(x, -25); ctx.stroke();
    }
    const sway = Math.sin(time * 3) * 2;
    ctx.fillStyle = main;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(12 + sway, -26, 17, 30, 6);
    ctx.fill(); ctx.stroke();
    drawHeart(ctx, 20.5 + sway, -12, 5, "#ffffff", 0.95);
  } else if (outfit === "sakura") {
    // 耳边樱花发夹
    ctx.save();
    ctx.translate(38, -88);
    ctx.rotate(0.4);
    ctx.fillStyle = "#ffb7c9";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 7, Math.sin(a) * 7, 6, 4.4, a, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#ffd93d";
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (outfit === "chef") {
    // 厨师帽：蓬松白帽 + 帽檐
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.6;
    for (const [x, y, r] of [[-20, -106, 16], [0, -114, 19], [20, -106, 16]] as const) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(-30, -102, 60, 15, 6);
    ctx.fill(); ctx.stroke();
    drawHeart(ctx, 0, -94, 4.5, "#ff8fab");
  } else if (outfit === "honey-pack") {
    // 蜂蜜罐背包：背在身侧，露出一半
    ctx.fillStyle = "#e8a33d";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(26, -44, 24, 30, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8a5a1d";
    ctx.beginPath();
    ctx.roundRect(30, -52, 16, 9, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath();
    ctx.ellipse(38, -29, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfit === "sunglasses") {
    // 酷酷墨镜
    ctx.fillStyle = "#2b211c";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(s * 18 + look - 11, -72, 22, 16, 7);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(s * 18 + look - 6, -58);
      ctx.lineTo(s * 18 + look + 2, -69);
      ctx.stroke();
      ctx.strokeStyle = outline;
    }
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-7 + look, -66); ctx.lineTo(7 + look, -66); ctx.stroke();
  }
}

/** 在任意位置按指定身高画一只熊熊（开始界面/特写预览用）。 */
export function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  cx: number,
  feetY: number,
  height: number,
  time = 0,
  outfit = "classic",
): void {
  // 经典装用精灵图待机帧；换装预览仍用代码手绘（配饰画在手绘熊身上）
  if (outfit === "classic") {
    const frame = spriteFrame({ onGround: true, vx: 0, vy: 0, landTimer: 0 }, time, id);
    if (drawSprite(ctx, id, cx, feetY, height, 1, frame)) return;
  }
  ctx.save();
  ctx.translate(cx, feetY);
  const s = height / 112; // 设计高 112（含耳朵）
  ctx.scale(s, s);
  drawBear(ctx, id, time, false, 1, outfit);
  ctx.restore();
}

export function drawCharacter(ctx: CanvasRenderingContext2D, p: Player, time: number, outfit = "classic"): void {
  const def = CHARACTERS[p.id];
  const cx = p.x + def.w / 2;
  const feetY = p.y + def.h;
  const walking = p.onGround && Math.abs(p.vx) > 10;
  const bob = walking ? Math.abs(Math.sin(time * 14)) * 2.5 : 0;
  // 挤压拉伸：上升拉长、下落微压、落地压扁、待机呼吸
  let squash = 1;
  if (!p.onGround) squash = p.vy < -80 ? 1.06 : p.vy > 260 ? 0.97 : 1.02;
  else if (p.landTimer > 0) squash = 0.9;
  else if (walking) squash = 1 + Math.sin(time * 14) * 0.02;
  else squash = 1 + Math.sin(time * 2.4 + (p.id === "bubu" ? 1.3 : 0)) * 0.018;
  // 视觉身高约为碰撞盒 2 倍，脚底对齐碰撞盒底边，不浮空不陷地
  const visualH = def.h * 2.05;
  const topY = feetY - visualH;

  // 脚下影子
  ctx.save();
  ctx.fillStyle = "rgba(90,50,30,0.22)";
  ctx.beginPath();
  ctx.ellipse(cx, feetY + 3, def.w * 0.72, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 布布在冰面上滑行时的速度线（一二站稳，没有）
  if (p.id === "bubu" && p.onIce && Math.abs(p.vx) > 70) {
    ctx.save();
    ctx.strokeStyle = "rgba(111,182,232,0.8)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    const dir = Math.sign(p.vx);
    for (let i = 0; i < 3; i++) {
      const ly = feetY - 8 - i * 11;
      const lx = cx - dir * (def.w / 2 + 6 + i * 5);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - dir * (16 + Math.abs(p.vx) * 0.07), ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 精灵图优先（待机/走路/跳跃帧动画）；图片未加载完或穿了换装配饰时回退代码手绘
  const drewSprite =
    outfit === "classic" &&
    drawSprite(ctx, p.id, cx, feetY, visualH, p.facing, spriteFrame(p, time, p.id));
  if (!drewSprite) {
    ctx.save();
    ctx.translate(cx, feetY - bob);
    ctx.scale((visualH / 112) / Math.sqrt(squash), (visualH / 112) * squash);
    drawBear(ctx, p.id, time, walking, p.facing, outfit, p.dizzyTimer > 0 ? "dizzy" : p.happyTimer > 0 ? "happy" : "normal");
    ctx.restore();
  }

  // 名字牌（白底深字，浅色背景上也看得清）
  ctx.save();
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  roundRect(ctx, { x: cx - 17, y: topY - 26, w: 34, h: 17 }, 8);
  ctx.fill();
  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.fillText(def.name, cx, topY - 13);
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
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  const labelW = colors.label.length * 12 + 12;
  roundRect(ctx, { x: rect.x + rect.w / 2 - labelW / 2, y: rect.y - 19, w: labelW, h: 16 }, 8);
  ctx.fill();
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#6e4a26";
  ctx.textAlign = "center";
  const lx = rect.x + rect.w / 2;
  ctx.fillText(colors.label, lx, rect.y - 7);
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
    ctx.strokeStyle = "#fff8ec";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, 17);
    ctx.stroke();
    ctx.fillStyle = "#fff8ec";
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = 1;
    for (const dx of [-4, 4]) {
      ctx.beginPath();
      ctx.arc(dx, 18, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  roundRect(ctx, { x: rect.x + rect.w / 2 - 18, y: rect.y - 30, w: 36, h: 18 }, 9);
  ctx.fill();
  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.fillText(def.name, rect.x + rect.w / 2, rect.y - 17);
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
  openAmount: number,
  time: number,
): void {
  const full = barrier.rect;
  const rect: Rect = {
    x: full.x,
    y: full.y + full.h * openAmount,
    w: full.w,
    h: full.h * (1 - openAmount),
  };
  ctx.save();
  if (openAmount >= 0.98) {
    // 打开时只留淡淡虚线框，示意这里有挡板
    ctx.strokeStyle = "rgba(255,143,184,0.4)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(full.x, full.y, full.w, full.h);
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


/** 棉花糖蹦床：粉白云朵垫 + 爱心，踩上去弹高高。 */
export function drawSpring(ctx: CanvasRenderingContext2D, spring: Spring, time: number): void {
  const { rect } = spring;
  const squash = 1 + Math.sin(time * 5 + rect.x) * 0.06;
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h);
  ctx.scale(1, squash);
  ctx.fillStyle = "#ffb7c9";
  ctx.strokeStyle = "#e75480";
  ctx.lineWidth = 2.5;
  for (const [dx, r] of [[-rect.w / 3, 13], [0, 16], [rect.w / 3, 13]] as const) {
    ctx.beginPath();
    ctx.arc(dx, -8, r, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(0, -12, rect.w / 2.6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  drawHeart(ctx, 0, -14, 6, "#ff7096");
  ctx.restore();
}

/** 云朵移动平台：白云垫 + 方向小箭头。 */
export function drawMover(ctx: CanvasRenderingContext2D, mover: Mover, time: number): void {
  const rect = moverRect(mover, time);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.strokeStyle = "#a2d2ff";
  ctx.lineWidth = 2.5;
  for (let x = rect.x + 16; x < rect.x + rect.w; x += 26) {
    ctx.beginPath();
    ctx.arc(x, rect.y + 8, 15, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  roundRect(ctx, { x: rect.x, y: rect.y, w: rect.w, h: 12 }, 6);
  ctx.fill();
  ctx.strokeStyle = "#74b9e8";
  ctx.stroke();
  ctx.fillStyle = "#74b9e8";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(mover.axis === "x" ? "⇄ 云朵电梯" : "⇅ 云朵电梯", rect.x + rect.w / 2, rect.y + 10);
  ctx.restore();
}

/** 拉杆：木座 + 杆 + 爱心把手，扳开后把手倒向另一边并发光。 */
export function drawLever(ctx: CanvasRenderingContext2D, lever: Lever, on: boolean, time: number): void {
  const def = CHARACTERS[lever.owner];
  ctx.save();
  ctx.fillStyle = "#8a5a38";
  ctx.strokeStyle = "#5a3d28";
  ctx.lineWidth = 2;
  roundRect(ctx, { x: lever.x - 18, y: lever.feetY - 12, w: 36, h: 12 }, 5);
  ctx.fill(); ctx.stroke();
  const angle = (on ? 0.75 : -0.75) + Math.sin(time * 2.4) * 0.03;
  const tipX = lever.x + Math.sin(angle) * 40;
  const tipY = lever.feetY - 12 - Math.cos(angle) * 40;
  ctx.strokeStyle = "#5a3d28";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(lever.x, lever.feetY - 10);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  if (on) {
    ctx.fillStyle = "rgba(255,217,61,0.4)";
    ctx.beginPath(); ctx.arc(tipX, tipY, 17 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.fill();
  }
  drawHeart(ctx, tipX, tipY, 11, def.accentColor);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  roundRect(ctx, { x: lever.x - 21, y: lever.feetY - 78, w: 42, h: 17 }, 8);
  ctx.fill();
  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(on ? "已开" : "拉杆", lever.x, lever.feetY - 65);
  ctx.restore();
}

/**
 * 传送门：牛奶门粉白、蜂蜜门橘黄的旋涡椭圆门框 + 顶上名字牌。
 * 门色只区分配对（同色一对），两只熊都能钻；旋涡旋转示意可进入。
 */
export function drawPortal(ctx: CanvasRenderingContext2D, portal: Portal, time: number): void {
  const { rect } = portal;
  const milk = portal.kind === "milk";
  const main = milk ? "#ff8fb8" : "#ffa03d";
  const light = milk ? "#ffe3ec" : "#ffe9c9";
  const deep = milk ? "#e75480" : "#e07b2a";
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.save();
  // 底座光晕
  ctx.fillStyle = main;
  ctx.globalAlpha = 0.35 + Math.sin(time * 4 + rect.x) * 0.1;
  ctx.beginPath();
  ctx.ellipse(cx, rect.y + rect.h + 2, rect.w * 0.62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // 门洞底色
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rect.w / 2, rect.h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // 旋涡弧线（旋转）
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const r = rect.w / 2 - 4 - i * 6;
    const start = time * 2.6 + i * 2.1 + rect.x;
    ctx.strokeStyle = i % 2 ? main : deep;
    ctx.lineWidth = 4 - i * 0.7;
    ctx.globalAlpha = 0.85 - i * 0.18;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * (rect.h / rect.w) * 0.92, 0, start, start + Math.PI * 1.25);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 门框
  ctx.strokeStyle = deep;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rect.w / 2, rect.h / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  // 门心小爱心
  drawHeart(ctx, cx, cy, 7, deep, 0.9);
  // 名字牌
  const label = milk ? "牛奶门" : "蜂蜜门";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  roundRect(ctx, { x: cx - 24, y: rect.y - 24, w: 48, h: 17 }, 8);
  ctx.fill();
  ctx.strokeStyle = main;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, rect.y - 11.5);
  ctx.restore();
}

/**
 * 蒲公英风扇：花头在底座、气流区在上方。运行时画上升气流线与蒲公英种子，
 * 名字牌显示剩余秒数；停时气流区只留淡淡虚线框，花头收拢变灰。
 */
export function drawFan(ctx: CanvasRenderingContext2D, fan: Fan, timeLeft: number, time: number): void {
  const on = timeLeft > 0;
  const { zone } = fan;
  const cx = fan.x;
  ctx.save();
  if (on) {
    // 气流区底色
    const grad = ctx.createLinearGradient(0, zone.y, 0, zone.y + zone.h);
    grad.addColorStop(0, "rgba(162,210,255,0.05)");
    grad.addColorStop(1, "rgba(162,210,255,0.30)");
    ctx.fillStyle = grad;
    roundRect(ctx, zone, 14);
    ctx.fill();
    // 上升气流线（波浪竖线，向上流动）
    ctx.strokeStyle = "rgba(116,185,232,0.75)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const lx = zone.x + 8 + (i * (zone.w - 16)) / 4;
      const seg = 34;
      const travel = zone.h + seg;
      const headY = zone.y + zone.h - ((time * 260 + i * 67) % travel);
      ctx.beginPath();
      for (let y = 0; y <= seg; y += 6) {
        const yy = headY + y;
        if (yy < zone.y || yy > zone.y + zone.h) continue;
        const xx = lx + Math.sin(yy * 0.09 + time * 6 + i) * 3;
        if (y === 0 || yy - 6 < zone.y) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    // 蒲公英种子（确定性位置，随气流上升循环）
    for (let i = 0; i < 16; i++) {
      const sx = zone.x + 6 + ((i * 37) % Math.max(10, zone.w - 12)) + Math.sin(time * 2 + i * 1.7) * 4;
      const sy = zone.y + zone.h - ((time * (90 + (i % 4) * 26) + i * 53) % zone.h);
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + i;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5 - 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#c9a06a";
      ctx.beginPath();
      ctx.arc(sx, sy + 3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = "rgba(116,185,232,0.35)";
    ctx.setLineDash([6, 7]);
    ctx.lineWidth = 2;
    roundRect(ctx, zone, 14);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // 茎与叶子
  ctx.strokeStyle = "#40916c";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, fan.feetY);
  ctx.quadraticCurveTo(cx - 4, fan.feetY - 18, cx, fan.feetY - 34);
  ctx.stroke();
  ctx.fillStyle = "#74c69d";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sgn * 14, fan.feetY - 6, 14, 6, sgn * -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // 蒲公英花头：运行时蓬松旋转绒毛，停时收拢
  const headY = fan.feetY - 42;
  const fluffR = on ? 21 + Math.sin(time * 7) * 2 : 14;
  ctx.strokeStyle = on ? "rgba(255,255,255,0.98)" : "rgba(200,200,200,0.9)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (on ? time * 1.8 : 0);
    ctx.beginPath();
    ctx.moveTo(cx, headY);
    ctx.lineTo(cx + Math.cos(a) * fluffR, headY + Math.sin(a) * fluffR);
    ctx.stroke();
    ctx.fillStyle = on ? "#ffffff" : "#d8d8d8";
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * fluffR, headY + Math.sin(a) * fluffR, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = CHARACTERS[fan.owner].accentColor;
  ctx.strokeStyle = "#5a3d28";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, headY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawHeart(ctx, cx, headY, 4.5, "#ffffff");
  // 名字牌（运行时带剩余秒数）
  const label = on ? `蒲公英风扇 ${Math.ceil(timeLeft)}s` : "蒲公英风扇";
  const labelW = label.length * 12 + 16;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  roundRect(ctx, { x: cx - labelW / 2, y: zone.y - 26, w: labelW, h: 18 }, 9);
  ctx.fill();
  ctx.strokeStyle = on ? "#74b9e8" : "#b8c4cc";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, zone.y - 13);
  ctx.restore();
}

/**
 * 蜂蜜罐箱子：琥珀色大罐子 + 木盖 + 蜂蜜滴 + 笑脸，
 * 一看就是能推、能站、能压按钮的重罐子。沉池消失期间不画。
 */
export function drawHoneyBox(ctx: CanvasRenderingContext2D, box: BoxState, time: number): void {
  if (box.hidden) return;
  const { x, y, w, h } = box;
  const cx = x + w / 2;
  ctx.save();
  // 脚下影子
  ctx.fillStyle = "rgba(90,50,30,0.22)";
  ctx.beginPath();
  ctx.ellipse(cx, y + h + 3, w * 0.55, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // 罐身
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#f2b04d");
  grad.addColorStop(0.55, "#e8a33d");
  grad.addColorStop(1, "#c97e24");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "#8a5a1d";
  ctx.lineWidth = 2.5;
  roundRect(ctx, { x, y: y + 6, w, h: h - 6 }, 9);
  ctx.fill();
  ctx.stroke();
  // 蜂蜜液面波浪
  ctx.strokeStyle = "rgba(255,217,138,0.9)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let lx = x + 4; lx <= x + w - 4; lx += 4) {
    const ly = y + 15 + Math.sin(time * 3 + lx * 0.3) * 1.6;
    if (lx === x + 4) ctx.moveTo(lx, ly);
    else ctx.lineTo(lx, ly);
  }
  ctx.stroke();
  // 木盖
  ctx.fillStyle = "#8a5a38";
  ctx.strokeStyle = "#5a3d28";
  ctx.lineWidth = 2;
  roundRect(ctx, { x: x + 3, y, w: w - 6, h: 10 }, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#a8744a";
  roundRect(ctx, { x: cx - 7, y: y - 5, w: 14, h: 7 }, 3.5);
  ctx.fill();
  ctx.stroke();
  // 蜂蜜滴（盖边垂下）
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.ellipse(x + w - 9, y + 15, 3.4, 6 + Math.sin(time * 2.4) * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // 笑脸
  ctx.fillStyle = "#5a3d28";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + sgn * 7, y + h * 0.58, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#5a3d28";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, y + h * 0.62, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // 高光
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(x + 9, y + h * 0.42, 3.6, 8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  // 名字牌
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  roundRect(ctx, { x: cx - 24, y: y - 26, w: 48, h: 16 }, 8);
  ctx.fill();
  ctx.strokeStyle = "#e8a33d";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("蜂蜜罐", cx, y - 14.5);
  ctx.restore();
}

/**
 * 饼干崩塌砖：焦糖色饼干块 + 巧克力豆。完好时名字牌提示「饼干砖·踩上就碎」；
 * 碎裂计时中整块抖动、裂纹随进度加深；消失期间只留虚线轮廓和重生进度条，
 * 快重生时半透明浮现，示意马上能站了。
 */
export function drawCrumble(ctx: CanvasRenderingContext2D, brick: CrumbleState, time: number): void {
  const { rect } = brick;
  const cx = rect.x + rect.w / 2;
  ctx.save();
  if (brick.phase === "gone") {
    const progress = 1 - Math.max(0, brick.timer) / brick.respawnAfter;
    ctx.strokeStyle = "rgba(160,110,60,0.45)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    roundRect(ctx, rect, 7);
    ctx.stroke();
    ctx.setLineDash([]);
    // 重生进度条
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    roundRect(ctx, { x: cx - 26, y: rect.y + rect.h + 5, w: 52, h: 7 }, 3.5);
    ctx.fill();
    ctx.fillStyle = "#c98a4b";
    if (progress > 0.03) {
      roundRect(ctx, { x: cx - 24, y: rect.y + rect.h + 6.5, w: 48 * progress, h: 4 }, 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const cracking = brick.phase === "cracking";
  const crackProgress = cracking ? 1 - Math.max(0, brick.timer) / brick.breakAfter : 0;
  // 碎裂前抖动：越接近碎裂抖得越厉害
  const shake = cracking ? Math.sin(time * 55 + rect.x) * (1 + crackProgress * 2.4) : 0;
  ctx.translate(shake, cracking ? Math.abs(Math.sin(time * 47 + rect.x)) * crackProgress * 1.6 : 0);
  // 饼干主体
  const grad = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  grad.addColorStop(0, "#eec27f");
  grad.addColorStop(1, "#c98a4b");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "#8a5a2b";
  ctx.lineWidth = 2.5;
  roundRect(ctx, rect, 7);
  ctx.fill();
  ctx.stroke();
  // 烘烤边（顶面深色描边）
  ctx.strokeStyle = "rgba(138,90,43,0.65)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rect.x + 6, rect.y + 2.5);
  ctx.lineTo(rect.x + rect.w - 6, rect.y + 2.5);
  ctx.stroke();
  // 巧克力豆（确定性位置）
  ctx.fillStyle = "#5a3a20";
  const chips = Math.max(3, Math.floor(rect.w / 24));
  for (let i = 0; i < chips; i++) {
    const chipX = rect.x + 14 + i * ((rect.w - 28) / Math.max(1, chips - 1)) + ((i * 37 + rect.x) % 9) - 4;
    const chipY = rect.y + rect.h / 2 + ((i * 23) % 7) - 3;
    ctx.beginPath();
    ctx.ellipse(chipX, chipY, 3.6, 2.8, i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // 裂纹：随碎裂进度从砖面中心向外蔓延
  if (cracking) {
    ctx.strokeStyle = "rgba(90,58,32,0.9)";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    const branches = 2 + Math.floor(crackProgress * 4);
    for (let i = 0; i < branches; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const len = (14 + i * 9) * (0.35 + crackProgress * 0.85);
      const startX = cx + dir * i * 6;
      ctx.beginPath();
      ctx.moveTo(startX, rect.y + 2);
      ctx.lineTo(startX + dir * len * 0.45, rect.y + rect.h * 0.45);
      ctx.lineTo(startX + dir * len, rect.y + rect.h - 2);
      ctx.stroke();
    }
  }
  // 名字牌
  const label = cracking ? "要碎啦！" : "饼干砖";
  const labelW = label.length * 12 + 16;
  ctx.fillStyle = cracking ? "rgba(255,227,201,0.95)" : "rgba(255,255,255,0.9)";
  roundRect(ctx, { x: cx - labelW / 2, y: rect.y - 24, w: labelW, h: 17 }, 8);
  ctx.fill();
  ctx.strokeStyle = "#c98a4b";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#6e4a26";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, rect.y - 11.5);
  ctx.restore();
}

/**
 * 冰面层：贴在平台顶面的半透明冰蓝薄层 + 斜向反光 + 小雪花。
 * 名字牌单独画（drawIceLabel，前景层），写清规则：布布打滑、一二站稳。
 */
export function drawIceZone(ctx: CanvasRenderingContext2D, zone: IceZone, time: number): void {
  const { rect } = zone;
  ctx.save();
  const grad = ctx.createLinearGradient(0, rect.y - 4, 0, rect.y + rect.h);
  grad.addColorStop(0, "rgba(214,242,255,0.95)");
  grad.addColorStop(1, "rgba(140,205,245,0.85)");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "#6fb6e8";
  ctx.lineWidth = 2;
  roundRect(ctx, { x: rect.x, y: rect.y - 4, w: rect.w, h: rect.h }, 6);
  ctx.fill();
  ctx.stroke();
  // 斜向反光条（缓慢流动）
  ctx.save();
  roundRect(ctx, { x: rect.x, y: rect.y - 4, w: rect.w, h: rect.h }, 6);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (let i = -1; i < Math.floor(rect.w / 44) + 1; i++) {
    const sx = rect.x + i * 44 + ((time * 22) % 44);
    ctx.beginPath();
    ctx.moveTo(sx, rect.y + rect.h - 2);
    ctx.lineTo(sx + 16, rect.y - 3);
    ctx.stroke();
  }
  ctx.restore();
  // 小雪花点缀（确定性位置）
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  const flakes = Math.max(2, Math.floor(rect.w / 52));
  for (let i = 0; i < flakes; i++) {
    const fx = rect.x + 24 + i * ((rect.w - 48) / Math.max(1, flakes - 1 || 1));
    const fy = rect.y + 3;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(fx - Math.cos(a) * 4.5, fy - Math.sin(a) * 4.5);
      ctx.lineTo(fx + Math.cos(a) * 4.5, fy + Math.sin(a) * 4.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 冰面名字牌（前景层画，保证规则文字不被熊熊挡住）。 */
export function drawIceLabel(ctx: CanvasRenderingContext2D, zone: IceZone): void {
  const { rect } = zone;
  const label = "冰面 · 布布打滑 一二站稳";
  const labelW = 168;
  const cx = rect.x + rect.w / 2;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  roundRect(ctx, { x: cx - labelW / 2, y: rect.y - 26, w: labelW, h: 18 }, 9);
  ctx.fill();
  ctx.strokeStyle = "#6fb6e8";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#3d6b8f";
  ctx.font = "bold 11.5px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, rect.y - 13);
  ctx.restore();
}

/**
 * 彩虹桥光线：阳光光源（小太阳）+ 彩虹光束折线 + 可转镜子 + 向日葵传感器。
 * 光束画五色条纹 + 白芯 + 流动光点，路径与引擎 traceRainbowBeam 完全一致；
 * 点亮时向日葵发光旋转、名字牌变「已亮·开门」。
 */
export function drawRainbow(ctx: CanvasRenderingContext2D, state: GameState, puzzle: RainbowPuzzle, time: number): void {
  const beam = state.rainbowBeams[puzzle.id];
  ctx.save();

  // 向日葵茎与叶子（先画，茎可以藏到跷跷板后面）
  const sensor = puzzle.sensor;
  const sensorR = sensor.radius ?? 26;
  ctx.strokeStyle = "#40916c";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sensor.x, sensor.y + sensorR * 0.6);
  ctx.quadraticCurveTo(sensor.x - 6, sensor.y + sensorR + 26, sensor.x, sensor.y + sensorR + 56);
  ctx.stroke();
  ctx.fillStyle = "#74c69d";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sensor.x + sgn * 15, sensor.y + sensorR + 30, 15, 6.5, sgn * -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 光束：外发光 + 五色条纹（垂直偏移）+ 白芯 + 流动光点
  if (beam && beam.points.length >= 2) {
    const pts = beam.points;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const strokePath = (offset: number, color: string, width: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (-(b.y - a.y) / len) * offset;
        const ny = ((b.x - a.x) / len) * offset;
        if (i === 0) ctx.moveTo(a.x + nx, a.y + ny);
        else ctx.lineTo(a.x + nx, a.y + ny);
        ctx.lineTo(b.x + nx, b.y + ny);
      }
      ctx.stroke();
      ctx.restore();
    };
    strokePath(0, "#ffd93d", 13, 0.22);
    const stripes: Array<[number, string]> = [
      [-6, "#ff6b6b"], [-3, "#ffa03d"], [0, "#ffd93d"], [3, "#95d5b2"], [6, "#74b9e8"],
    ];
    for (const [offset, color] of stripes) strokePath(offset, color, 3.2, 0.75);
    strokePath(0, "#ffffff", 2, 0.95);
    // 流动光点（沿折线按弧长走）
    const totalLen = pts.reduce((sum, pt, i) =>
      i === 0 ? 0 : sum + Math.hypot(pt.x - pts[i - 1]!.x, pt.y - pts[i - 1]!.y), 0);
    if (totalLen > 30) {
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      for (let d = (time * 130) % 52; d < totalLen; d += 52) {
        let remain = d;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1]!;
          const b = pts[i]!;
          const segLen = Math.hypot(b.x - a.x, b.y - a.y);
          if (remain <= segLen) {
            const t = segLen === 0 ? 0 : remain / segLen;
            ctx.beginPath();
            ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 3.4, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          remain -= segLen;
        }
      }
    }
    // 光束落点光晕
    const end = pts[pts.length - 1]!;
    ctx.fillStyle = beam.lit ? "rgba(255,217,61,0.55)" : "rgba(255,217,61,0.35)";
    ctx.beginPath();
    ctx.arc(end.x, end.y, beam.lit ? 13 + Math.sin(time * 7) * 2.5 : 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 阳光光源：小太阳带腮红 + 旋转光芒
  const src = puzzle.source;
  ctx.save();
  ctx.strokeStyle = "rgba(230,160,40,0.85)";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 0.4;
    ctx.beginPath();
    ctx.moveTo(src.x + Math.cos(a) * 24, src.y + Math.sin(a) * 24);
    ctx.lineTo(src.x + Math.cos(a) * 32, src.y + Math.sin(a) * 32);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffd93d";
  ctx.strokeStyle = "#e0a028";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(src.x, src.y, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(src.x + sgn * 7, src.y - 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#5a3d28";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(src.x, src.y + 2, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,150,150,0.75)";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(src.x + sgn * 12, src.y + 4, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawNamePill(ctx, src.x, src.y - 52, "阳光", "#e0a028");

  // 镜子：椭圆镜面按当前角度旋转，粉紫边框 + 反光斜纹 + 名字牌
  for (const mirror of puzzle.mirrors) {
    const angleDeg = mirrorAngleDeg(state, puzzle, mirror);
    const rad = (angleDeg * Math.PI) / 180;
    const len = mirror.length ?? 56;
    ctx.save();
    ctx.translate(mirror.x, mirror.y);
    ctx.rotate(rad);
    const grad = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
    grad.addColorStop(0, "#d8f3ff");
    grad.addColorStop(0.5, "#ffffff");
    grad.addColorStop(1, "#a2d2ff");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#9b7ed9";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, len / 2, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(155,126,217,0.65)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (const dx of [-len / 4, 0, len / 4]) {
      ctx.beginPath();
      ctx.moveTo(dx - 5, 6);
      ctx.lineTo(dx + 5, -6);
      ctx.stroke();
    }
    ctx.restore();
    // 镜面中心小爱心 + 闪烁星点，示意可碰
    drawHeart(ctx, mirror.x, mirror.y, 5.5, "#9b7ed9", 0.95);
    const tw = 0.5 + 0.5 * Math.sin(time * 5 + mirror.x);
    ctx.save();
    ctx.globalAlpha = 0.35 + tw * 0.6;
    ctx.fillStyle = "#ffd93d";
    ctx.beginPath();
    ctx.arc(mirror.x + len / 2 - 4, mirror.y - 16, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawNamePill(ctx, mirror.x, mirror.y - 40, "镜子·碰我转", "#9b7ed9");
  }

  // 向日葵传感器花头：点亮时发光、花瓣慢转
  const lit = beam?.lit ?? false;
  if (lit) {
    ctx.fillStyle = "rgba(255,217,61,0.4)";
    ctx.beginPath();
    ctx.arc(sensor.x, sensor.y, sensorR + 14 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(sensor.x, sensor.y);
  ctx.rotate(lit ? time * 0.7 : Math.sin(time * 1.6) * 0.08);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = lit ? "#ffd93d" : "#f2c94c";
    ctx.strokeStyle = "#d99a26";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sensorR * 0.92, 0, sensorR * 0.5, sensorR * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = "#8a5a2b";
  ctx.strokeStyle = "#6e4a26";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sensor.x, sensor.y, sensorR * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 花心笑脸（点亮时开心眯眼）
  ctx.strokeStyle = "#fff3d6";
  ctx.fillStyle = "#fff3d6";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (const sgn of [-1, 1]) {
    if (lit) {
      ctx.beginPath();
      ctx.arc(sensor.x + sgn * 6, sensor.y - 2, 3.6, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(sensor.x + sgn * 6, sensor.y - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.arc(sensor.x, sensor.y + 2, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  drawNamePill(ctx, sensor.x - sensorR - 34, sensor.y - 9, lit ? "向日葵·已亮" : "向日葵", lit ? "#e0a028" : "#74a35c");

  ctx.restore();
}

/** 小名字牌（白底 + 彩色描边），机关通用。 */
function drawNamePill(ctx: CanvasRenderingContext2D, cx: number, topY: number, label: string, stroke: string): void {
  const w = label.length * 12 + 16;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  roundRect(ctx, { x: cx - w / 2, y: topY, w, h: 17 }, 8);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, topY + 12.5);
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, state: GameState, outfits: Record<CharacterId, string> = { yier: "classic", bubu: "classic" }): void {
  drawBackground(ctx, state.time, state.level.theme, (state.players.yier.x + state.players.bubu.x) / 2 - WORLD_W / 2);
  for (const platform of state.level.platforms) drawPlatform(ctx, platform, state.level.theme);
  for (const mover of state.level.movers ?? []) drawMover(ctx, mover, state.time);
  for (const brick of state.crumbles) drawCrumble(ctx, brick, state.time);
  for (const zone of state.level.iceZones ?? []) drawIceZone(ctx, zone, state.time);
  for (const spring of state.level.springs ?? []) drawSpring(ctx, spring, state.time);
  for (const lever of state.level.levers ?? []) {
    const on = lever.fanId
      ? isFanOn(state, lever.fanId)
      : Boolean(lever.barrierId && state.leverOn[lever.barrierId]);
    drawLever(ctx, lever, on, state.time);
  }
  for (const fan of state.level.fans ?? []) {
    drawFan(ctx, fan, fanTimeLeft(state, fan.id), state.time);
  }
  for (const pool of state.level.pools) drawPool(ctx, pool, state.time);
  for (const barrier of state.level.barriers) {
    drawBarrier(ctx, barrier, state.barrierAmounts[barrier.id] ?? (isBarrierOpen(state, barrier.id) ? 1 : 0), state.time);
  }
  for (const puzzle of state.level.rainbow ?? []) drawRainbow(ctx, state, puzzle, state.time);
  state.level.seesaws.forEach((seesaw, i) => {
    drawSeesaw(ctx, seesaw, state.seesawTilts[i] ?? 0);
  });
  for (const button of state.level.buttons) {
    drawButton(ctx, button, isButtonPressed(state, button));
  }
  for (const portal of state.level.portals ?? []) drawPortal(ctx, portal, state.time);
  for (const box of state.boxes) drawHoneyBox(ctx, box, state.time);
  drawDoor(ctx, state.level.doors.yier, "yier", isInDoor(state, "yier"), state.time);
  drawDoor(ctx, state.level.doors.bubu, "bubu", isInDoor(state, "bubu"), state.time);
  drawDoorLock(ctx, state);
  if (state.level.heartDiamond && !state.diamondCollected) {
    drawHeartDiamond(ctx, state.level.heartDiamond.x, state.level.heartDiamond.y, state.time);
  }
  for (const item of state.collectibles) {
    if (!item.collected) drawCollectible(ctx, item.x, item.y, item.element, state.time);
  }
  drawCharacter(ctx, state.players.yier, state.time, outfits.yier);
  drawCharacter(ctx, state.players.bubu, state.time, outfits.bubu);
  drawTide(ctx, state);
  for (const zone of state.level.iceZones ?? []) drawIceLabel(ctx, zone);
  drawParticles(ctx, state);
}

/** 爱心钻石：粉色爱心形钻石 + 切面高光 + 闪烁星光 + 名字牌。 */
export function drawHeartDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const bobY = y + Math.sin(time * 2.6) * 4;
  ctx.save();
  ctx.translate(x, bobY);
  // 光晕
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
  glow.addColorStop(0, "rgba(255,143,184,0.55)");
  glow.addColorStop(1, "rgba(255,143,184,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
  // 爱心钻石主体
  drawHeart(ctx, 0, 2, 19, "#ff5d8f");
  drawHeart(ctx, -3, -3, 12, "#ff8fb8", 0.85);
  // 切面线
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, -8); ctx.lineTo(0, 14); ctx.lineTo(14, -8);
  ctx.moveTo(-14, -8); ctx.lineTo(14, -8);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath(); ctx.ellipse(-7, -9, 4.5, 2.6, -0.6, 0, Math.PI * 2); ctx.fill();
  // 闪烁星光
  for (let i = 0; i < 4; i++) {
    const a = time * 1.8 + (i * Math.PI) / 2;
    const sx = Math.cos(a) * 27;
    const sy = Math.sin(a) * 20;
    const r = 3 + Math.abs(Math.sin(time * 3 + i)) * 3;
    ctx.strokeStyle = "#ffd93d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
    ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
    ctx.stroke();
  }
  ctx.restore();
  drawNamePill(ctx, x, bobY - 52, "爱心钻石", "#e75480");
}

/** 双门锁定提示：钻石没拿到时门上挂锁 + 提示牌。 */
export function drawDoorLock(ctx: CanvasRenderingContext2D, state: GameState): void {
  if (!state.level.heartDiamond || state.diamondCollected) return;
  const a = state.level.doors.yier;
  const b = state.level.doors.bubu;
  const cx = (a.x + b.x + b.w) / 2;
  const cy = Math.min(a.y, b.y) + 30;
  ctx.save();
  ctx.font = "26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("🔒", cx, cy);
  ctx.restore();
  drawNamePill(ctx, cx, cy + 10, "先拿到爱心钻石才能回家", "#e75480");
}

/** 逃亡模式苦瓜汁涨潮：底部绿色潮水 + 波浪潮面 + 气泡 + 警示牌。 */
export function drawTide(ctx: CanvasRenderingContext2D, state: GameState): void {
  if (!state.level.escape) return;
  const y = state.tideY;
  if (y >= WORLD_H) return;
  ctx.save();
  const grad = ctx.createLinearGradient(0, y, 0, WORLD_H);
  grad.addColorStop(0, "rgba(122,184,74,0.88)");
  grad.addColorStop(1, "rgba(63,122,44,0.96)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  for (let x = 0; x <= WORLD_W; x += 16) {
    ctx.lineTo(x, y + Math.sin(x * 0.045 + state.time * 5) * 4);
  }
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_W; x += 16) {
    const wy = y + Math.sin(x * 0.045 + state.time * 5) * 4;
    if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
  }
  ctx.stroke();
  // 气泡
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 26; i++) {
    const bx = (i * 173 + 31) % WORLD_W;
    const depth = ((i * 67 + state.time * 34) % 90);
    const by = y + 14 + depth;
    if (by > WORLD_H - 4) continue;
    ctx.beginPath();
    ctx.arc(bx, by, 2.5 + (i % 3) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  drawNamePill(ctx, WORLD_W / 2, Math.max(6, y - 30), "苦瓜汁涨潮！快往高处跑", "#4c8a34");
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const pt of state.particles) {
    const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
    if (pt.kind === "seed") {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + pt.life * 3;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + Math.cos(a) * pt.size, pt.y + Math.sin(a) * pt.size - 1.5);
        ctx.stroke();
      }
      ctx.fillStyle = "#c9a06a";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + 2.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.kind === "heart") {
      drawHeart(ctx, pt.x, pt.y, pt.size, pt.color, alpha);
    } else if (pt.kind === "text") {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.strokeText(pt.text ?? "", pt.x, pt.y);
      ctx.fillText(pt.text ?? "", pt.x, pt.y);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = alpha * (pt.kind === "dust" ? 0.55 : 0.9);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (pt.kind === "poof" ? 1 + pt.life * 2 : 1), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
