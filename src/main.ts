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
import { ESCAPE_LEVEL, LEVELS } from "./level";
import { drawCharacterPortrait, render } from "./render";
import { ACHIEVEMENTS, loadSave, persistSave, recordWin, totalHearts } from "./save";
import { OUTFITS, isOutfitUnlocked } from "./outfits";
import type { CharacterId } from "./types";
import { GameAudio } from "./audio";
import { applyFeatureFlags, isDevMode, resolveEnabledFeatures } from "./features";
import { LAB_LEVEL } from "./lab-level";
import { CHANNEL, versionLabel } from "./version";
import {
  RELEASES_URL,
  checkForUpdate,
  checkUpdateOnStartup,
  describeCheckResult,
  showUpdateDialog,
} from "./updater";
import { CHANGELOG, STATUS_TEXT, isCurrentVersion } from "./changelog";
import { dailyLevelIndex, dateKey, recordTime } from "./daily";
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
let screen: "loading" | "menu" | "map" | "wardrobe" | "achievements" | "help" | "changelog" | "update" | "leaderboard" | "game" = "loading";
let inLab = false;
let inEscape = false;
let inDaily = false;
const pressed = new Set<string>();

const params = new URLSearchParams(location.search);
/* 研发/测试模式：dev 构建（测试环境 HTML）或 ?dev=1 时允许用 ?exp= 开启实验功能、
   ?lab=1 直达沙盒关；正式版默认实验功能强制全关（见 src/features.ts）。
   测试入口就是测试环境 HTML + URL 参数，游戏内不设测试页面。 */
const devMode = isDevMode(location.search);
const enabledFeatures = resolveEnabledFeatures({ search: location.search, devMode });

