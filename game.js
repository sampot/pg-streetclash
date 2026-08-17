/** @typedef {"jie"|"mei"|"qiang"} CharId */
/** @typedef {"arcade"|"versus"|"training"} GameMode */
/** @typedef {"idle"|"walk"|"jump"|"fall"|"punch"|"kick"|"special"|"block"|"hitstun"|"knockdown"|"getup"|"win"|"lose"} FighterState */

export const STAGE = { width: 800, ground: 380, left: 40, right: 760 };
export const GRAVITY = 0.72;
export const ROUND_TIME = 99;

/** @type {Record<CharId, object>} */
export const CHARACTERS = {
  jie: {
    id: "jie",
    name: "阿傑",
    tagline: "均衡",
    maxHp: 100,
    walkSpeed: 4.4,
    jumpForce: -13.5,
    width: 52,
    height: 110,
    tint: "#ffd166",
    moves: {
      punch: { startup: 5, active: 4, recovery: 10, damage: 9, range: 58, kb: 3, energyGain: 10 },
      kick: { startup: 7, active: 5, recovery: 12, damage: 15, range: 72, kb: 5, energyGain: 14 },
      special: {
        startup: 10,
        active: 8,
        recovery: 20,
        damage: 30,
        range: 95,
        kb: 9,
        energyCost: 50,
        energyGain: 0,
      },
    },
  },
  mei: {
    id: "mei",
    name: "小梅",
    tagline: "迅捷",
    maxHp: 85,
    walkSpeed: 5.4,
    jumpForce: -14.5,
    width: 48,
    height: 105,
    tint: "#ff8fab",
    moves: {
      punch: { startup: 3, active: 3, recovery: 8, damage: 7, range: 52, kb: 2, energyGain: 12 },
      kick: { startup: 5, active: 4, recovery: 10, damage: 12, range: 66, kb: 4, energyGain: 16 },
      special: {
        startup: 6,
        active: 6,
        recovery: 16,
        damage: 22,
        range: 88,
        kb: 6,
        energyCost: 45,
        energyGain: 0,
      },
    },
  },
  qiang: {
    id: "qiang",
    name: "阿強",
    tagline: "剛猛",
    maxHp: 115,
    walkSpeed: 3.6,
    jumpForce: -12.5,
    width: 56,
    height: 118,
    tint: "#90be6d",
    moves: {
      punch: { startup: 7, active: 4, recovery: 12, damage: 12, range: 62, kb: 6, energyGain: 8 },
      kick: { startup: 9, active: 5, recovery: 14, damage: 18, range: 78, kb: 8, energyGain: 12 },
      special: {
        startup: 12,
        active: 10,
        recovery: 24,
        damage: 38,
        range: 100,
        kb: 12,
        energyCost: 55,
        energyGain: 0,
      },
    },
  },
};

export const ARCADE_STAGES = [
  { name: "騎樓初段", foe: "mei", ai: "rookie", intro: "路霸小梅擋在入口！" },
  { name: "夜市中段", foe: "jie", ai: "standard", intro: "阿傑要討回面子！" },
  { name: "霓虹頂樓", foe: "qiang", ai: "boss", intro: "館長阿強鎮守終點！" },
];

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const copy = (o) => structuredClone(o);

/** @param {Partial<{mode:GameMode,player:CharId,seed:number,stage:number}>} opts */
export function createMatch(opts = {}) {
  const mode = opts.mode ?? "versus";
  const playerChar = opts.player ?? "jie";
  const stageIndex = opts.stage ?? 0;
  const stageDef = mode === "arcade" ? ARCADE_STAGES[stageIndex] : null;
  const foeChar = stageDef?.foe ?? "qiang";
  const aiLevel = stageDef?.ai ?? "standard";

  return {
    mode,
    phase: "intro",
    introTimer: 90,
    round: 1,
    wins: { player: 0, foe: 0 },
    timer: ROUND_TIME,
    stageIndex,
    stageName: stageDef?.name ?? "對戰擂台",
    introText: stageDef?.intro ?? "三戰兩勝！",
    aiLevel,
    playerChar,
    foeChar,
    seed: opts.seed ?? 1,
    rng: opts.seed ?? 1,
    message: "",
    effects: [],
    roundPause: 0,
    fighters: [createFighter(playerChar, "player", 220), createFighter(foeChar, "foe", 580)],
  };
}

