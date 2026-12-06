import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/**
 * Scroll motion for the landing sections, with the values the original template used:
 *
 *   reveal     a block fades up from `y` px on a spring (stiffness 150, damping 40, mass 1)
 *              once half of it is in view
 *   tint       the grey part of a heading turns dark letter by letter as it scrolls from
 *              75% to 15% of the window
 *   count up   numbers count from 0 over 3s on cubic-bezier(.11, .87, .56, 1)
 *
 * People who ask for reduced motion get the finished state.
 */

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** The template's spring as a CSS linear() easing, sampled once. */
let spring: { easing: string; duration: number } | undefined;
function springEasing() {
  if (spring) return spring;
  const k = 150;
  const c = 40;
  const disc = Math.sqrt(c * c - 4 * k); // overdamped
  const r1 = (-c + disc) / 2;
  const r2 = (-c - disc) / 2;
  const a = r2 / (r2 - r1);
  const b = -r1 / (r2 - r1);
  const left = (t: number) => a * Math.exp(r1 * t) + b * Math.exp(r2 * t); // 1 → 0
  let duration = 0;
  while (left(duration) > 0.002) duration += 0.01;
  const steps = 40;
  const pts = Array.from({ length: steps + 1 }, (_, i) => +(1 - left((duration * i) / steps)).toFixed(4));
  pts[steps] = 1;
  const easing = CSS.supports("transition-timing-function", "linear(0, 1)") ? `linear(${pts.join(", ")})` : "cubic-bezier(0.22, 1, 0.36, 1)";
  spring = { easing, duration: Math.round(duration * 1000) };
  return spring;
}

/** cubic-bezier(x1, y1, x2, y2) as a function of progress. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (p: number, q: number, t: number) => 3 * p * t * (1 - t) ** 2 + 3 * q * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/* ── reveal ──────────────────────────────────────────────────────────────────
   One scroll listener for every block. Checked on scroll rather than with an
   IntersectionObserver, which now and then missed a block on phones. */

type Pending = { el: HTMLElement; y: number; delay: number };
const pending = new Set<Pending>();
let frame = 0;

function check() {
  frame = 0;
  const vh = innerHeight;
  for (const p of pending) {
    const r = p.el.getBoundingClientRect();
    if (!r.height) continue;
    if (r.bottom <= 0) {
      // already scrolled past (e.g. arrived through a #link): just show it
      pending.delete(p);
      show(p.el);
    } else if (Math.min(r.bottom, vh) - Math.max(r.top, 0) >= Math.min(r.height, vh) * 0.5) {
      pending.delete(p);
      const { easing, duration } = springEasing();
      show(p.el);
      p.el.animate([{ opacity: 0, transform: p.y ? `translateY(${p.y}px)` : "none" }, { opacity: 1, transform: "none" }], {
        duration,
        delay: p.delay * 1000,
        easing,
        fill: "backwards",
      });
    }
  }
  if (!pending.size) {
    removeEventListener("scroll", schedule);
    removeEventListener("resize", schedule);
  }
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(check);
}
function show(el: HTMLElement) {
  el.style.opacity = "";
  el.style.transform = "";
}

/** Fades the element up from `y` px once half of it is on screen. */
export function useReveal<T extends HTMLElement>(y = 24, delay = 0) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const p = { el, y, delay };
    el.style.opacity = "0";
    el.style.transform = y ? `translateY(${y}px)` : "none";
    if (!pending.size) {
      addEventListener("scroll", schedule, { passive: true });
      addEventListener("resize", schedule);
    }
    pending.add(p);
    schedule();
    return () => {
      pending.delete(p);
      show(el);
    };
  }, [y, delay]);
  return ref;
}

/* ── heading tint ────────────────────────────────────────────────────────── */

const GREY = 153; // #999
const INK = 26; // #1a1a1a
// motion mixes colours in squared space: sqrt(a² (1 - t) + b² t)
const mix = (t: number) => Math.round(Math.sqrt(GREY * GREY * (1 - t) + INK * INK * t));

/** Turns the heading's `[data-tint]` letters from grey to ink as it scrolls up the window. */
export function useTint(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const letters = [...el.querySelectorAll<HTMLElement>("[data-tint]")];
    const n = letters.length;
    if (!n) return;
    let last = -1;
    let raf = 0;
    const paint = () => {
      raf = 0;
      const vh = innerHeight;
      const progress = clamp((vh * 0.75 - el.getBoundingClientRect().top) / (vh * 0.6));
      if (progress === last) return;
      last = progress;
      for (const l of letters) {
        const start = Number(l.dataset.tint);
        const end = Number(l.dataset.tintEnd);
        const v = mix(clamp((progress - start) / (end - start)));
        l.style.color = `rgb(${v}, ${v}, ${v})`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    paint();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ref]);
}

/* ── count up ────────────────────────────────────────────────────────────── */

const countEase = bezier(0.1085438829787234, 0.8664810505319149, 0.56, 1);

/** The number to show: counts from 0 to `value` over 3s once half the element is on screen. */
export function useCountUp(ref: RefObject<HTMLElement | null>, value: number) {
  const [shown, setShown] = useState(value);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !value || reducedMotion()) return;
    setShown(0);
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (now: number) => {
          const t = clamp((now - t0) / 3000);
          setShown(Math.round(value * countEase(t)));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref, value]);
  return shown;
}

/* ── in view ─────────────────────────────────────────────────────────────── */

/** `inView`: at least `threshold` of the element is on screen. `seen`: it has been, at some point. */
export function useInView(ref: RefObject<HTMLElement | null>, threshold = 0.2) {
  const [state, setState] = useState({ inView: false, seen: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => e && setState((s) => ({ inView: e.isIntersecting, seen: s.seen || e.isIntersecting })),
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
  return state;
}
