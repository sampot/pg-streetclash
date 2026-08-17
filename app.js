import {
  advanceArcade,
  createMatch,
  getOutcome,
  mergeProgress,
  stepMatch,
  summarize,
} from "./game.js";
import { GameAudio } from "./audio.js";
import { loadProgress, saveProgress } from "./persist.js";
import {
  clearEdges,
  createInput,
  handleKey,
  mountTouchControls,
  resetInput,
  toPlayerCommand,
} from "./input.js";
import { drawFrame, loadSprites } from "./render.js";

await window.PG.ready;

const $ = (sel) => document.querySelector(sel);
const canvas = $("#stage");
const ctx = canvas.getContext("2d");
const audio = new GameAudio();
const input = createInput();
const sprites = loadSprites();

let progress = await loadProgress(window.PG.kv);
let match = null;
let flash = 0;
let lastHp = [100, 100];
let suspended = false;
let rafId = 0;
let running = false;

function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  window.clearTimeout(showToast.t);
  showToast.t = window.setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.round(rect.width * dpr);
  const h = Math.round(rect.width * (450 / 800) * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function updateHud() {
  if (!match) return;
  const v = summarize(match);
  $("#hud").textContent = `回合 ${v.round} · ${v.score} · 氣 ${v.energy} · HP ${v.playerHp}/${v.foeHp}`;
  $("#message").textContent = v.message || "";
  const outcome = getOutcome(match);
  $("#badge").textContent =
    outcome === "playing" ? "進行中" : outcome === "won" || outcome === "stageClear" ? "勝利" : "敗北";
  $("#badge").dataset.outcome = outcome;
}

function renderOverlay() {
  const panel = $("#end-panel");
  if (!match || getOutcome(match) === "playing") {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  const outcome = getOutcome(match);
  const title = outcome === "won" ? "擂台制霸！" : outcome === "stageClear" ? "關卡突破！" : "敗北";
  $("#end-title").textContent = title;
  $("#end-body").textContent = summarize(match).message || summarize(match).score;
  $("#btn-next").hidden = outcome !== "stageClear";
  $("#btn-retry").hidden = false;
}

function begin() {
  const mode = $("#mode").value;
  const player = $("#character").value;
  match = createMatch({ mode, player, seed: Date.now() % 100000 });
  lastHp = [100, 100];
  $("#lobby").hidden = true;
  $("#game").hidden = false;
  running = true;
  audio.start();
  audio.play("ok");
  updateHud();
  renderOverlay();
}

function retry() {
  begin();
}

async function nextStage() {
  match = advanceArcade(match);
  match = resetRound(match);
  renderOverlay();
  updateHud();
}

async function finishMatch() {
  progress = mergeProgress(progress, match);
  try {
    await saveProgress(window.PG.kv, progress);
  } catch {
    showToast("進度同步失敗，仍可繼續玩");
  }
  $("#best").textContent = String(progress.best || 0);
}

function tickFrame() {
  if (!running || !match || suspended) return;

  const cmd = toPlayerCommand(input);
  const prev = summarize(match);
  match = stepMatch(match, cmd);
  clearEdges(input);

  const v = summarize(match);
  for (let i = 0; i < 2; i += 1) {
    if (match.fighters[i].hp < lastHp[i]) {
      flash = 8;
      const blocked = match.effects.some((e) => e.kind === "block");
      audio.playHit(blocked, match.fighters[i].hp < lastHp[i] - 15);
    }
    lastHp[i] = match.fighters[i].hp;
  }

  if (v.message !== prev.message && match.phase === "fighting") {
    /* subtle feedback only */
  }

  if (getOutcome(match) !== "playing" && match.phase === "matchEnd") {
    void finishMatch();
  }

  resize();
  const rect = canvas.getBoundingClientRect();
  const scale = rect.width / 800;
  ctx.save();
  ctx.scale(scale, scale);
  drawFrame(ctx, match, sprites, flash);
  ctx.restore();
  if (flash > 0) flash -= 1;
  updateHud();
  renderOverlay();
}

function loop() {
  tickFrame();
  rafId = requestAnimationFrame(loop);
}

function suspend() {
  suspended = true;
  resetInput(input);
  audio.pause();
}

function resume() {
  suspended = false;
  resetInput(input);
  audio.resume();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") suspend();
  else resume();
});
window.addEventListener("pagehide", suspend);

document.addEventListener("keydown", (e) => handleKey(input, e, "down"));
document.addEventListener("keyup", (e) => handleKey(input, e, "up"));

$("#start").addEventListener("click", begin);
$("#btn-retry").addEventListener("click", retry);
$("#btn-next").addEventListener("click", () => void nextStage());
$("#btn-lobby").addEventListener("click", () => {
  running = false;
  match = null;
  $("#game").hidden = true;
  $("#lobby").hidden = false;
  $("#end-panel").hidden = true;
});
$("#sound").addEventListener("click", () => {
  audio.setEnabled(!audio.enabled);
  $("#sound").textContent = audio.enabled ? "♪ 音樂開" : "♩ 靜音";
  $("#sound").setAttribute("aria-pressed", String(audio.enabled));
});

mountTouchControls($("#touch-root"), input);
$("#best").textContent = String(progress.best || 0);
window.addEventListener("resize", resize);
loop();
