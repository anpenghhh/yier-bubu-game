import { FIXED_DT } from "./constants";
import {
  collectedCount,
  createGame,
  stepGame,
  totalCollectibles,
  type GameState,
} from "./game";
import { inputFor, isGameKey } from "./input";
import { render } from "./render";
import "./style.css";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const statusEl = document.getElementById("status")!;
const bannerEl = document.getElementById("banner")!;
const restartBtn = document.getElementById("restart") as HTMLButtonElement;

let state: GameState = createGame();
let lastCollectKey = "";
const pressed = new Set<string>();

function restart(): void {
  state = createGame();
  bannerEl.hidden = true;
}

restartBtn.addEventListener("click", restart);

window.addEventListener("keydown", (e) => {
  if (isGameKey(e.code)) e.preventDefault();
  if (e.code === "KeyR") restart();
  pressed.add(e.code);
});
window.addEventListener("keyup", (e) => pressed.delete(e.code));
window.addEventListener("blur", () => pressed.clear());

let last = performance.now();
let acc = 0;

function frame(now: number): void {
  acc += Math.min((now - last) / 1000, 0.1);
  last = now;
  const inputs = {
    yier: inputFor("yier", pressed),
    bubu: inputFor("bubu", pressed),
  };
  while (acc >= FIXED_DT) {
    stepGame(state, inputs, FIXED_DT);
    acc -= FIXED_DT;
  }
  render(ctx, state);
  const tanghulu = `${collectedCount(state, "milk")}/${totalCollectibles(state, "milk")}`;
  const drumstick = `${collectedCount(state, "honey")}/${totalCollectibles(state, "honey")}`;
  const deathHint = state.deathTimer > 0 && state.deathMessage ? ` · ${state.deathMessage}` : "";
  const collectKey = `${tanghulu}|${drumstick}`;
  if (collectKey !== lastCollectKey) {
    if (lastCollectKey !== "") {
      statusEl.classList.remove("pop");
      void statusEl.offsetWidth;
      statusEl.classList.add("pop");
    }
    lastCollectKey = collectKey;
  }
  statusEl.textContent = `${state.level.name} · 糖葫芦 ${tanghulu} · 大鸡腿 ${drumstick} · 死亡 ${state.deaths} 次${deathHint}`;
  if (state.won && bannerEl.hidden) {
    bannerEl.innerHTML = `♥ 一起回家贴贴啦！ ♥<small>糖葫芦 ${tanghulu} · 大鸡腿 ${drumstick} · 死亡 ${state.deaths} 次<br>按 R 再来一局</small>`;
    bannerEl.hidden = false;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
