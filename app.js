import { createGame, applyAction, getLegalActions, step, summarize, getOutcome, W, H, GROUND } from "./game.js";
import { GameAudio } from "./audio.js";
import { loadProgress, saveProgress } from "./persist.js";

const canvas = document.querySelector("#stage");
const ctx = canvas.getContext("2d");
const audio = new GameAudio();
const heroImg = Object.assign(new Image(), { src: "./assets/images/hero.png" });
const attackImg = Object.assign(new Image(), { src: "./assets/images/hero-attack.png" });
const rivalImg = Object.assign(new Image(), { src: "./assets/images/rival.png" });

let state = createGame({ mode: "versus" });
let progress = {};
const input = { left: false, right: false, punch: false, kick: false, block: false, special: false };
const tap = { punch: false, kick: false, block: false, special: false };

const $ = (s) => document.querySelector(s);

function bindHold(el, key) {
  const on = () => {
    input[key] = true;
  };
  const off = () => {
    input[key] = false;
  };
  el.addEventListener("pointerdown", (e) => {
    el.setPointerCapture(e.pointerId);
    on();
  });
  el.addEventListener("pointerup", off);
  el.addEventListener("pointercancel", off);
  el.addEventListener("pointerleave", off);
}

function bindTap(el, key) {
  el.addEventListener("pointerdown", () => {
    tap[key] = true;
    audio.play(key === "special" ? "hit" : "click");
  });
}

bindHold($("#btn-left"), "left");
bindHold($("#btn-right"), "right");
bindTap($("#btn-punch"), "punch");
bindTap($("#btn-kick"), "kick");
bindTap($("#btn-block"), "block");
bindTap($("#btn-special"), "special");

addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a") input.left = true;
  if (e.key === "ArrowRight" || e.key === "d") input.right = true;
  if (e.key === "j") tap.punch = true;
  if (e.key === "k") tap.kick = true;
  if (e.key === "l") tap.block = true;
  if (e.key === "i" || e.key === " ") tap.special = true;
});
addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a") input.left = false;
  if (e.key === "ArrowRight" || e.key === "d") input.right = false;
});

function frameInput() {
  const use = {
    left: input.left,
    right: input.right,
    punch: tap.punch,
    kick: tap.kick,
    block: tap.block,
    special: tap.special,
  };
  tap.punch = tap.kick = tap.block = tap.special = false;
  return use;
}

function drawFighter(f, img, attack) {
  const sprite = f.action && f.action !== "block" && attack.complete ? attack : img;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (sprite.complete) ctx.drawImage(sprite, -36, -96, 72, 96);
  else {
    ctx.fillStyle = f === state.you ? "#71ddff" : "#ff6d7f";
    ctx.fillRect(-20, -70, 40, 70);
  }
  if (f.guard) {
    ctx.strokeStyle = "#fff3a0";
    ctx.lineWidth = 3;
    ctx.strokeRect(-28, -80, 56, 80);
  }
  ctx.restore();
}

function draw() {
  // alley bg
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1a0a28");
  g.addColorStop(1, "#3a1840");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // lanterns
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = "#ffb703cc";
    ctx.beginPath();
    ctx.ellipse(40 + i * 80, 36, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#2a2030";
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#ffffff14";
  for (let x = 0; x < W; x += 24) ctx.fillRect(x, GROUND, 12, 4);

  if (state.flash > 0) {
    ctx.fillStyle = "#ffffff33";
    ctx.fillRect(0, 0, W, H);
  }

  drawFighter(state.you, heroImg, attackImg);
  drawFighter(state.foe, rivalImg, rivalImg);

  // HUD bars
  const drawBar = (x, y, w, ratio, color) => {
    ctx.fillStyle = "#0008";
    ctx.fillRect(x, y, w, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * ratio, 12);
  };
  drawBar(16, 16, 180, state.you.hp / state.you.maxHp, "#80ed99");
  drawBar(16, 32, 180, state.you.meter / 100, "#4cc9f0");
  drawBar(W - 196, 16, 180, state.foe.hp / state.foe.maxHp, "#ff6d7f");
  drawBar(W - 196, 32, 180, state.foe.meter / 100, "#c77dff");
  ctx.fillStyle = "#ffe8a3";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(Math.ceil(state.time)), W / 2, 28);
  ctx.font = "12px sans-serif";
  ctx.fillText(`${state.you.wins} — 第${state.round}局 — ${state.foe.wins}`, W / 2, 48);

  const view = summarize(state);
  $("#msg").textContent = view.msg;
  $("#badge").textContent = view.outcome === "playing" ? "對戰中" : view.outcome === "won" ? "勝利" : "結束";
  $("#hud").textContent = `阿傑 ${view.youHp}HP · 阿強 ${view.foeHp}HP`;
  const acts = getLegalActions(state);
  $("#btn-special").disabled = !acts.includes("special") && state.outcome === "playing";
}

async function persistIfDone() {
  const o = getOutcome(state);
  if (o === "playing") return;
  progress.wins = (progress.wins || 0) + (o === "won" ? 1 : 0);
  progress.best = Math.max(progress.best || 0, state.you.wins);
  $("#best").textContent = String(progress.wins || 0);
  await saveProgress(progress);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(2.5, (now - last) / 16.667);
  last = now;
  if (!$("#game").hidden && getOutcome(state) === "playing") {
    const before = state.foe.hp + state.you.hp;
    step(state, frameInput(), dt);
    if (state.foe.hp + state.you.hp < before) audio.play("hit");
    void persistIfDone();
  }
  draw();
  requestAnimationFrame(loop);
}

async function boot() {
  progress = await loadProgress();
  $("#best").textContent = String(progress.wins || 0);
  $("#sound").addEventListener("click", async () => {
    const on = $("#sound").getAttribute("aria-pressed") !== "true";
    $("#sound").setAttribute("aria-pressed", String(on));
    $("#sound").textContent = on ? "♪ 音樂開" : "♪ 靜音";
    audio.setEnabled(on);
    if (on) await audio.start();
  });
  $("#start-versus").addEventListener("click", async () => {
    await audio.start();
    audio.play("ok");
    state = createGame({ mode: "versus", seed: Date.now() % 9999 });
    $("#lobby").hidden = true;
    $("#game").hidden = false;
  });
  $("#start-train").addEventListener("click", async () => {
    await audio.start();
    audio.play("ok");
    state = createGame({ mode: "training", seed: Date.now() % 9999 });
    $("#lobby").hidden = true;
    $("#game").hidden = false;
  });
  $("#again").addEventListener("click", () => {
    audio.play("ok");
    state = createGame({ mode: state.mode, seed: Date.now() % 9999 });
  });
  requestAnimationFrame(loop);
}

boot();
