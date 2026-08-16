/** pg-streetclash — 騎樓格鬥誌：側視即時格鬥（純邏輯） */

export const W = 480;
export const H = 270;
export const GROUND = 220;

const MOVES = {
  punch: { frames: 14, hit: 6, dmg: 8, range: 8, meterCost: 0, meterGain: 12, stun: 0 },
  kick: { frames: 18, hit: 9, dmg: 12, range: 14, meterCost: 0, meterGain: 10, stun: 0 },
  special: { frames: 26, hit: 12, dmg: 22, range: 22, meterCost: 40, meterGain: 0, stun: 0 },
  block: { frames: 20, hit: -1, dmg: 0, range: 0, meterCost: 0, stun: 0 },
};

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function fighter(name, x, facing) {
  return {
    name,
    x,
    y: GROUND,
    facing,
    hp: 100,
    maxHp: 100,
    meter: 0,
    action: null,
    frame: 0,
    stun: 0,
    guard: false,
    hitThisMove: false,
    wins: 0,
  };
}

export function createGame({ mode = "versus", seed = 1 } = {}) {
  return {
    mode,
    seed,
    round: 1,
    maxRounds: 3,
    outcome: "playing",
    message: mode === "training" ? "修練場：練習招式" : "三局兩勝！",
    you: fighter("亭仔腳阿傑", 120, 1),
    foe: fighter("騎樓阿強", 360, -1),
    time: 99,
    tick: 0,
    flash: 0,
  };
}

export function getLegalActions(state) {
  if (state.outcome !== "playing") return [];
  const you = state.you;
  if (you.stun > 0 || you.action) return [];
  const acts = ["punch", "kick", "block"];
  if (you.meter >= MOVES.special.meterCost) acts.push("special");
  return acts;
}

function startMove(f, kind) {
  const move = MOVES[kind];
  if (!move) return false;
  if (f.meter < move.meterCost) return false;
  f.meter -= move.meterCost;
  f.action = kind;
  f.frame = 0;
  f.hitThisMove = false;
  f.guard = kind === "block";
  return true;
}

export function applyAction(state, action) {
  if (state.outcome !== "playing") return state;
  const next = structuredClone(state);
  if (!startMove(next.you, action)) {
    next.message = action === "special" ? "奧義槽不足" : "無法出招";
    return next;
  }
  next.message =
    action === "punch" ? "直拳！" : action === "kick" ? "低踢！" : action === "special" ? "霓虹奧義！" : "架勢！";
  return next;
}

function tryStartYou(state, action) {
  if (!startMove(state.you, action)) return false;
  state.message =
    action === "punch" ? "直拳！" : action === "kick" ? "低踢！" : action === "special" ? "霓虹奧義！" : "架勢！";
  return true;
}

function aiThink(state) {
  const foe = state.foe;
  if (foe.stun > 0 || foe.action) return;
  const dist = Math.abs(state.you.x - foe.x);
  const r = Math.random();
  if (state.you.action && state.you.action !== "block" && r < 0.45) startMove(foe, "block");
  else if (dist > 90) foe.x += foe.facing * 2.2;
  else if (foe.meter >= 40 && r < 0.25) startMove(foe, "special");
  else if (r < 0.35) startMove(foe, "punch");
  else if (r < 0.55) startMove(foe, "kick");
  else if (r < 0.7) startMove(foe, "block");
  else foe.x += (Math.random() < 0.5 ? -1 : 1) * 2;
}

function tryHit(attacker, defender) {
  const move = MOVES[attacker.action];
  if (!move || move.hit < 0 || attacker.hitThisMove) return 0;
  if (attacker.frame !== move.hit) return 0;
  const dist = Math.abs(attacker.x - defender.x);
  if (dist > move.range + 8) return 0;
  attacker.hitThisMove = true;
  if (defender.guard && attacker.action !== "special") {
    defender.meter = clamp(defender.meter + 6, 0, 100);
    return Math.max(1, Math.floor(move.dmg * 0.2));
  }
  defender.stun = Math.max(defender.stun, move.stun || 8);
  defender.action = null;
  defender.guard = false;
  attacker.meter = clamp(attacker.meter + move.meterGain, 0, 100);
  return move.dmg;
}

