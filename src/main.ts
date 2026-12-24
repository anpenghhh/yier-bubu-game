import { FIXED_DT } from "./constants";
import {
  collectedCount,
  createGame,
  settlementRating,
  stepGame,
  totalCollectibles,
  type GameState,
} from "./game";
import { inputFor, isGameKey } from "./input";
import { LEVELS } from "./level";
import { drawCharacterPortrait, render } from "./render";
import { ACHIEVEMENTS, loadSave, persistSave, recordWin, totalHearts } from "./save";
import { OUTFITS, isOutfitUnlocked } from "./outfits";
import type { CharacterId } from "./types";
import { GameAudio } from "./audio";
import "./style.css";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const stageEl = document.getElementById("stage")!;
const statusEl = document.getElementById("status")!;
const overlayEl = document.getElementById("overlay")!;
const toastEl = document.getElementById("toast")!;
const restartBtn = document.getElementById("restart") as HTMLButtonElement;
const pauseBtn = document.getElementById("pause") as HTMLButtonElement;
const menuBtn = document.getElementById("menu-btn") as HTMLButtonElement;

const save = loadSave();
const audio = new GameAudio();
audio.muted = save.muted;
audio.musicOn = save.music;
window.addEventListener("pointerdown", () => audio.ensure(), { once: false });
window.addEventListener("keydown", () => audio.ensure());
let levelIndex = 0;
let state: GameState = createGame(LEVELS[levelIndex]);
let started = false;
let paused = false;
let lastCollectKey = "";
let winShown = false;
let screen: "loading" | "menu" | "map" | "wardrobe" | "achievements" | "help" | "game" = "loading";
const pressed = new Set<string>();

const params = new URLSearchParams(location.search);
const forcedScreen = params.get("screen");
const forcedLevel = params.get("level");

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

let toastTimer = 0;
function toast(text: string): void {
  toastEl.textContent = text;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastEl.hidden = true), 3200);
}

function showOverlay(html: string): void {
  overlayEl.classList.remove("fade-out");
  overlayEl.innerHTML = html;
  overlayEl.hidden = false;
}

function hideOverlay(): void {
  overlayEl.hidden = true;
  overlayEl.innerHTML = "";
}

function drawPortraits(id: string, yierH = 132, bubuH = 142): void {
  const c = document.getElementById(id) as HTMLCanvasElement | null;
  const pctx = c?.getContext("2d");
  if (!c || !pctx) return;
  drawCharacterPortrait(pctx, "yier", c.width * 0.31, c.height - 6, yierH, performance.now() / 1000, save.outfits.yier);
  drawCharacterPortrait(pctx, "bubu", c.width * 0.7, c.height - 6, bubuH, performance.now() / 1000, save.outfits.bubu);
}

/* ---------------- 加载页 ---------------- */
const LOADING_TIPS = [
  "小贴士：牛奶池只有一二能进，蜂蜜池只有布布能进哦",
  "小贴士：踩住按钮，伙伴才能通过挡板，要贴贴配合",
  "小贴士：跷跷板一端站人，另一端会把伙伴抬高高",
  "小贴士：糖葫芦是一二的，大鸡腿是布布的，别抢食啦",
  "小贴士：苦瓜汁池谁都不能碰，甜食党的天敌！",
  "小贴士：两个人同时站到各自的门前，才能一起回家",
];

