import { CHARACTERS, STAGE, fighterDef, movePhase } from "./game.js";

const W = STAGE.width;
const H = 450;

/** @param {CanvasRenderingContext2D} c @param {ReturnType<import("./game.js").createMatch>} match @param {Record<string, HTMLImageElement>} sprites @param {number} flash */
export function drawFrame(c, match, sprites, flash = 0) {
  c.clearRect(0, 0, W, H);
  drawBackground(c, match);
  drawArcade(c, match);
  for (const f of match.fighters) drawFighter(c, f, sprites);
  for (const e of match.effects) drawEffect(c, e);
  drawHud(c, match);
  if (match.phase === "intro") drawBanner(c, match.introText, "#ffbf46");
  if (match.phase === "roundEnd") drawBanner(c, match.message, "#7bdff2");
  if (match.phase === "matchEnd") drawBanner(c, match.message, match.wins.player >= 2 ? "#2fb879" : "#d64d66");
  if (flash > 0) {
    c.fillStyle = `rgba(255,255,255,${flash * 0.04})`;
    c.fillRect(0, 0, W, H);
  }
}

function drawBackground(c, match) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1a1033");
  g.addColorStop(0.55, "#4a1942");
  g.addColorStop(1, "#ff4fb822");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  for (let x = 0; x < W; x += 95) {
    c.fillStyle = "#f7b73318";
    c.fillRect(x, 70, 70, 250);
    c.fillStyle = "#ff4fb8";
    c.fillRect(x + 10, 90, 48, 8);
    c.fillStyle = "#ffd16655";
    c.fillRect(x + 18, 98, 8, 220);
  }

  c.fillStyle = "#30202d";
  c.fillRect(0, STAGE.ground, W, H - STAGE.ground);
  c.fillStyle = "#ff4fb833";
  c.fillRect(0, STAGE.ground, W, 6);

  c.fillStyle = "#ffffff99";
  c.font = "bold 18px system-ui,sans-serif";
  c.fillText(match.stageName || "騎樓擂台", 20, 28);
}

function drawArcade(c, match) {
  if (match.mode !== "arcade") return;
  c.fillStyle = "#ffffffbb";
  c.font = "14px system-ui,sans-serif";
  c.fillText(`STAGE ${match.stageIndex + 1}/${3}`, W - 120, 28);
}

function drawFighter(c, f, sprites) {
  const def = fighterDef(f);
  const pack = sprites[f.charId] || {};
  let pose = "idle";
  if (f.state === "walk") pose = f.stateFrame % 16 < 8 ? "walk0" : "walk1";
  else if (f.state === "jump" || f.state === "fall") pose = "jump";
  else if (f.state === "punch") pose = "punch";
  else if (f.state === "kick") pose = "kick";
  else if (f.state === "special") pose = "kick";
  else if (f.state === "hitstun") pose = "hurt";
  else if (f.state === "knockdown" || f.state === "getup") pose = "down";
  else if (f.state === "block") pose = "idle";

  const img = pack[pose] || pack.idle;
  const scale = 0.55;
  const iw = (img?.width || 80) * scale;
  const ih = (img?.height || 120) * scale;
  const x = f.x;
  const y = f.y;

  c.save();
  c.translate(x, y);
  c.scale(f.facing, 1);
  if (img?.complete) {
    c.drawImage(img, -iw / 2, -ih + 8, iw, ih);
  } else {
    c.fillStyle = def.tint;
    c.fillRect(-def.width / 2, -def.height, def.width, def.height);
    c.beginPath();
    c.arc(0, -def.height - 8, 14, 0, Math.PI * 2);
    c.fill();
  }

  if (["punch", "kick", "special"].includes(f.state) && movePhase(f) === "active") {
    c.strokeStyle = f.state === "special" ? "#ffe066" : "#ffffffaa";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(30, -50, 20 + (f.state === "special" ? 10 : 0), 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawEffect(c, e) {
  const alpha = e.life / 14;
  c.save();
  c.globalAlpha = alpha;
  if (e.kind === "hit") {
    c.fillStyle = "#ffe066";
    c.font = `bold ${18 + e.power / 2}px system-ui`;
    c.fillText(`-${e.power}`, e.x - 12, e.y);
  } else {
    c.strokeStyle = "#7bdff2";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(e.x, e.y, 22, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawHud(c, match) {
  const [p, f] = match.fighters;
  bar(c, 40, 42, 280, 22, p.hp / p.maxHp, "#4ef0b7");
  bar(c, 480, 42, 280, 22, f.hp / f.maxHp, "#ff4b73");
  bar(c, 40, 68, 180, 10, p.energy / 100, "#ffd166");

  c.fillStyle = "#fff";
  c.font = "bold 18px system-ui,sans-serif";
  c.textAlign = "left";
  c.fillText(`${p.name}`, 40, 36);
  c.textAlign = "right";
  c.fillText(`${f.name}`, 760, 36);
  c.textAlign = "left";

  c.font = "bold 28px system-ui,sans-serif";
  c.fillText(String(Math.ceil(match.timer)), W / 2 - 14, 52);
  c.font = "16px system-ui,sans-serif";
  c.fillText(`${match.wins.player} - ${match.wins.foe}`, W / 2 - 22, 72);
}

function bar(c, x, y, w, h, ratio, color) {
  c.fillStyle = "#08111dcc";
  c.fillRect(x, y, w, h);
  c.fillStyle = color;
  c.fillRect(x + 3, y + 3, (w - 6) * Math.max(0, Math.min(1, ratio)), h - 6);
}

function drawBanner(c, text, color) {
  c.fillStyle = "#00000088";
  c.fillRect(0, H / 2 - 36, W, 72);
  c.fillStyle = color;
  c.font = "bold 26px system-ui,sans-serif";
  c.textAlign = "center";
  c.fillText(text, W / 2, H / 2 + 8);
  c.textAlign = "left";
}

/** Load sprite packs for all characters. */
export function loadSprites() {
  const ids = ["jie", "mei", "qiang"];
  const poses = ["idle", "walk0", "walk1", "jump", "punch", "kick", "hurt", "down"];
  /** @type {Record<string, Record<string, HTMLImageElement>>} */
  const out = {};
  for (const id of ids) {
    out[id] = {};
    for (const pose of poses) {
      out[id][pose] = Object.assign(new Image(), { src: `./assets/sprites/${id}/${pose}.png` });
    }
  }
  return out;
}

export function renderToCanvas(match, sprites) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");
  const scale = Math.min(640 / W, 480 / H);
  ctx.scale(scale, scale);
  drawFrame(ctx, match, sprites, 0);
  return canvas;
}
