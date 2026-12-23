export type PadButton = "A" | "B" | "LB" | "RB" | "up" | "down" | "left" | "right";

export type PadState = { prev: Partial<Record<PadButton, boolean>>; next: Partial<Record<PadButton, number>>; active: boolean; quietUntil: number };
export const newPadState = (): PadState => ({ prev: {}, next: {}, active: false, quietUntil: 0 });

/** What to trigger for the buttons held now. Nothing fires while se7en is not in the foreground (a pad used in a
 *  game must not click here), nor for what was already held when it comes back or when a pad appears: those
 *  buttons count again once released. */
export function padStep(s: PadState, cur: Partial<Record<PadButton, boolean>>, now: number, active: boolean, fresh = false): PadButton[] {
  if (active && !s.active) s.quietUntil = now + 200; // the browser may refresh the pad a little after the focus
  s.active = active;
  const ignore = !active || fresh || now < s.quietUntil;
  const out: PadButton[] = [];
  for (const name of Object.keys(cur) as PadButton[]) {
    const dir = name === "up" || name === "down" || name === "left" || name === "right";
    if (ignore) s.next[name] = Infinity;
    else if (!s.prev[name]) {
      out.push(name);
      s.next[name] = now + 380;
    } else if (dir && now >= (s.next[name] ?? Infinity)) {
      out.push(name);
      s.next[name] = now + 130;
    }
  }
  s.prev = cur;
  return out;
}
