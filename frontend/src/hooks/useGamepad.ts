import { useEffect, useState } from "react";
import { Page, useApp } from "../store/app";

/* Manette (API Gamepad), comme la console Seventh OS : croix ou stick gauche pour passer d'un élément à
   l'autre, A pour valider, B pour revenir / fermer, LB / RB pour changer d'onglet. Seules les manettes
   reconnues (mapping « standard ») comptent ; ce qui est déjà enfoncé à l'arrivée de la manette est ignoré
   jusqu'à ce que ce soit relâché (stick qui dérive). Le clavier garde ses propres raccourcis. */

export const TAB_ORDER: Page[] = ["censor", "queue", "history"];

type PadButton = "A" | "B" | "LB" | "RB" | "up" | "down" | "left" | "right";
const PAD_BTN: Record<number, PadButton> = { 0: "A", 1: "B", 4: "LB", 5: "RB", 12: "up", 13: "down", 14: "left", 15: "right" };
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"], [role="switch"]';

/** Cycle the main tabs (LB = previous, RB = next). */
export function stepTab(next: boolean) {
  const { page, setPage } = useApp.getState();
  const i = TAB_ORDER.indexOf(page);
  const n = TAB_ORDER.length;
  setPage(TAB_ORDER[i < 0 ? 0 : (i + (next ? 1 : -1) + n) % n]);
}

function scope(): ParentNode {
  const modals = document.querySelectorAll(".modal");
  return modals.length ? modals[modals.length - 1] : document;
}

function candidates(): HTMLElement[] {
  return Array.from(scope().querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if ((el as HTMLButtonElement).disabled || el.closest("[hidden], .hidden, [aria-hidden='true']")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < window.innerHeight;
  });
}

/** Move the focus to the nearest element in a direction (spatial navigation). */
function move(dir: "up" | "down" | "left" | "right") {
  const list = candidates();
  if (!list.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || cur === document.body || !list.includes(cur)) {
    focus(list[0]);
    return;
  }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    // only what lies in a cone in that direction; what shares the same row / column comes first
    let main: number, side: number, ahead: number, overlap: boolean;
    if (dir === "left" || dir === "right") {
      main = dir === "right" ? b.left - a.right : a.left - b.right;
      ahead = dir === "right" ? dx : -dx;
      side = Math.abs(dy);
      overlap = b.top < a.bottom && b.bottom > a.top;
    } else {
      main = dir === "down" ? b.top - a.bottom : a.top - b.bottom;
      ahead = dir === "down" ? dy : -dy;
      side = Math.abs(dx);
      overlap = b.left < a.right && b.right > a.left;
    }
    if (ahead <= 4 || (!overlap && side > ahead * 1.5)) continue;
    const score = Math.max(0, main) + side * (overlap ? 0.5 : 2);
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (best) focus(best);
}

/** The element chosen with the pad wears `.pad-focus` (the window may not have the system focus, so
 *  `:focus` alone would not show it). */
function markPad(el: HTMLElement | null) {
  document.querySelectorAll(".pad-focus").forEach((x) => x !== el && x.classList.remove("pad-focus"));
  el?.classList.add("pad-focus");
}

function focus(el: HTMLElement) {
  document.documentElement.classList.add("pad-nav");
  el.focus({ preventScroll: true });
  markPad(el);
  el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
}

function press(btn: PadButton) {
  const el = document.activeElement as HTMLElement | null;
  document.documentElement.classList.add("pad-nav");
  if (btn === "LB" || btn === "RB") return stepTab(btn === "RB");
  if (btn === "A") {
    if (el && el !== document.body) el.click();
    else move("down");
    return;
  }
  if (btn === "B") {
    // fermer ce qui est ouvert (fenêtre, menu), sinon revenir à la liste des projets, sinon à l'onglet Floutage
    if (document.querySelector(".modal, .select.open")) {
      // l'événement remonte jusqu'à la fenêtre (fenêtres) en passant par React (menus)
      (el && el !== document.body ? el : window).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    const back = document.querySelector<HTMLElement>(".page:not(.hidden) .clip-back");
    if (back) return back.click();
    if (useApp.getState().page !== "censor") useApp.getState().setPage("censor");
    return;
  }
  move(btn);
}

/** Polls the gamepads while one is connected; returns true while a pad is there. */
export function useGamepad(): boolean {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!("getGamepads" in navigator)) return;
    let timer = 0;
    let prev: Partial<Record<PadButton, boolean>> = {};
    const next: Partial<Record<PadButton, number>> = {};
    const seen = new Set<number>();
    const poll = () => {
      const now = performance.now();
      const cur: Partial<Record<PadButton, boolean>> = {};
      for (const g of navigator.getGamepads()) {
        if (!g || g.mapping !== "standard") continue;
        const fresh = !seen.has(g.index);
        seen.add(g.index);
        for (const [i, name] of Object.entries(PAD_BTN)) if (g.buttons[Number(i)]?.pressed) cur[name] = true;
        const x = g.axes[0] || 0, y = g.axes[1] || 0;
        if (x < -0.6) cur.left = true;
        if (x > 0.6) cur.right = true;
        if (y < -0.6) cur.up = true;
        if (y > 0.6) cur.down = true;
        if (fresh) Object.assign(prev, cur);
      }
      for (const name of Object.keys(cur) as PadButton[]) {
        const dir = name === "up" || name === "down" || name === "left" || name === "right";
        if (!prev[name]) {
          press(name);
          next[name] = now + 380;
        } else if (dir && now >= (next[name] ?? 0)) {
          press(name);
          next[name] = now + 130;
        }
      }
      prev = cur;
    };
    const onConnect = () => {
      setConnected(true);
      // minuteur plutôt qu'à chaque image : un appui bref n'est jamais manqué, même quand l'affichage ralentit
      if (!timer) timer = window.setInterval(poll, 30);
    };
    const onDisconnect = () => {
      const any = navigator.getGamepads().some((g) => g && g.mapping === "standard");
      setConnected(any);
      if (!any && timer) {
        window.clearInterval(timer);
        timer = 0;
      }
    };
    // la souris reprend la main : on enlève le focus façon manette
    const onMouse = () => {
      document.documentElement.classList.remove("pad-nav");
      markPad(null);
    };
    // le focus part ailleurs (Tab, clic, écran qui change) : le repère de la manette suit
    const onFocusIn = (e: FocusEvent) => {
      if (!(e.target as HTMLElement)?.classList?.contains("pad-focus")) markPad(null);
    };
    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    window.addEventListener("mousedown", onMouse, true);
    window.addEventListener("focusin", onFocusIn);
    if (navigator.getGamepads().some(Boolean)) onConnect();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
      window.removeEventListener("mousedown", onMouse, true);
      window.removeEventListener("focusin", onFocusIn);
    };
  }, []);
  return connected;
}
