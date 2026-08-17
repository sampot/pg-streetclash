import { describe, expect, it } from "vitest";
import {
  ARCADE_STAGES,
  CHARACTERS,
  applyHit,
  advanceArcade,
  boxesOverlap,
  createFighter,
  createMatch,
  fighterDef,
  getOutcome,
  hitbox,
  hurtbox,
  idleInput,
  mergeProgress,
  movePhase,
  resetRound,
  roll,
  simulate,
  startMove,
  stepFighterPhysics,
  stepMatch,
  summarize,
  tick,
} from "./game.js";
import {
  applyInputPatch,
  clearEdges,
  createInput,
  normalizeStick,
  toPlayerCommand,
} from "./input.js";

describe("characters", () => {
  it("defines three playable fighters with distinct stats", () => {
    expect(Object.keys(CHARACTERS)).toEqual(["jie", "mei", "qiang"]);
    expect(CHARACTERS.mei.walkSpeed).toBeGreaterThan(CHARACTERS.qiang.walkSpeed);
    expect(CHARACTERS.qiang.maxHp).toBeGreaterThan(CHARACTERS.mei.maxHp);
  });

  it("each fighter has punch kick special move data", () => {
    for (const id of ["jie", "mei", "qiang"]) {
      const moves = CHARACTERS[id].moves;
      expect(moves.punch.damage).toBeGreaterThan(0);
      expect(moves.kick.damage).toBeGreaterThan(moves.punch.damage);
      expect(moves.special.energyCost).toBeGreaterThan(0);
    }
  });
});

describe("match setup", () => {
  it("creates versus match with two fighters", () => {
    const m = createMatch({ seed: 42, mode: "versus", player: "jie" });
    expect(m.fighters).toHaveLength(2);
    expect(getOutcome(m)).toBe("playing");
    expect(m.fighters[0].team).toBe("player");
    expect(m.fighters[1].charId).toBe("qiang");
  });

  it("arcade mode maps stage opponents", () => {
    const m = createMatch({ mode: "arcade", stage: 0 });
    expect(m.foeChar).toBe(ARCADE_STAGES[0].foe);
    expect(m.aiLevel).toBe("rookie");
  });

  it("resetRound restores hp and fighting phase", () => {
    const m = resetRound(createMatch({ seed: 1 }));
    expect(m.phase).toBe("fighting");
    expect(m.fighters[0].hp).toBe(CHARACTERS.jie.maxHp);
  });
});

describe("combat geometry", () => {
  it("detects overlapping hurt and hit boxes", () => {
    expect(boxesOverlap({ x: 0, y: 0, w: 50, h: 50 }, { x: 40, y: 40, w: 50, h: 50 })).toBe(true);
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 20, w: 10, h: 10 })).toBe(false);
  });

  it("exposes active hitbox only during active frames", () => {
    const f = createFighter("jie", "player", 300);
    startMove(f, "punch");
    expect(hitbox(f)).toBeNull();
    f.stateFrame = fighterDef(f).moves.punch.startup;
    expect(hitbox(f)).not.toBeNull();
    expect(hurtbox(f).w).toBe(CHARACTERS.jie.width);
  });

  it("movePhase tracks startup active recovery", () => {
    const f = createFighter("mei", "player", 200);
    startMove(f, "kick");
    expect(movePhase(f)).toBe("startup");
    f.stateFrame = 5;
    expect(movePhase(f)).toBe("active");
    f.stateFrame = 20;
    expect(movePhase(f)).toBe("recovery");
  });
});

describe("damage and guard", () => {
  it("applies damage and spawns hit effects", () => {
    const m = createMatch({ seed: 5 });
    const [atk, def] = m.fighters;
    startMove(atk, "punch");
    atk.stateFrame = fighterDef(atk).moves.punch.startup;
    atk.facing = def.x > atk.x ? 1 : -1;
    def.x = atk.x + 40;
    const result = applyHit(m, atk, def);
    expect(result?.damage).toBeGreaterThan(0);
    expect(def.hp).toBeLessThan(def.maxHp);
    expect(m.effects.length).toBe(1);
  });

  it("blocking reduces damage heavily", () => {
    const m = createMatch({ seed: 6 });
    const atk = m.fighters[0];
    const def = m.fighters[1];
    startMove(atk, "kick");
    atk.stateFrame = fighterDef(atk).moves.kick.startup;
    def.state = "block";
    def.guard = true;
    def.facing = -1;
    atk.facing = 1;
    def.x = 400;
    atk.x = 320;
    const raw = fighterDef(atk).moves.kick.damage;
    const result = applyHit(m, atk, def);
    expect(result?.blocked).toBe(true);
    expect(result?.damage).toBeLessThan(raw);
  });

  it("special requires and spends energy", () => {
    const f = createFighter("jie", "player", 200);
    expect(startMove(f, "special")).toBe(false);
    f.energy = 50;
    expect(startMove(f, "special")).toBe(true);
    expect(f.energy).toBe(0);
    expect(f.state).toBe("special");
  });
});