function showLoading(): void {
  screen = "loading";
  started = false;
  showOverlay(`
    <div class="card loading-card">
      <h2 class="loading-title">♥ 一二布布闯关游戏 ♥</h2>
      <canvas id="loading-runners" class="loading-runners" width="460" height="150" aria-label="一二和布布跑向小屋"></canvas>
      <div class="progress-track">
        <div class="progress-fill" id="progress-fill"></div>
        <div class="progress-heart" id="progress-heart" style="left:2%">♥</div>
      </div>
      <p class="loading-tip" id="loading-tip">${LOADING_TIPS[0]}</p>
      <p class="tiny">正在把糖果森林搬过来…… <span id="loading-pct">0%</span></p>
    </div>`);
  const runners = document.getElementById("loading-runners") as HTMLCanvasElement;
  const rctx = runners.getContext("2d")!;
  const fill = document.getElementById("progress-fill")!;
  const heart = document.getElementById("progress-heart")!;
  const pct = document.getElementById("loading-pct")!;
  const tip = document.getElementById("loading-tip")!;
  const t0 = performance.now();
  const DURATION = forcedScreen === "loading" ? 60000 : 1700;
  let tipIndex = 0;
  const tipTimer = window.setInterval(() => {
    tipIndex = (tipIndex + 1) % LOADING_TIPS.length;
    tip.textContent = LOADING_TIPS[tipIndex]!;
    tip.style.animation = "none";
    void tip.offsetWidth;
    tip.style.animation = "";
  }, 1400);
  const tick = () => {
    if (screen !== "loading") {
      window.clearInterval(tipTimer);
      return;
    }
    const elapsed = performance.now() - t0;
    const p = Math.min(1, elapsed / DURATION);
    const eased = 1 - Math.pow(1 - p, 2);
    fill.style.width = `${eased * 100}%`;
    heart.style.left = `${2 + eased * 96}%`;
    pct.textContent = `${Math.round(eased * 100)}%`;
    // 两只熊熊在进度条上方小跑，脚下是小径，终点是小屋
    rctx.clearRect(0, 0, runners.width, runners.height);
    rctx.strokeStyle = "#e8b4c4";
    rctx.lineWidth = 3;
    rctx.setLineDash([2, 10]);
    rctx.lineCap = "round";
    rctx.beginPath();
    rctx.moveTo(16, 140);
    rctx.lineTo(444, 140);
    rctx.stroke();
    rctx.setLineDash([]);
    // 小屋
    rctx.fillStyle = "#fff";
    rctx.strokeStyle = "#8a5a38";
    rctx.lineWidth = 3;
    rctx.beginPath();
    rctx.roundRect(398, 96, 46, 42, 6);
    rctx.fill(); rctx.stroke();
    rctx.fillStyle = "#ff8fab";
    rctx.beginPath();
    rctx.moveTo(392, 98); rctx.lineTo(421, 72); rctx.lineTo(450, 98); rctx.closePath();
    rctx.fill(); rctx.stroke();
    rctx.fillStyle = "#e75480";
    rctx.font = "16px system-ui";
    rctx.textAlign = "center";
    rctx.fillText("♥", 421, 122);
    const runX = 60 + eased * 300;
    const bob = Math.abs(Math.sin(elapsed / 110)) * 7;
    drawCharacterPortrait(rctx, "yier", runX, 140 - bob, 96, elapsed / 1000, save.outfits.yier);
    drawCharacterPortrait(rctx, "bubu", runX + 74, 140 - Math.abs(Math.cos(elapsed / 110)) * 7, 104, elapsed / 1000, save.outfits.bubu);
    if (p < 1) requestAnimationFrame(tick);
    else {
      window.clearInterval(tipTimer);
      overlayEl.classList.add("fade-out");
      window.setTimeout(showMenu, 300);
    }
  };
  requestAnimationFrame(tick);
}

/* ---------------- 主菜单 ---------------- */
function showMenu(): void {
  screen = "menu";
  started = false;
  paused = false;
  const hearts = totalHearts(save);
  showOverlay(`
    <div class="card">
      <h2 class="menu-title">一二布布闯关游戏</h2>
      <p class="menu-sub">常 想 一 二 · 贴 贴 闯 关</p>
      <canvas id="menu-bears" class="menu-bears" width="380" height="168" aria-label="一二和布布"></canvas>
      <div class="menu-buttons">
        <button class="btn primary" id="menu-start" type="button">▶ 开始闯关</button>
        <div class="row">
          <button class="btn" id="menu-map" type="button">🗺 选关地图</button>
          <button class="btn orange" id="menu-wardrobe" type="button">👒 熊熊换装</button>
        </div>
        <div class="row">
          <button class="btn" id="menu-ach" type="button">🏆 成就墙</button>
          <button class="btn orange" id="menu-help" type="button">📖 玩法说明</button>
        </div>
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn" id="menu-music" type="button">${save.music ? "🎵 音乐开" : "🎵 音乐关"}</button>
        <button class="btn" id="menu-mute" type="button">${save.muted ? "🔇 音效关" : "🔊 音效开"}</button>
      </div>
      <p class="menu-stats">已解锁 ${Math.min(save.unlocked, LEVELS.length)}/${LEVELS.length} 关 · 累计爱心 ♥ ${hearts} · 通关 ${save.totalWins} 次</p>
      <p class="tiny">同键盘双人合作，也可以一个人轮流操作两只熊熊</p>
    </div>`);
  drawPortraits("menu-bears", 150, 162);
  document.getElementById("menu-start")?.addEventListener("click", () => {
    const next = Math.min(save.unlocked - 1, LEVELS.length - 1);
    loadLevel(next);
  });
  document.getElementById("menu-map")?.addEventListener("click", showMap);
  document.getElementById("menu-wardrobe")?.addEventListener("click", showWardrobe);
  document.getElementById("menu-ach")?.addEventListener("click", showAchievements);
  document.getElementById("menu-help")?.addEventListener("click", showHelp);
  document.getElementById("menu-music")?.addEventListener("click", () => {
    save.music = !save.music;
    persistSave(save);
    audio.ensure();
    audio.setMusic(save.music);
    showMenu();
  });
  document.getElementById("menu-mute")?.addEventListener("click", () => {
    save.muted = !save.muted;
    persistSave(save);
    audio.ensure();
    audio.setMuted(save.muted);
    showMenu();
  });
}

