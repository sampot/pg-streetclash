/** pg-streetclash — 騎樓格鬥誌 (格鬥) */

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function mulberry32(a) {
  return function() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function deep(o) { return JSON.parse(JSON.stringify(o)); }


export function createGame({ seed = 1, mode = "versus" } = {}) {
  return {
    seed, mode, round: 1, wins: { you: 0, foe: 0 },
    you: { hp: 100, block: 0, guard: false, name: "亭仔腳阿傑" },
    foe: { hp: 100, stun: 0, guard: false, name: "騎樓阿強" },
    log: ["三局兩勝。拳／踢／防／大招。"],
    outcome: "playing",
  };
}
export function getLegalActions(s) {
  if (s.outcome !== "playing") return [];
  return ["punch", "kick", "block", "special"];
}
function aiPick(s, rnd) {
  const r = rnd();
  if (s.you.guard) return r < 0.5 ? "kick" : "special";
  return ["punch", "kick", "block", "special"][Math.floor(rnd() * 4)];
}
function hit(atk, def, kind) {
  if (def.guard && kind !== "special") return Math.floor(atk * 0.25);
  if (kind === "punch") return 12 + Math.floor(Math.random() * 6);
  if (kind === "kick") return 16 + Math.floor(Math.random() * 8);
  if (kind === "special") return 28;
  return 0;
}
export function applyAction(state, action) {
  if (state.outcome !== "playing") return state;
  const s = deep(state);
  const rnd = mulberry32(s.seed + s.round * 17 + s.you.hp);
  const foeAct = aiPick(s, rnd);
  s.you.guard = action === "block";
  s.foe.guard = foeAct === "block";
  if (action !== "block") {
    const dmg = hit(1, s.foe, action);
    s.foe.hp = clamp(s.foe.hp - dmg, 0, 100);
    s.log.unshift(`你出${action} −${dmg}`);
  } else s.log.unshift("你防禦");
  if (foeAct !== "block") {
    const dmg = hit(1, s.you, foeAct);
    s.you.hp = clamp(s.you.hp - dmg, 0, 100);
    s.log.unshift(`對手${foeAct} −${dmg}`);
  }
  if (s.foe.hp <= 0 || s.you.hp <= 0) {
    if (s.foe.hp <= 0) s.wins.you++; else s.wins.foe++;
    if (s.wins.you >= 2) { s.outcome = "won"; s.log.unshift("你贏了這場對決！"); }
    else if (s.wins.foe >= 2) { s.outcome = "lost"; s.log.unshift("敗北…再修練。"); }
    else {
      s.round++;
      s.you.hp = 100; s.foe.hp = 100;
      s.log.unshift(`第 ${s.round} 局`);
    }
  }
  return s;
}
export function summarize(s) {
  return { round: s.round, youHp: s.you.hp, foeHp: s.foe.hp, wins: s.wins, log: s.log.slice(0, 5), outcome: s.outcome };
}
export function getOutcome(s) { return s.outcome; }