/* 测试环境角标：只在 dev 渠道（测试环境 HTML）显示，正式版不显示 */
if (CHANNEL === "dev") {
  const badge = document.createElement("div");
  badge.className = "dev-badge";
  badge.textContent = `🧪 测试环境 · ${versionLabel()}${enabledFeatures.size ? ` · 已开：${[...enabledFeatures].join(", ")}` : " · 未开实验功能（?exp=portal,fan）"}`;
  document.body.appendChild(badge);
}
const forcedScreen = params.get("screen");
const forcedLevel = params.get("level");

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** 速通计时格式 m:ss.t */
function formatTimePrecise(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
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
    <div class="card menu-card">
      <h2 class="menu-title">一二布布闯关游戏</h2>
      <p class="menu-sub">常 想 一 二 · 贴 贴 闯 关</p>
      <canvas id="menu-bears" class="menu-bears" width="380" height="104" aria-label="一二和布布"></canvas>
      <div class="menu-buttons">
        <button class="btn primary" id="menu-start" type="button">▶ 开始闯关</button>
        <button class="btn orange" id="menu-escape" type="button">🌊 逃亡模式 · 苦瓜汁涨潮</button>
        <button class="btn" id="menu-daily" type="button">📅 每日一关 · ${dateKey()} · ${LEVELS[dailyLevelIndex(new Date(), LEVELS.length)]!.name.replace(/^第.+?关 · /, "")}</button>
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
        <button class="btn small" id="menu-music" type="button">${save.music ? "🎵 音乐开" : "🎵 音乐关"}</button>
        <button class="btn small" id="menu-mute" type="button">${save.muted ? "🔇 音效关" : "🔊 音效开"}</button>
        <button class="btn small" id="menu-update" type="button">🔄 检查更新</button>
        <button class="btn small" id="menu-changelog" type="button">📋 更新日志</button>
        <button class="btn small" id="menu-leaderboard" type="button">🏁 速通榜</button>
      </div>
      <p class="menu-stats">已解锁 ${Math.min(save.unlocked, LEVELS.length)}/${LEVELS.length} 关 · 累计爱心 ♥ ${hearts} · 通关 ${save.totalWins} 次</p>
      <p class="tiny version-line">同键盘双人合作，也可以一个人轮流操作两只熊熊 · ${versionLabel()}${devMode && enabledFeatures.size ? ` · 实验功能已开：${[...enabledFeatures].join(", ")}` : ""}</p>
    </div>`);
  drawPortraits("menu-bears", 94, 100);
  document.getElementById("menu-start")?.addEventListener("click", () => {
    const next = Math.min(save.unlocked - 1, LEVELS.length - 1);
    loadLevel(next);
  });
  document.getElementById("menu-escape")?.addEventListener("click", loadEscapeLevel);
  document.getElementById("menu-daily")?.addEventListener("click", loadDailyLevel);
  document.getElementById("menu-leaderboard")?.addEventListener("click", showLeaderboard);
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
  document.getElementById("menu-update")?.addEventListener("click", (e) => {
    void onCheckUpdateClick(e.currentTarget as HTMLButtonElement);
  });
  document.getElementById("menu-changelog")?.addEventListener("click", showChangelog);
}

/* ---------------- 检查更新 / 更新日志 ---------------- */
function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** 主菜单「检查更新」：桌面版走 updater；网页版提示当前版本 + 去 GitHub，不报错。 */
async function onCheckUpdateClick(btn: HTMLButtonElement): Promise<void> {
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = "🔄 检查中……";
  const result = await checkForUpdate();
  btn.disabled = false;
  btn.textContent = original;
  if (result.status === "available") {
    showUpdateDialog(result.update);
    return;
  }
  screen = "update";
  showOverlay(`
    <div class="card">
      <h2>🔄 检查更新</h2>
      <p class="story">${escapeHtml(describeCheckResult(result))}</p>
      <p class="tiny">当前运行：${versionLabel()}</p>
      <div class="row" style="margin-top:14px">
        <a class="btn orange" href="${RELEASES_URL}" target="_blank" rel="noopener noreferrer">去 GitHub 看最新版</a>
        <button class="btn primary" id="update-back" type="button">回主菜单</button>
      </div>
    </div>`);
  document.getElementById("update-back")?.addEventListener("click", showMenu);
}

function showChangelog(): void {
  screen = "changelog";
  started = false;
  const entries = CHANGELOG.map((entry) => `
    <section class="changelog-entry ${entry.status}">
      <h3>v${escapeHtml(entry.version)} · ${escapeHtml(entry.title)}
        <span class="changelog-badge">${STATUS_TEXT[entry.status]}${isCurrentVersion(entry) ? " · 当前版本" : ""}</span>
        ${entry.date ? `<span class="changelog-date">${escapeHtml(entry.date)}</span>` : ""}
      </h3>
      <ul>${entry.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}</ul>
    </section>`).join("");
  showOverlay(`
    <div class="card changelog-card">
      <h2>📋 更新日志</h2>
      <p class="story">当前运行：${versionLabel()}</p>
      <div class="changelog-list">${entries}</div>
      <div class="row" style="margin-top:14px">
        <button class="btn primary" id="changelog-close" type="button">知道啦，回主菜单</button>
      </div>
    </div>`);
  document.getElementById("changelog-close")?.addEventListener("click", showMenu);
}

/* ---------------- 选关地图 ---------------- */
const NODE_COLORS = ["#ffb7c9", "#ffd98a", "#ffc8dd", "#a2d2ff", "#d8f3dc", "#e7c6ff"];

function showMap(): void {
  screen = "map";
  started = false;
  // 按章节分组：熊熊村（1~6）+ 海边夏日（7~12），12 关一屏看全
  const chapters: Array<{ name: string; icon: string; levels: Array<{ level: (typeof LEVELS)[number]; i: number }> }> = [];
  LEVELS.forEach((level, i) => {
    const name = level.chapter ?? "熊熊村";
    let group = chapters.find((c) => c.name === name);
    if (!group) {
      group = { name, icon: name === "海边夏日" ? "🏖" : "🏡", levels: [] };
      chapters.push(group);
    }
    group.levels.push({ level, i });
  });
  const groupsHtml = chapters.map((group) => `
    <section class="map-chapter">
      <h3>${group.icon} ${group.name}章节</h3>
      <div class="map-grid">
        ${group.levels.map(({ level, i }) => {
          const locked = i + 1 > save.unlocked;
          const h = save.hearts[i] ?? 0;
          const hearts = "♥".repeat(h) + "♡".repeat(3 - h);
          const shortName = level.name.replace(/^第.+?关 · /, "");
          return `
          <button type="button" class="map-node ${locked ? "locked" : ""}" data-level="${i}"
            style="background:${NODE_COLORS[i % NODE_COLORS.length]}" title="${level.name}">
            <span class="node-num">${locked ? "🔒" : i + 1}${level.heartDiamond ? "💎" : ""}</span>
            <span class="node-name">${shortName}</span>
            <span class="node-hearts">${locked ? "未解锁" : hearts}</span>
          </button>`;
        }).join("")}
      </div>
    </section>`).join("");
  showOverlay(`
    <div class="card map-card">
      <h2>🗺 熊熊村选关地图</h2>
      <div class="map-chapters">${groupsHtml}</div>
      <p class="tiny">沿着糖果小径一关关回家吧 · 共 ${LEVELS.length} 关 · 累计爱心 ♥ ${totalHearts(save)} · 💎 是爱心钻石特殊关</p>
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


/* ---------------- 计时速通榜 ---------------- */
function showLeaderboard(): void {
  screen = "leaderboard";
  started = false;
  const rows = LEVELS.map((level, i) => {
    const records = save.timeRecords[String(i)] ?? [];
    const best = records[0];
    const top = records.map((r) => formatTimePrecise(r.time)).join(" · ");
    return `<tr><td>${i + 1}. ${level.name.replace(/^第.+?关 · /, "")}${level.heartDiamond ? "💎" : ""}</td>
      <td>${best ? `${formatTimePrecise(best.time)}（${best.date}）` : "暂无记录"}</td>
      <td class="lb-top">${top || "—"}</td></tr>`;
  }).join("");
  const esc = save.timeRecords["escape"] ?? [];
  const escBest = esc[0];
  showOverlay(`
    <div class="card map-card">
      <h2>🏁 计时速通榜</h2>
      <p class="story">本地最佳用时（每关前 5 名）· 今日每日一关：${LEVELS[dailyLevelIndex(new Date(), LEVELS.length)]!.name}</p>
      <table class="help-table lb-table">
        <tr><th>关卡</th><th>最佳用时</th><th>前 5 名</th></tr>
        ${rows}
        <tr><td>🌊 逃亡模式</td><td>${escBest ? `${formatTimePrecise(escBest.time)}（${escBest.date}）` : "暂无记录"}</td>
        <td class="lb-top">${esc.map((r) => formatTimePrecise(r.time)).join(" · ") || "—"}</td></tr>
      </table>
      <div class="row"><button class="btn" id="lb-back" type="button">← 回主菜单</button></div>
    </div>`);
  document.getElementById("lb-back")?.addEventListener("click", showMenu);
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
        <tr><td>逃亡模式</td><td>苦瓜汁从底部涨潮追赶，碰到潮面重开；两人逃到顶部双门通关，收集物可选</td></tr>
        <tr><td>爱心钻石关</td><td>特殊关藏一颗爱心钻石，任意一只熊拿到才解锁出口双门</td></tr>
        <tr><td>每日一关</td><td>按日期选一关，同日固定跨日换；通关用时进本地速通榜（每关前 5 名）</td></tr>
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
  if (inLab) {
    // 测试沙盒关通关不写存档，只给再测一次/回主菜单
    showOverlay(`
    <div class="card">
      <h2>🧪 沙盒关测试通过</h2>
      <p class="story">${state.level.name} · 死亡 ${state.deaths} 次 · 用时 ${formatTime(state.time)}<br>
      ${versionLabel()}${enabledFeatures.size ? ` · 已开实验功能：${[...enabledFeatures].join(", ")}` : ""}</p>
      <div class="row">
        <button class="btn primary" id="lab-again-btn" type="button">再测一次</button>
        <button class="btn orange" id="lab-menu-btn" type="button">回主菜单</button>
      </div>
    </div>`);
    document.getElementById("lab-again-btn")?.addEventListener("click", loadLabLevel);
    document.getElementById("lab-menu-btn")?.addEventListener("click", showMenu);
    return;
  }
  if (inEscape) {
    const collectedE = state.collectibles.filter((c) => c.collected).length;
    const escResult = recordTime(save, "escape", state.time);
    persistSave(save);
    showOverlay(`
    <div class="card">
      <h2>🌊 逃出生天啦！</h2>
      <canvas id="win-bears" width="320" height="140" aria-label="一二和布布贴贴"></canvas>
      <p class="story">苦瓜汁涨潮没追上你们，贴贴庆祝一下 ♥<br>
      收集好吃的 ${collectedE}/${state.collectibles.length} · 死亡 ${state.deaths} 次<br>
      用时 ${formatTimePrecise(state.time)} · 最佳 ${formatTimePrecise(escResult.best)}${escResult.isBest ? " · 🎉 刷新最佳纪录！" : ""}</p>
      <div class="row">
        <button class="btn primary" id="escape-again-btn" type="button">再逃一次</button>
        <button class="btn orange" id="escape-menu-btn" type="button">回主菜单</button>
      </div>
    </div>`);
    drawPortraits("win-bears", 126, 134);
    document.getElementById("escape-again-btn")?.addEventListener("click", loadEscapeLevel);
    document.getElementById("escape-menu-btn")?.addEventListener("click", showMenu);
    return;
  }
  const collected = state.collectibles.filter((c) => c.collected).length;
  const rating = settlementRating(state);
  const newly = recordWin(
    save, levelIndex, rating, state.time, collected,
    state.collectibles.length, state.deaths, LEVELS.length,
  );
  const timeResult = recordTime(save, String(levelIndex), state.time);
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
      糖葫芦 ${tanghulu} · 大鸡腿 ${drumstick} · 死亡 ${state.deaths} 次<br>
      ${inDaily ? `📅 每日一关 ${dateKey()} · ` : ""}用时 ${formatTimePrecise(state.time)} · 本关最佳 ${formatTimePrecise(timeResult.best)}${timeResult.isBest ? " · 🎉 刷新最佳纪录！" : timeResult.rank >= 0 ? ` · 速通榜第 ${timeResult.rank + 1} 名` : ""}</p>
      ${state.level.heartDiamond ? `<p class="story diamond-line">💎♥ 爱心钻石已拿到${state.diamondBy ? `（${state.diamondBy === "yier" ? "一二" : "布布"}找到的）` : ""}，双门解锁成功！</p>` : ""}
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
  inLab = false;
  inEscape = false;
  inDaily = false;
  levelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
  state = createGame(applyFeatureFlags(LEVELS[levelIndex]!, enabledFeatures));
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

/** 进入测试沙盒关（?lab=1 直达）：不进选关地图，通关不写存档进度。 */
function loadLabLevel(): void {
  if (!devMode) return;
  inLab = true;
  inEscape = false;
  state = createGame(applyFeatureFlags(LAB_LEVEL, enabledFeatures));
  lastCollectKey = "";
  winShown = false;
  paused = false;
  started = true;
  screen = "game";
  hideOverlay();
  toast(`🧪 测试沙盒关 · ${versionLabel()}${enabledFeatures.size ? ` · 已开：${[...enabledFeatures].join(", ")}` : ""}`);
}

/** 每日一关：按日期种子从 12 关池选一关，同日固定、跨日变化。 */
function loadDailyLevel(): void {
  const idx = dailyLevelIndex(new Date(), LEVELS.length);
  loadLevel(idx);
  inDaily = true;
  toast(`📅 每日一关 ${dateKey()} · ${LEVELS[idx]!.name}，计时开始！`);
}

/** 逃亡模式：v0.3.0 正式内容，主菜单直达，stable 构建同样可玩，不走实验开关过滤。 */
function loadEscapeLevel(): void {
  inLab = false;
  inEscape = true;
  state = createGame(ESCAPE_LEVEL);
  lastCollectKey = "";
  winShown = false;
  paused = false;
  started = true;
  screen = "game";
  hideOverlay();
  stageEl.querySelector(".level-banner")?.remove();
  const banner = document.createElement("div");
  banner.className = "level-banner";
  banner.innerHTML = `<div class="banner-name">🌊 苦瓜汁涨潮大逃亡</div>
    <div class="banner-sub">潮水马上追上来啦，快往顶部双门跑！</div>`;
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
restartBtn.addEventListener("click", () => (inLab ? loadLabLevel() : inEscape ? loadEscapeLevel() : loadLevel(levelIndex)));
pauseBtn.addEventListener("click", togglePause);
menuBtn.addEventListener("click", showMenu);

window.addEventListener("keydown", (e) => {
  if (isGameKey(e.code)) e.preventDefault();
  if (e.code === "Enter" && screen === "menu") loadLevel(Math.min(save.unlocked - 1, LEVELS.length - 1));
  else if (e.code === "KeyR" && started) (inLab ? loadLabLevel() : inEscape ? loadEscapeLevel() : loadLevel(levelIndex));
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
if (params.get("escape") === "1") {
  loadEscapeLevel();
  if (params.get("demo")) {
    // 截图验收摆位：两只熊在中层平台，潮面已涨到下层（?escape=1&demo=1）
    state.players.yier.x = 430; state.players.yier.y = 436 - 38;
    state.players.bubu.x = 510; state.players.bubu.y = 436 - 42;
    state.tideY = 512;
    state.escapeElapsed = 10;
  }
} else if (params.get("lab") === "1" && devMode) {
  loadLabLevel();
} else if (forcedLevel !== null) {
  loadLevel(Number(forcedLevel) - 1);
} else if (forcedScreen === "menu") showMenu();
else if (forcedScreen === "map") showMap();
else if (forcedScreen === "help") showHelp();
else if (forcedScreen === "wardrobe") {
  if (params.get("demo")) { save.outfits = { yier: "straw", bubu: "scarf" }; }
  showWardrobe();
} else if (forcedScreen === "achievements") showAchievements();
else if (forcedScreen === "changelog") showChangelog();
else if (forcedScreen === "leaderboard") showLeaderboard();
else if (forcedScreen === "daily") loadDailyLevel();
else showLoading();

/* App 自动更新：仅 Tauri 桌面版启动后静默检查，有新版才弹窗；
   网页版 / 测试环境 HTML 直接跳过不报错（见 src/updater.ts） */
window.setTimeout(() => void checkUpdateOnStartup(), 2500);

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
  const tideHint = inEscape ? ` · 🌊 潮面 ${Math.max(0, Math.round(state.tideY))}` : "";
  const diamondHint = state.level.heartDiamond ? (state.diamondCollected ? " · 💎♥ 已拿到" : " · 💎♥ 未拿到，双门锁定") : "";
  statusEl.textContent =
    `${inLab ? "🧪 " : ""}${state.level.name} · 🍡 ${tanghulu} · 🍗 ${drumstick} · 死亡 ${state.deaths} 次 · ⏱ ${formatTime(state.time)}${tideHint}${diamondHint}${deathHint}`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