/* ---------------- 选关地图 ---------------- */
const MAP_POS: Array<[number, number]> = [
  [10, 74], [26, 42], [43, 70], [59, 36], [76, 64], [90, 30],
];
const NODE_COLORS = ["#ffb7c9", "#ffd98a", "#ffc8dd", "#a2d2ff", "#d8f3dc", "#e7c6ff"];

function showMap(): void {
  screen = "map";
  started = false;
  const nodes = LEVELS.map((level, i) => {
    const [x, y] = MAP_POS[i % MAP_POS.length]!;
    const locked = i + 1 > save.unlocked;
    const h = save.hearts[i] ?? 0;
    const hearts = "♥".repeat(h) + "♡".repeat(3 - h);
    const shortName = level.name.replace(/^第.关 · /, "");
    return `
      <button type="button" class="map-node ${locked ? "locked" : ""}" data-level="${i}"
        style="left:${x}%;top:${y}%;background:${NODE_COLORS[i % NODE_COLORS.length]}"
        title="${level.name}">
        <span class="node-num">${locked ? "🔒" : i + 1}</span>
        <span class="node-hearts">${locked ? "未解锁" : hearts}</span>
      </button>
      <span class="map-label" style="left:${x}%;top:calc(${y}% + 44px)">${shortName}</span>`;
  }).join("");
  const pathD = LEVELS.map((_, i) => {
    const [x, y] = MAP_POS[i % MAP_POS.length]!;
    return `${i === 0 ? "M" : "L"} ${x * 7.4} ${y * 3.3}`;
  }).join(" ");
  showOverlay(`
    <div class="card map-card">
      <h2>🗺 熊熊村选关地图</h2>
      <div class="map-wrap">
        <svg class="map-path" viewBox="0 0 740 330" preserveAspectRatio="none">
          <path d="${pathD}" fill="none" stroke="#e75480" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round" opacity="0.65"/>
        </svg>
        ${nodes}
      </div>
      <p class="tiny">沿着糖果小径一关关回家吧 · 累计爱心 ♥ ${totalHearts(save)}</p>
      <div class="row"><button class="btn" id="map-back" type="button">← 回主菜单</button></div>
    </div>`);
  overlayEl.querySelectorAll<HTMLButtonElement>(".map-node").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.level);
      if (i + 1 > save.unlocked) {
        btn.classList.remove("shake");
        void btn.offsetWidth;
        btn.classList.add("shake");
        toast("🔒 先通关前面的关卡才能解锁哦");
        return;
      }
      loadLevel(i);
    });
  });
  document.getElementById("map-back")?.addEventListener("click", showMenu);
}