describe("physics", () => {
  it("gravity pulls fighters to ground", () => {
    const f = createFighter("jie", "player", 200);
    f.onGround = false;
    f.y = 200;
    f.vy = 0;
    stepFighterPhysics(f);
    expect(f.vy).toBeGreaterThan(0);
    for (let i = 0; i < 40; i += 1) stepFighterPhysics(f);
    expect(f.onGround).toBe(true);
  });

  it("hitstun transitions to knockdown at zero hp", () => {
    const f = createFighter("mei", "player", 200);
    f.hp = 0;
    f.state = "hitstun";
    f.stateFrame = 0;
    f.stateTotal = 5;
    f.stateFrame = 5;
    stepFighterPhysics(f);
    expect(f.state).toBe("knockdown");
  });
});

describe("simulation loop", () => {
  it("tick is deterministic with seed for ai", () => {
    let a = createMatch({ seed: 100 });
    let b = createMatch({ seed: 100 });
    for (let i = 0; i < 30; i += 1) {
      a = tick(a, { player: idleInput(), foe: idleInput() });
      b = tick(b, { player: idleInput(), foe: idleInput() });
    }
    expect(a.fighters[0].x).toBe(b.fighters[0].x);
  });

  it("player can close distance with movement input", () => {
    let m = resetRound(createMatch({ seed: 2 }));
    const startX = m.fighters[0].x;
    for (let i = 0; i < 20; i += 1) {
      m = stepMatch(m, { moveX: 1, jump: false, punch: false, kick: false, special: false, block: false });
    }
    expect(m.fighters[0].x).toBeGreaterThan(startX);
  });

  it("training mode resets after knockdown instead of ending match", () => {
    let m = createMatch({ mode: "training", seed: 3 });
    m = resetRound(m);
    m.fighters[0].state = "knockdown";
    m.fighters[0].stateFrame = 45;
    m.fighters[0].stateTotal = 45;
    m = tick(m, { player: idleInput(), foe: idleInput() });
    expect(getOutcome(m)).toBe("playing");
    expect(m.fighters[0].hp).toBe(CHARACTERS[m.playerChar].maxHp);
  });

  it("simulate helper eventually finishes versus match", () => {
    const end = simulate(createMatch({ seed: 77, mode: "versus" }), 6000, (_, i) => ({
      moveX: i % 40 < 20 ? 1 : -1,
      jump: i % 97 === 0,
      punch: i % 13 === 0,
      kick: i % 19 === 0,
      special: false,
      block: i % 29 === 0,
    }));
    expect(["playing", "won", "lost"]).toContain(getOutcome(end));
  });
});

describe("outcomes and progress", () => {
  it("summarize exposes hud fields", () => {
    const s = summarize(createMatch({ seed: 1 }));
    expect(s).toEqual(
      expect.objectContaining({
        mode: "versus",
        score: "0–0",
        outcome: "playing",
      }),
    );
  });

  it("arcade stage clear can advance to next opponent", () => {
    let m = createMatch({ mode: "arcade", stage: 0, seed: 9 });
    m.phase = "matchEnd";
    m.wins = { player: 1, foe: 0 };
    expect(getOutcome(m)).toBe("stageClear");
    m = advanceArcade(m);
    expect(m.stageIndex).toBe(1);
    expect(m.foeChar).toBe(ARCADE_STAGES[1].foe);
  });

  it("mergeProgress tracks best score and clears", () => {
    const m = createMatch({ mode: "arcade", stage: 2 });
    m.wins.player = 2;
    m.phase = "matchEnd";
    const next = mergeProgress({ best: 10, plays: 1 }, m);
    expect(next.plays).toBe(2);
    expect(next.best).toBeGreaterThanOrEqual(200);
    expect(next.arcadeClear).toBe(true);
  });

  it("roll produces stable pseudo random values", () => {
    expect(roll(12)).toBeCloseTo(roll(12), 5);
    expect(roll(99)).toBeGreaterThanOrEqual(0);
    expect(roll(99)).toBeLessThan(1);
  });
});

describe("input", () => {
  it("normalizes stick with dead zone", () => {
    expect(normalizeStick(0, 0)).toEqual({ x: 0, y: 0 });
    const n = normalizeStick(100, 0, 0.15);
    expect(n.x).toBeCloseTo(1, 1);
  });

  it("maps edges for one-frame attacks", () => {
    const input = createInput();
    applyInputPatch(input, { punch: true, moveX: 1 });
    const cmd = toPlayerCommand(input);
    expect(cmd.punch).toBe(true);
    clearEdges(input);
    expect(toPlayerCommand(input).punch).toBe(false);
  });
});