/** @param {CharId} charId @param {"player"|"foe"} team @param {number} x */
export function createFighter(charId, team, x) {
  const def = CHARACTERS[charId];
  return {
    charId,
    team,
    name: def.name,
    x,
    y: STAGE.ground,
    vx: 0,
    vy: 0,
    facing: team === "player" ? 1 : -1,
    hp: def.maxHp,
    maxHp: def.maxHp,
    energy: 0,
    state: /** @type {FighterState} */ ("idle"),
    stateFrame: 0,
    stateTotal: 0,
    guard: false,
    hitThisMove: false,
    combo: 0,
    onGround: true,
    invuln: 0,
    aiCooldown: 0,
  };
}

/** @param {ReturnType<typeof createMatch>} match */
export function resetRound(match) {
  const m = copy(match);
  m.phase = "fighting";
  m.timer = ROUND_TIME;
  m.message = `第 ${m.round} 局`;
  m.effects = [];
  m.roundPause = 0;
  m.fighters = [
    createFighter(m.playerChar, "player", 220),
    createFighter(m.foeChar, "foe", 580),
  ];
  return m;
}

/** @param {ReturnType<typeof createFighter>} f */
export function fighterDef(f) {
  return CHARACTERS[f.charId];
}

/** @param {ReturnType<typeof createFighter>} f */
export function hurtbox(f) {
  const def = fighterDef(f);
  const h = def.height;
  const w = def.width;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

/** @param {ReturnType<typeof createFighter>} f */
export function hitbox(f) {
  if (!["punch", "kick", "special"].includes(f.state)) return null;
  const def = fighterDef(f);
  const move = def.moves[f.state === "special" ? "special" : f.state];
  const phase = movePhase(f);
  if (phase !== "active") return null;
  const range = move.range;
  const h = 36;
  const y = f.y - 70;
  if (f.facing > 0) return { x: f.x + 10, y, w: range, h };
  return { x: f.x - 10 - range, y, w: range, h };
}

/** @param {ReturnType<typeof createFighter>} f */
export function movePhase(f) {
  if (!["punch", "kick", "special"].includes(f.state)) return "none";
  const move = fighterDef(f).moves[f.state];
  if (f.stateFrame < move.startup) return "startup";
  if (f.stateFrame < move.startup + move.active) return "active";
  return "recovery";
}

/** @param {object} a @param {object} b */
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** @param {ReturnType<typeof createMatch>} match @param {ReturnType<typeof createFighter>} atk @param {ReturnType<typeof createFighter>} def */
export function applyHit(match, atk, def) {
  if (def.invuln > 0 || def.state === "knockdown" || def.state === "getup") return null;
  const moveKey = atk.state === "special" ? "special" : atk.state;
  const move = fighterDef(atk).moves[moveKey];
  let damage = move.damage;
  let blocked = false;
  const facingAttacker = (atk.x - def.x) * def.facing > 0;
  if (def.guard && def.state === "block" && facingAttacker) {
    damage = Math.ceil(damage * 0.22);
    blocked = true;
    def.energy = clamp(def.energy + 6, 0, 100);
  }
  def.hp = clamp(def.hp - damage, 0, def.maxHp);
  def.state = damage >= def.maxHp * 0.18 ? "hitstun" : "hitstun";
  def.stateFrame = 0;
  def.stateTotal = blocked ? 8 : 12 + Math.floor(damage / 4);
  def.vx = atk.facing * (blocked ? move.kb * 0.35 : move.kb);
  def.invuln = 4;
  def.combo = 0;
  atk.hitThisMove = true;
  atk.combo += 1;
  if (moveKey !== "special") atk.energy = clamp(atk.energy + move.energyGain, 0, 100);
  match.effects.push({
    kind: blocked ? "block" : "hit",
    x: def.x,
    y: def.y - 60,
    life: 14,
    power: damage,
  });
  return { damage, blocked, move: moveKey };
}

/** @param {ReturnType<typeof createFighter>} f @param {object} cmd */
export function canStartMove(f, cmd) {
  if (["hitstun", "knockdown", "getup", "win", "lose"].includes(f.state)) return false;
  if (["punch", "kick", "special"].includes(f.state) && movePhase(f) !== "recovery") return false;
  if (cmd.block) return true;
  if (cmd.punch || cmd.kick || cmd.special) {
    if (!f.onGround && f.state !== "jump" && f.state !== "fall") return false;
    if (["punch", "kick", "special"].includes(f.state) && f.stateFrame < f.stateTotal) return false;
  }
  return true;
}

/** @param {ReturnType<typeof createFighter>} f @param {"punch"|"kick"|"special"|"block"} move */
export function startMove(f, move) {
  const def = fighterDef(f);
  if (move === "block") {
    f.state = "block";
    f.guard = true;
    f.stateFrame = 0;
    f.stateTotal = 999;
    f.vx *= 0.5;
    return true;
  }
  const spec = def.moves[move];
  if (move === "special" && f.energy < spec.energyCost) return false;
  if (move === "special") f.energy -= spec.energyCost;
  f.state = move;
  f.guard = false;
  f.stateFrame = 0;
  f.stateTotal = spec.startup + spec.active + spec.recovery;
  f.hitThisMove = false;
  f.vx *= 0.35;
  return true;
}

/** @param {ReturnType<typeof createFighter>} f @param {object} cmd @param {ReturnType<typeof createMatch>} match */
export function applyFighterInput(f, cmd, match) {
  const def = fighterDef(f);
  const opponent = match.fighters.find((x) => x.team !== f.team);

  if (f.state === "hitstun") return;
  if (f.state === "knockdown") return;
  if (f.state === "getup") return;

  if (cmd.block && canStartMove(f, cmd)) {
    if (f.state !== "block") startMove(f, "block");
    f.guard = true;
    f.vx *= 0.7;
    return;
  }
  if (f.state === "block") {
    f.state = "idle";
    f.guard = false;
    f.stateFrame = 0;
  }

  if (cmd.special && canStartMove(f, { special: true })) {
    startMove(f, "special");
    return;
  }
  if (cmd.kick && canStartMove(f, { kick: true })) {
    startMove(f, "kick");
    return;
  }
  if (cmd.punch && canStartMove(f, { punch: true })) {
    startMove(f, "punch");
    return;
  }

  if (["punch", "kick", "special"].includes(f.state)) return;

  if (cmd.jump && f.onGround) {
    f.vy = def.jumpForce;
    f.onGround = false;
    f.state = "jump";
    return;
  }

  const mx = clamp(cmd.moveX ?? 0, -1, 1);
  if (Math.abs(mx) > 0.12) {
    f.vx = mx * def.walkSpeed;
    f.state = f.onGround ? "walk" : f.state;
    if (opponent) f.facing = opponent.x >= f.x ? 1 : -1;
  } else if (f.onGround && f.state === "walk") {
    f.state = "idle";
    f.vx *= 0.55;
  }
}

/** @param {ReturnType<typeof createFighter>} f */
export function stepFighterPhysics(f) {
  const def = fighterDef(f);

  if (f.state === "knockdown") {
    f.stateFrame += 1;
    f.vx *= 0.9;
  } else if (f.state === "getup") {
    f.stateFrame += 1;
    if (f.stateFrame >= f.stateTotal) {
      f.state = "idle";
      f.stateFrame = 0;
    }
  } else if (["punch", "kick", "special", "hitstun", "block"].includes(f.state)) {
    f.stateFrame += 1;
    if (f.state === "hitstun" && f.stateFrame >= f.stateTotal) {
      if (f.hp <= 0) {
        f.state = "knockdown";
        f.stateFrame = 0;
        f.stateTotal = 45;
      } else {
        f.state = "idle";
        f.stateFrame = 0;
      }
    }
    if (["punch", "kick", "special"].includes(f.state) && f.stateFrame >= f.stateTotal) {
      f.state = "idle";
      f.stateFrame = 0;
    }
  }

  f.vy += GRAVITY;
  f.x += f.vx;
  f.y += f.vy;

  if (f.y >= STAGE.ground) {
    f.y = STAGE.ground;
    f.vy = 0;
    f.onGround = true;
    if (f.state === "jump" || f.state === "fall") f.state = "idle";
  } else {
    f.onGround = false;
    if (f.state === "jump" && f.vy > 0) f.state = "fall";
  }

  f.x = clamp(f.x, STAGE.left + def.width / 2, STAGE.right - def.width / 2);

  if (f.invuln > 0) f.invuln -= 1;

  if (f.state === "walk" || f.state === "idle") {
    f.vx *= f.onGround ? 0.82 : 0.98;
  }
}

/** @param {ReturnType<typeof createMatch>} match */
export function resolveCollisions(match) {
  const [a, b] = match.fighters;
  const push = 18;
  if (a.x > b.x - push) {
    const mid = (a.x + b.x) / 2;
    a.x = mid - push / 2;
    b.x = mid + push / 2;
  }
  for (const atk of match.fighters) {
    if (atk.hitThisMove) continue;
    const box = hitbox(atk);
    if (!box) continue;
    const def = match.fighters.find((x) => x.team !== atk.team);
    if (!def || !boxesOverlap(box, hurtbox(def))) continue;
    applyHit(match, atk, def);
  }
}

/** @param {ReturnType<typeof createMatch>} match @param {ReturnType<typeof createFighter>} foe @param {ReturnType<typeof createFighter>} player */
export function aiCommand(match, foe, player) {
  const dist = Math.abs(player.x - foe.x);
  const level = match.aiLevel;
  const rng = roll(match.rng++);
  match.rng = match.rng;

  const react = level === "boss" ? 0.78 : level === "standard" ? 0.55 : 0.35;
  const aggro = level === "boss" ? 0.72 : level === "standard" ? 0.58 : 0.42;

  if (foe.aiCooldown > 0) {
    foe.aiCooldown -= 1;
    return { moveX: 0, jump: false, punch: false, kick: false, special: false, block: false };
  }

  const playerAttacking = ["punch", "kick", "special"].includes(player.state) && movePhase(player) === "active";
  if (playerAttacking && dist < 120 && rng < react) {
    foe.aiCooldown = 10;
    return { moveX: 0, jump: false, punch: false, kick: false, special: false, block: true };
  }

  if (foe.energy >= fighterDef(foe).moves.special.energyCost && dist < 100 && rng < aggro * 0.45) {
    foe.aiCooldown = 24;
    return { moveX: 0, jump: false, punch: false, kick: false, special: true, block: false };
  }

  if (dist < 85 && rng < aggro) {
    foe.aiCooldown = 16;
    return {
      moveX: 0,
      jump: false,
      punch: rng < 0.55,
      kick: rng >= 0.55,
      special: false,
      block: false,
    };
  }

  if (dist > 130) {
    const dir = player.x > foe.x ? 1 : -1;
    return { moveX: dir, jump: rng < 0.04, punch: false, kick: false, special: false, block: false };
  }

  if (dist < 55 && rng < 0.25) {
    const dir = player.x > foe.x ? -1 : 1;
    return { moveX: dir, jump: false, punch: false, kick: false, special: false, block: false };
  }

  return { moveX: 0, jump: false, punch: false, kick: false, special: false, block: false };
}

/** @param {ReturnType<typeof createMatch>} match @param {{player:object,foe:object}} inputs */
export function tick(match, inputs) {
  if (match.phase === "matchEnd") return match;
  const m = copy(match);

  if (m.phase === "intro") {
    m.introTimer -= 1;
    if (m.introTimer <= 0) return resetRound(m);
    return m;
  }

  if (m.phase === "roundEnd") {
    m.roundPause -= 1;
    m.effects = m.effects.map((e) => ({ ...e, life: e.life - 1 })).filter((e) => e.life > 0);
    if (m.roundPause <= 0) {
      m.phase = "fighting";
      m.message = `第 ${m.round} 局`;
    }
    return m;
  }

  if (m.phase !== "fighting") return m;

  const [player, foe] = m.fighters;
  applyFighterInput(player, inputs.player, m);
  applyFighterInput(foe, inputs.foe, m);
  for (const f of m.fighters) stepFighterPhysics(f);
  resolveCollisions(m);

  m.effects = m.effects.map((e) => ({ ...e, life: e.life - 1 })).filter((e) => e.life > 0);

  if (m.mode !== "training") {
    m.timer = Math.max(0, m.timer - 1 / 60);
  }

  const ko = m.fighters.find((f) => f.state === "knockdown" && f.stateFrame >= f.stateTotal);
  const timeout = m.timer <= 0 && m.mode !== "training";

  if (ko || timeout) {
    let winner = null;
    if (ko) winner = ko.team === "player" ? "foe" : "player";
    else winner = player.hp === foe.hp ? null : player.hp > foe.hp ? "player" : "foe";

    if (m.mode === "training") {
      m.message = winner === "foe" ? "被擊倒！自動復位" : "對手倒地！繼續修練";
      m.fighters = [createFighter(m.playerChar, "player", 220), createFighter(m.foeChar, "foe", 580)];
      m.timer = ROUND_TIME;
      return m;
    }

    if (winner === "player") m.wins.player += 1;
    else if (winner === "foe") m.wins.foe += 1;

    if (m.wins.player >= 2 || m.wins.foe >= 2) {
      m.phase = "matchEnd";
      m.message = m.wins.player >= 2 ? "你贏了！" : "你輸了…";
      return m;
    }

    if (m.mode === "arcade" && m.wins.player >= 1 && m.wins.foe === 0 && m.stageIndex < ARCADE_STAGES.length - 1) {
      m.phase = "matchEnd";
      m.message = "關卡突破！";
      return m;
    }

    m.round += 1;
    m.phase = "roundEnd";
    m.roundPause = 120;
    m.message = winner === "player" ? "本局獲勝！" : "本局落敗";
    m.fighters = [
      createFighter(m.playerChar, "player", 220),
      createFighter(m.foeChar, "foe", 580),
    ];
    m.timer = ROUND_TIME;
  }

  return m;
}

/** @param {ReturnType<typeof createMatch>} match @param {object} playerInput */
export function stepMatch(match, playerInput) {
  const foe = match.fighters[1];
  const player = match.fighters[0];
  const foeInput = aiCommand(match, foe, player);
  return tick(match, { player: playerInput, foe: foeInput });
}

export function roll(seed) {
  let t = seed + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** @param {ReturnType<typeof createMatch>} match */
export function getOutcome(match) {
  if (match.phase !== "matchEnd") return "playing";
  if (match.mode === "arcade" && match.wins.player >= 1 && match.wins.foe === 0) {
    if (match.stageIndex < ARCADE_STAGES.length - 1) return "stageClear";
    return "won";
  }
  return match.wins.player >= 2 ? "won" : "lost";
}

/** @param {ReturnType<typeof createMatch>} match */
export function summarize(match) {
  const [p, f] = match.fighters;
  return {
    mode: match.mode,
    round: match.round,
    score: `${match.wins.player}–${match.wins.foe}`,
    timer: Math.ceil(match.timer),
    playerHp: p?.hp ?? 0,
    foeHp: f?.hp ?? 0,
    energy: p?.energy ?? 0,
    message: match.message || match.introText,
    outcome: getOutcome(match),
    stage: match.stageIndex + 1,
  };
}

/** @param {ReturnType<typeof createMatch>} match */
export function advanceArcade(match) {
  if (getOutcome(match) !== "stageClear") return match;
  const m = copy(match);
  m.stageIndex += 1;
  m.wins = { player: 0, foe: 0 };
  m.round = 1;
  m.phase = "intro";
  m.introTimer = 90;
  const stage = ARCADE_STAGES[m.stageIndex];
  m.stageName = stage.name;
  m.introText = stage.intro;
  m.foeChar = stage.foe;
  m.aiLevel = stage.ai;
  m.message = stage.intro;
  return m;
}

/** Headless simulation helper for tests. */
export function simulate(match, frames, playerFn) {
  let m = match;
  for (let i = 0; i < frames; i += 1) {
    const cmd = typeof playerFn === "function" ? playerFn(m, i) : playerFn;
    m = stepMatch(m, cmd ?? idleInput());
    if (getOutcome(m) !== "playing" && m.phase === "matchEnd") break;
  }
  return m;
}

export function idleInput() {
  return { moveX: 0, jump: false, punch: false, kick: false, special: false, block: false };
}

export function mergeProgress(current, match) {
  const next = { ...current };
  next.plays = (next.plays || 0) + 1;
  const score = match.wins.player * 100 + (match.mode === "arcade" ? (match.stageIndex + 1) * 50 : 0);
  next.best = Math.max(next.best || 0, score);
  if (getOutcome(match) === "won" && match.mode === "arcade") {
    next.arcadeClear = true;
  }
  return next;
}