/* ---------------- 换装 ---------------- */
function showWardrobe(): void {
  screen = "wardrobe";
  started = false;
  const hearts = totalHearts(save);
  const col = (id: CharacterId, title: string, color: string) => `
    <div class="wardrobe-col">
      <h3 style="color:${color}">${title}</h3>
      <canvas id="wardrobe-${id}" width="240" height="168" aria-label="${title}换装预览"></canvas>
      <div class="outfit-grid">
        ${OUTFITS[id].map((o) => {
          const unlocked = isOutfitUnlocked(o, hearts);
          const selected = save.outfits[id] === o.id;
          return `<button type="button" class="outfit-btn ${selected ? "selected" : ""} ${unlocked ? "" : "locked"}"
            data-char="${id}" data-outfit="${o.id}" title="${o.desc}">
            ${unlocked ? o.name : `🔒 ${o.name}`}
            ${unlocked ? "" : `<span class="lock-hint">累计 ♥ ${o.hearts} 解锁</span>`}
          </button>`;
        }).join("")}
      </div>
    </div>`;
  showOverlay(`
    <div class="card wardrobe-card">
      <h2>👒 熊熊换装间</h2>
      <p class="story" style="margin-bottom:8px">累计爱心 ♥ ${hearts} · 通关收集爱心，解锁更多可爱配饰，换上就进关卡生效</p>
      <div class="wardrobe-cols">
        ${col("yier", "一二 · 白熊猫", "#e75480")}
        ${col("bubu", "布布 · 小棕熊", "#e07b2a")}
      </div>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="wardrobe-back" type="button">穿好啦，回主菜单</button></div>
    </div>`);
  for (const id of ["yier", "bubu"] as CharacterId[]) {
    const c = document.getElementById(`wardrobe-${id}`) as HTMLCanvasElement | null;
    const cctx = c?.getContext("2d");
    if (c && cctx) drawCharacterPortrait(cctx, id, c.width / 2, c.height - 8, 152, performance.now() / 1000, save.outfits[id]);
  }
  overlayEl.querySelectorAll<HTMLButtonElement>(".outfit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.char as CharacterId;
      const outfitId = btn.dataset.outfit!;
      const outfit = OUTFITS[id].find((o) => o.id === outfitId)!;
      if (!isOutfitUnlocked(outfit, totalHearts(save))) {
        toast(`🔒 累计 ${outfit.hearts} 颗爱心解锁「${outfit.name}」，先去闯关收集吧`);
        return;
      }
      save.outfits[id] = outfitId;
      persistSave(save);
      toast(`✨ ${id === "yier" ? "一二" : "布布"}换上了「${outfit.name}」`);
      showWardrobe();
    });
  });
  document.getElementById("wardrobe-back")?.addEventListener("click", showMenu);
}

/* ---------------- 成就墙 ---------------- */
function showAchievements(): void {
  screen = "achievements";
  started = false;
  const got = save.achievements.length;
  showOverlay(`
    <div class="card map-card">
      <h2>🏆 成就墙</h2>
      <p class="story">已达成 ${got}/${ACHIEVEMENTS.length} · 累计收集好吃的 ${save.totalCollected} 份 · 通关 ${save.totalWins} 次</p>
      <div class="ach-grid">
        ${ACHIEVEMENTS.map((a) => {
          const has = save.achievements.includes(a.id);
          return `<div class="ach ${has ? "" : "locked"}">
            <div class="ach-icon">${has ? a.icon : "🔒"}</div>
            <div class="ach-name">${a.name}</div>
            <div class="ach-desc">${a.desc}</div>
          </div>`;
        }).join("")}
      </div>
      <div class="row"><button class="btn" id="ach-back" type="button">← 回主菜单</button></div>
    </div>`);
  document.getElementById("ach-back")?.addEventListener("click", showMenu);
}

/* ---------------- 玩法说明 ---------------- */
function showHelp(): void {
  screen = "help";
  showOverlay(`
    <div class="card">
      <h2>📖 玩法说明</h2>
      <table class="help-table">
        <tr><td><b style="color:#e75480">一二</b>（白熊猫）</td><td><kbd>A</kbd><kbd>D</kbd> 移动 · <kbd>W</kbd> 跳 · 进牛奶池 · 吃糖葫芦</td></tr>
        <tr><td><b style="color:#e07b2a">布布</b>（小棕熊）</td><td><kbd>←</kbd><kbd>→</kbd> 移动 · <kbd>↑</kbd> 跳 · 进蜂蜜池 · 吃大鸡腿</td></tr>
        <tr><td>苦瓜汁池</td><td>绿色池子谁都不能碰，掉进去本关重开</td></tr>
        <tr><td>按钮 + 挡板</td><td>一人踩住按钮，另一人通过，再换边放行</td></tr>
        <tr><td>跷跷板</td><td>一端站人压低，另一端把伙伴抬向高处</td></tr>
        <tr><td>通关</td><td>两人同时站到各自的门前，一起回家贴贴</td></tr>
        <tr><td>快捷键</td><td><kbd>P</kbd> 暂停 · <kbd>R</kbd> 重开本关 · <kbd>Esc</kbd> 暂停</td></tr>
      </table>
      <div class="row"><button class="btn primary" id="help-back" type="button">知道啦</button></div>
    </div>`);
  document.getElementById("help-back")?.addEventListener("click", showMenu);
}

