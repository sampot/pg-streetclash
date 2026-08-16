import { describe, expect, it } from "vitest";
import { createGame, applyAction, getLegalActions, step, getOutcome, summarize } from "./game.js";

describe("pg-streetclash", () => {
  it("starts in versus with legal attacks", () => {
    const s = createGame({ mode: "versus", seed: 1 });
    expect(getOutcome(s)).toBe("playing");
    expect(getLegalActions(s)).toContain("punch");
    expect(summarize(s).round).toBe(1);
  });

  it("punch starts an action and can deal damage over frames", () => {
    let s = createGame({ seed: 2 });
    s = applyAction(s, "punch");
    expect(s.you.action).toBe("punch");
    const hp0 = s.foe.hp;
    for (let i = 0; i < 30; i++) step(s, {}, 1);
    expect(s.foe.hp).toBeLessThanOrEqual(hp0);
  });

  it("special requires meter", () => {
    const s = createGame({ seed: 3 });
    s.you.meter = 0;
    expect(getLegalActions(s)).not.toContain("special");
    s.you.meter = 50;
    expect(getLegalActions(s)).toContain("special");
  });

  it("training mode does not end on KO the same way as versus win streak", () => {
    const s = createGame({ mode: "training", seed: 4 });
    s.foe.hp = 0;
    step(s, {}, 1);
    expect(getOutcome(s)).toBe("playing");
  });
});
