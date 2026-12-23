import { describe, expect, it } from "vitest";
import { newPadState, padStep } from "./padStep";

/** State of a foreground window whose settling delay is over. */
function awake() {
  const s = newPadState();
  padStep(s, {}, 0, true);
  return s;
}

describe("padStep", () => {
  it("fires a button once, and repeats a held direction", () => {
    const s = awake();
    expect(padStep(s, { A: true }, 1000, true)).toEqual(["A"]);
    expect(padStep(s, { A: true }, 2000, true)).toEqual([]);
    expect(padStep(s, { down: true }, 3000, true)).toEqual(["down"]);
    expect(padStep(s, { down: true }, 3300, true)).toEqual([]);
    expect(padStep(s, { down: true }, 3400, true)).toEqual(["down"]);
  });

  it("ignores everything in the background", () => {
    const s = awake();
    for (let t = 1000; t < 3000; t += 100) expect(padStep(s, t % 200 ? { A: true, down: true } : {}, t, false)).toEqual([]);
  });

  it("ignores what is held when the window comes back, until released", () => {
    const s = awake();
    padStep(s, { A: true, down: true }, 1000, false);
    for (let t = 1030; t < 4000; t += 30) expect(padStep(s, { A: true, down: true }, t, true)).toEqual([]);
    expect(padStep(s, {}, 4000, true)).toEqual([]);
    expect(padStep(s, { A: true }, 4030, true)).toEqual(["A"]);
  });

  it("ignores a pad state the browser only refreshes just after the focus", () => {
    const s = awake();
    padStep(s, {}, 1000, false);
    expect(padStep(s, {}, 2000, true)).toEqual([]);
    expect(padStep(s, { A: true }, 2030, true)).toEqual([]);
    expect(padStep(s, { A: true }, 2500, true)).toEqual([]);
  });

  it("ignores what a new pad already holds", () => {
    const s = awake();
    expect(padStep(s, { up: true }, 1000, true, true)).toEqual([]);
    expect(padStep(s, { up: true }, 5000, true)).toEqual([]);
  });
});