/* ---------------- 暂停 / 通关 ---------------- */
function showPause(): void {
  showOverlay(`
    <div class="card">
      <h2>⏸ 休息一下</h2>
      <canvas id="pause-bears" width="300" height="130" aria-label="一二和布布休息"></canvas>
      <p class="story">一二在喝奶茶，布布在啃鸡腿……</p>
      <div class="row">
        <button class="btn primary" id="resume-btn" type="button">继续闯关</button>
        <button class="btn" id="pause-menu-btn" type="button">回主菜单</button>
      </div>
    </div>`);
  drawPortraits("pause-bears", 116, 124);
  document.getElementById("resume-btn")?.addEventListener("click", togglePause);
  document.getElementById("pause-menu-btn")?.addEventListener("click", showMenu);
}

function showWin(): void {
  const collected = state.collectibles.filter((c) => c.collected).length;
  const rating = settlementRating(state);
  const newly = recordWin(
    save, levelIndex, rating, state.time, collected,
    state.collectibles.length, state.deaths, LEVELS.length,
  );
  persistSave(save);
  const tanghulu = `${collectedCount(state, "milk")}/${totalCollectibles(state, "milk")}`;
  const drumstick = `${collectedCount(state, "honey")}/${totalCollectibles(state, "honey")}`;
  const hearts = "♥".repeat(rating) + "♡".repeat(3 - rating);
  const hasNext = levelIndex < LEVELS.length - 1;
  const achNames = newly
    .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
    .filter(Boolean)
    .map((a) => `${a!.icon} ${a!.name}`)
    .join(" · ");
  showOverlay(`
    <div class="card">
      <h2>♥ 一起回家贴贴啦！ ♥</h2>
      <canvas id="win-bears" width="320" height="140" aria-label="一二和布布贴贴"></canvas>
      <p class="hearts">${hearts}</p>
      <p class="story">${state.level.name} 通关<br>
      糖葫芦 ${tanghulu} · 大鸡腿 ${drumstick} · 死亡 ${state.deaths} 次 · 用时 ${formatTime(state.time)}</p>
      ${achNames ? `<p class="story">🏆 新成就：${achNames}</p>` : ""}
      <div class="row">
        ${hasNext ? `<button class="btn primary" id="next-btn" type="button">下一关 →</button>` : ""}
        <button class="btn ${hasNext ? "" : "primary"}" id="again-btn" type="button">再来一局</button>
        <button class="btn orange" id="win-map-btn" type="button">选关地图</button>
      </div>
    </div>`);
  drawPortraits("win-bears", 126, 134);
  document.getElementById("next-btn")?.addEventListener("click", () => loadLevel(levelIndex + 1));
  document.getElementById("again-btn")?.addEventListener("click", () => loadLevel(levelIndex));
  document.getElementById("win-map-btn")?.addEventListener("click", showMap);
}

/* ---------------- 关卡流程 ---------------- */
function loadLevel(index: number): void {
  levelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
  state = createGame(LEVELS[levelIndex]);
  lastCollectKey = "";
  winShown = false;
  paused = false;
  started = true;
  screen = "game";
  hideOverlay();
  // 关卡开始横幅转场
  stageEl.querySelector(".level-banner")?.remove();
  const banner = document.createElement("div");
  banner.className = "level-banner";
  banner.innerHTML = `<div class="banner-name">${state.level.name}</div>
    <div class="banner-sub">一二和布布，一起回家贴贴 ♥</div>`;
  stageEl.appendChild(banner);
  window.setTimeout(() => banner.remove(), 1650);
}

