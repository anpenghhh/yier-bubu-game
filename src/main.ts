import { FIXED_DT } from "./constants";
import { createGame, stepGame, type GameState } from "./game";
import { inputFor, isGameKey } from "./input";
import { render } from "./render";
import "./style.css";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const statusEl = document.getElementById("status")!;
const bannerEl = document.getElementById("banner")!;
const restartBtn = document.getElementById("restart") as HTMLButtonElement;

let state: GameState = createGame();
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
  statusEl.textContent = "双人同键盘合作：一二用 WASD，布布用方向键";
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
