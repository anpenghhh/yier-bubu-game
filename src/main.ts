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
import "./style.css";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const statusEl = document.getElementById("status")!;
const overlayEl = document.getElementById("overlay")!;
const restartBtn = document.getElementById("restart") as HTMLButtonElement;
const pauseBtn = document.getElementById("pause") as HTMLButtonElement;
const levelSelectEl = document.getElementById("level-select")!;

let levelIndex = 0;
let state: GameState = createGame(LEVELS[levelIndex]);
let started = false;
let paused = false;
let lastCollectKey = "";
let winShown = false;
const pressed = new Set<string>();

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function showOverlay(html: string): void {
  overlayEl.innerHTML = html;
  overlayEl.hidden = false;
}

function hideOverlay(): void {
  overlayEl.hidden = true;
  overlayEl.innerHTML = "";
}

function showStart(): void {
  showOverlay(`
    <div class="card">
      <h2>一二布布闯关游戏</h2>
      <canvas id="portraits" width="340" height="150" aria-label="一二和布布"></canvas>
      <p class="story">熊熊村的糖果森林里，一二和布布要一起回家吃好吃的。<br>
      牛奶池只有一二能进，蜂蜜池只有布布能进，苦瓜汁池谁都不能碰。<br>
      踩按钮、坐跷跷板，两个人贴贴配合才能过关哦。</p>
      <p class="keys"><b class="yier">一二</b> A/D 移动 · W 跳&emsp;<b class="bubu">布布</b> ←/→ 移动 · ↑ 跳</p>
      <button class="primary" id="start-btn" type="button">开始闯关</button>
      <p class="tiny">同键盘双人合作，也可以一个人轮流操作两只熊熊</p>
    </div>`);
  const portraits = document.getElementById("portraits") as HTMLCanvasElement | null;
  const pctx = portraits?.getContext("2d");
  if (pctx) {
    drawCharacterPortrait(pctx, "yier", 105, 142, 132);
    drawCharacterPortrait(pctx, "bubu", 238, 142, 142);
  }
  document.getElementById("start-btn")?.addEventListener("click", startGame);
}

function showPause(): void {
  showOverlay(`
    <div class="card">
      <h2>休息一下</h2>
      <p class="story">一二在喝奶茶，布布在啃鸡腿……</p>
      <button class="primary" id="resume-btn" type="button">继续闯关</button>
    </div>`);
  document.getElementById("resume-btn")?.addEventListener("click", togglePause);
}

function showWin(): void {
  const tanghulu = `${collectedCount(state, "milk")}/${totalCollectibles(state, "milk")}`;
  const drumstick = `${collectedCount(state, "honey")}/${totalCollectibles(state, "honey")}`;
  const hearts = "♥".repeat(settlementRating(state)) + "♡".repeat(3 - settlementRating(state));
  const hasNext = levelIndex < LEVELS.length - 1;
  showOverlay(`
    <div class="card">
      <h2>♥ 一起回家贴贴啦！ ♥</h2>
      <p class="hearts">${hearts}</p>
      <p class="story">${state.level.name} 通关<br>
      糖葫芦 ${tanghulu} · 大鸡腿 ${drumstick} · 死亡 ${state.deaths} 次 · 用时 ${formatTime(state.time)}</p>
      <div class="row">
        ${hasNext ? `<button class="primary" id="next-btn" type="button">下一关</button>` : ""}
        <button class="${hasNext ? "" : "primary"}" id="again-btn" type="button">再来一局</button>
      </div>
    </div>`);
  document.getElementById("next-btn")?.addEventListener("click", () => loadLevel(levelIndex + 1));
  document.getElementById("again-btn")?.addEventListener("click", () => loadLevel(levelIndex));
}

function loadLevel(index: number): void {
  levelIndex = index;
  state = createGame(LEVELS[levelIndex]);
  lastCollectKey = "";
  winShown = false;
  paused = false;
  started = true;
  hideOverlay();
  renderLevelSelect();
}

function startGame(): void {
  started = true;
  paused = false;
  hideOverlay();
}

function togglePause(): void {
  if (!started || state.won) return;
  paused = !paused;
  if (paused) showPause();
  else hideOverlay();
}

function renderLevelSelect(): void {
  levelSelectEl.innerHTML = "";
  LEVELS.forEach((level, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `第${i + 1}关`;
    btn.title = level.name;
    btn.className = i === levelIndex ? "level-btn active" : "level-btn";
    btn.addEventListener("click", () => loadLevel(i));
    levelSelectEl.appendChild(btn);
  });
}

restartBtn.addEventListener("click", () => loadLevel(levelIndex));
pauseBtn.addEventListener("click", togglePause);

window.addEventListener("keydown", (e) => {
  if (isGameKey(e.code)) e.preventDefault();
  if (e.code === "Enter" && !started) startGame();
  else if (e.code === "KeyR" && started) loadLevel(levelIndex);
  else if (e.code === "KeyP" || e.code === "Escape") togglePause();
  pressed.add(e.code);
});
window.addEventListener("keyup", (e) => pressed.delete(e.code));
window.addEventListener("blur", () => pressed.clear());

renderLevelSelect();
showStart();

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
    if (state.won && !winShown) {
      winShown = true;
      showWin();
    }
  } else {
    state.time += frameDt; // 覆盖层下保持呼吸/漂移动画
  }
  render(ctx, state);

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
    `${state.level.name} · 糖葫芦 ${tanghulu} · 大鸡腿 ${drumstick} · 死亡 ${state.deaths} 次 · ${formatTime(state.time)}${deathHint}`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