function togglePause(): void {
  if (!started || state.won) return;
  paused = !paused;
  if (paused) showPause();
  else hideOverlay();
}

overlayEl.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest("button")) audio.play("click");
});
restartBtn.addEventListener("click", () => loadLevel(levelIndex));
pauseBtn.addEventListener("click", togglePause);
menuBtn.addEventListener("click", showMenu);

window.addEventListener("keydown", (e) => {
  if (isGameKey(e.code)) e.preventDefault();
  if (e.code === "Enter" && screen === "menu") loadLevel(Math.min(save.unlocked - 1, LEVELS.length - 1));
  else if (e.code === "KeyR" && started) loadLevel(levelIndex);
  else if (e.code === "KeyP" || e.code === "Escape") togglePause();
  else if (e.code === "KeyM") {
    save.muted = !save.muted;
    persistSave(save);
    audio.setMuted(save.muted);
    toast(save.muted ? "🔇 已静音（M 恢复）" : "🔊 音效开啦");
  }
  else if (e.code === "KeyU" && (screen === "map" || screen === "menu")) {
    save.unlocked = LEVELS.length;
    persistSave(save);
    toast("🗝 已解锁全部关卡（验收快捷键 U）");
    if (screen === "map") showMap();
  }
  pressed.add(e.code);
});
window.addEventListener("keyup", (e) => pressed.delete(e.code));
window.addEventListener("blur", () => pressed.clear());

// 触屏按键：按下等同键盘按下对应键码，双人可同时按
const touchEl = document.getElementById("touch-controls")!;
if (params.get("touch")) touchEl.classList.add("force");
touchEl.querySelectorAll<HTMLButtonElement>("button[data-code]").forEach((btn) => {
  const code = btn.dataset.code!;
  const down = (e: PointerEvent) => {
    e.preventDefault();
    audio.ensure();
    pressed.add(code);
  };
  const up = (e: PointerEvent) => {
    e.preventDefault();
    pressed.delete(code);
  };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("pointerleave", up);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
});

// 初始画面：默认加载页 -> 主菜单；?screen= / ?level= 供截图验收直达
if (forcedLevel !== null) {
  loadLevel(Number(forcedLevel) - 1);
} else if (forcedScreen === "menu") showMenu();
else if (forcedScreen === "map") showMap();
else if (forcedScreen === "help") showHelp();
else if (forcedScreen === "wardrobe") {
  if (params.get("demo")) { save.outfits = { yier: "straw", bubu: "scarf" }; }
  showWardrobe();
} else if (forcedScreen === "achievements") showAchievements();
else showLoading();

let last = performance.now();
let acc = 0;

function frame(now: number): void {
  const frameDt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (started && !paused) {
    acc += frameDt;
    const inputs = {
      yier: inputFor("yier", pressed),
      bubu: inputFor("bubu", pressed),
    };
    while (acc >= FIXED_DT) {
      stepGame(state, inputs, FIXED_DT);
      acc -= FIXED_DT;
    }
    for (const ev of state.events) audio.play(ev);
    state.events.length = 0;
    if (state.won && !winShown) {
      winShown = true;
      window.setTimeout(showWin, 650);
    }
  } else {
    state.time += frameDt; // 覆盖层下保持呼吸/漂移动画
  }
  render(ctx, state, save.outfits);

  const tanghulu = `${collectedCount(state, "milk")}/${totalCollectibles(state, "milk")}`;
  const drumstick = `${collectedCount(state, "honey")}/${totalCollectibles(state, "honey")}`;
  const collectKey = `${tanghulu}|${drumstick}`;
  if (collectKey !== lastCollectKey) {
    if (lastCollectKey !== "") {
      statusEl.classList.remove("pop");
      void statusEl.offsetWidth;
      statusEl.classList.add("pop");
    }
    lastCollectKey = collectKey;
  }
  const deathHint = state.deathTimer > 0 && state.deathMessage ? ` · ${state.deathMessage}` : "";
  statusEl.textContent =
    `${state.level.name} · 🍡 ${tanghulu} · 🍗 ${drumstick} · 死亡 ${state.deaths} 次 · ⏱ ${formatTime(state.time)}${deathHint}`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