function advanceFighter(f) {
  if (f.stun > 0) {
    f.stun -= 1;
    f.guard = false;
    return;
  }
  if (!f.action) return;
  const move = MOVES[f.action];
  f.frame += 1;
  if (f.frame >= move.frames) {
    f.action = null;
    f.frame = 0;
    f.guard = false;
    f.hitThisMove = false;
  }
}

function endRound(state, winner) {
  winner.wins += 1;
  if (winner.wins >= 2 && state.mode !== "training") {
    state.outcome = winner === state.you ? "won" : "lost";
    state.message = state.outcome === "won" ? "街頭冠軍！" : "敗北…再修練。";
    return;
  }
  if (state.mode === "training") {
    state.you.hp = state.you.maxHp;
    state.foe.hp = state.foe.maxHp;
    state.message = "修練繼續";
    return;
  }
  state.round += 1;
  state.you.hp = state.you.maxHp;
  state.foe.hp = state.foe.maxHp;
  state.you.meter = 20;
  state.foe.meter = 20;
  state.you.x = 120;
  state.foe.x = 360;
  state.you.action = state.foe.action = null;
  state.you.stun = state.foe.stun = 0;
  state.time = 99;
  state.message = `第 ${state.round} 局`;
}

/** Realtime step — dt in frames (~1 per 16ms). Mutates and returns state. */
export function step(state, input = {}, dt = 1) {
  if (state.outcome !== "playing") return state;
  const s = state;
  s.tick += dt;
  if (s.flash > 0) s.flash -= dt;

  // movement when idle
  if (!s.you.action && s.you.stun <= 0) {
    if (input.left) s.you.x -= 2.6 * dt;
    if (input.right) s.you.x += 2.6 * dt;
    if (input.punch) tryStartYou(s, "punch");
    else if (input.kick) tryStartYou(s, "kick");
    else if (input.block) tryStartYou(s, "block");
    else if (input.special) tryStartYou(s, "special");
  }

  if (s.mode !== "training") aiThink(s);

  // face each other
  s.you.facing = s.you.x <= s.foe.x ? 1 : -1;
  s.foe.facing = s.foe.x <= s.you.x ? 1 : -1;

  const dmgYou = tryHit(s.you, s.foe);
  if (dmgYou) {
    s.foe.hp = clamp(s.foe.hp - dmgYou, 0, 100);
    s.flash = 4;
    s.message = `命中 −${dmgYou}`;
  }
  const dmgFoe = tryHit(s.foe, s.you);
  if (dmgFoe) {
    s.you.hp = clamp(s.you.hp - dmgFoe, 0, 100);
    s.flash = 4;
    s.message = `被擊 −${dmgFoe}`;
  }

  advanceFighter(s.you);
  advanceFighter(s.foe);

  s.you.x = clamp(s.you.x, 40, W - 40);
  s.foe.x = clamp(s.foe.x, 40, W - 40);
  // separation
  if (Math.abs(s.you.x - s.foe.x) < 36) {
    const mid = (s.you.x + s.foe.x) / 2;
    s.you.x = mid - 18 * s.you.facing;
    s.foe.x = mid - 18 * s.foe.facing;
  }

  if (s.tick % 40 < dt) s.time = Math.max(0, s.time - 1);
  if (s.time <= 0) {
    if (s.you.hp >= s.foe.hp) endRound(s, s.you);
    else endRound(s, s.foe);
  }
  if (s.foe.hp <= 0) endRound(s, s.you);
  if (s.you.hp <= 0) endRound(s, s.foe);

  return s;
}

export function summarize(s) {
  return {
    round: s.round,
    time: s.time,
    youHp: s.you.hp,
    foeHp: s.foe.hp,
    youMeter: s.you.meter,
    wins: { you: s.you.wins, foe: s.foe.wins },
    msg: s.message,
    outcome: s.outcome,
    mode: s.mode,
  };
}

export function getOutcome(s) {
  return s.outcome;
}
