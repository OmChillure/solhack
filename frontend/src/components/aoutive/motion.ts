/**
 * The template's motion, re-created for the static markup. Values come from the live site's
 * page script (aoutive.framer.website), not guesses:
 *
 *   scroll appear   each block fades up from y px with a spring (stiffness 150, damping 40,
 *                   mass 1), staggered 0–0.5s, once it is half in view
 *   headings        the grey part of each heading turns dark letter by letter as it scrolls
 *                   from 75% to 15% of the window
 *   counters        count up from 0 over 3s, cubic-bezier(.11,.87,.56,1)
 *   drawings        the use-case drawings run only while on screen; the wallets drawing
 *                   wipes in from the bottom, then starts its loop
 *
 * Hover states are plain CSS (styles/template/aoutive-tape.css). Everything here is skipped for people who
 * ask for reduced motion: they get the finished state.
 */

// class → [rise in px, delay in s]
const APPEAR: Record<string, [number, number]> = {
  "framer-10vx051": [24, 0.1],
  "framer-12vo9s-container": [24, 0],
  "framer-13gbtje-container": [24, 0],
  "framer-18a4gmm-container": [40, 0],
  "framer-1aae8vl-container": [24, 0],
  "framer-1cec7yx-container": [40, 0.3],
  "framer-1e6etm3": [0, 0],
  "framer-1ip9s9t-container": [40, 0.3],
  "framer-1isus7l-container": [20, 0.3],
  "framer-1nzuzo3-container": [40, 0.2],
  "framer-1o84o84": [20, 0.1],
  "framer-1p02vek-container": [20, 0],
  "framer-1r0nhb6-container": [20, 0.4],
  "framer-1r3yqt4-container": [20, 0.5],
  "framer-1seqp3u": [18, 0.1],
  "framer-1why6qe-container": [40, 0.1],
  "framer-8maugi": [18, 0],
  "framer-a52m29": [32, 0],
  "framer-aqa7d3-container": [20, 0.2],
  "framer-iplq5x-container": [26, 0.3],
  "framer-izee35-container": [24, 0.1],
  "framer-kj8t4s-container": [48, 0],
  "framer-qrj6ni-container": [26, 0.1],
  "framer-vcl8cs-container": [24, 0.1],
  "framer-woz3ti-container": [26, 0.2],
  "framer-xm6ywf-container": [26, 0],
  "framer-xuqag6-container": [20, 0.1],
  "framer-z3e2q0": [15, 0],
};

/** The template's spring (stiffness 150, damping 40, mass 1) as a CSS linear() easing. */
function springEasing() {
  const k = 150;
  const c = 40;
  const disc = Math.sqrt(c * c - 4 * k); // overdamped
  const r1 = (-c + disc) / 2;
  const r2 = (-c - disc) / 2;
  const a = r2 / (r2 - r1);
  const b = -r1 / (r2 - r1);
  const x = (t: number) => a * Math.exp(r1 * t) + b * Math.exp(r2 * t); // distance left, 1 → 0
  let duration = 0;
  while (x(duration) > 0.002) duration += 0.01;
  const steps = 40;
  const pts = Array.from({ length: steps + 1 }, (_, i) => +(1 - x((duration * i) / steps)).toFixed(4));
  pts[steps] = 1;
  const easing = CSS.supports("transition-timing-function", "linear(0, 1)")
    ? `linear(${pts.join(", ")})`
    : "cubic-bezier(0.22, 1, 0.36, 1)";
  return { easing, duration: Math.round(duration * 1000) };
}

/** cubic-bezier(x1, y1, x2, y2) as a function of progress. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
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

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function startMotion(root: HTMLElement): () => void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cleanups: (() => void)[] = [];

  // ── scroll appear ──
  if (!reduced) {
    const { easing, duration } = springEasing();
    const reveal = (el: HTMLElement) => {
      const [y, delay] = APPEAR[[...el.classList].find((c) => c in APPEAR)!]!;
      const from = { opacity: 0, transform: y ? `translateY(${y}px)` : "none" };
      el.style.opacity = "1";
      el.style.transform = "none";
      el.animate([from, { opacity: 1, transform: "none" }], { duration, delay: delay * 1000, easing, fill: "backwards" });
    };
    const pending = new Set<HTMLElement>();
    root.querySelectorAll<HTMLElement>(Object.keys(APPEAR).map((c) => `.${c}`).join(",")).forEach((el) => {
      const [y] = APPEAR[[...el.classList].find((c) => c in APPEAR)!]!;
      el.style.opacity = "0";
      el.style.transform = y ? `translateY(${y}px)` : "none";
      pending.add(el);
    });
    // Checked on scroll rather than with an IntersectionObserver, which now and then missed
    // a block on phones. A block plays once half of it is in view (or half the window, for
    // blocks taller than that); blocks already scrolled past, e.g. after a #link, just appear.
    let frame = 0;
    const check = () => {
      frame = 0;
      const vh = innerHeight;
      for (const el of pending) {
        const r = el.getBoundingClientRect();
        if (!r.height) continue;
        if (r.bottom <= 0) {
          pending.delete(el);
          el.style.opacity = "1";
          el.style.transform = "none";
        } else if (Math.min(r.bottom, vh) - Math.max(r.top, 0) >= Math.min(r.height, vh) * 0.5) {
          pending.delete(el);
          reveal(el);
        }
      }
      if (!pending.size) stop();
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const stop = () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    onScroll();
    cleanups.push(stop);
  } else {
    root.querySelectorAll<HTMLElement>(".framer-1e6etm3").forEach((el) => (el.style.opacity = "1"));
  }

  // ── headings: grey → dark, letter by letter, tied to scroll ──
  type Char = { el: HTMLSpanElement; start: number; end: number };
  const headings: { p: HTMLElement; chars: Char[]; last: number }[] = [];
  root.querySelectorAll<HTMLElement>('p[style*="Space Grotesk"]:not([data-counter])').forEach((p) => {
    // The dark lead-in sits in a span; the rest is grey and gets revealed.
    const letters: { ch: string; dark: boolean }[] = [];
    p.childNodes.forEach((n) => {
      const dark = n.nodeType === 1 && /1a1a1a/i.test((n as HTMLElement).getAttribute("style") || "");
      for (const ch of n.textContent || "") letters.push({ ch, dark });
    });
    const text = letters.map((l) => l.ch).join("");
    const words = text.split(" ");
    const chars: Char[] = [];
    const frag = document.createDocumentFragment();
    let i = 0;
    words.forEach((word, w) => {
      const wStart = w / words.length;
      const step = 1 / words.length / Math.max(1, word.length);
      const box = document.createElement("span");
      box.style.cssText = "display:inline-block;white-space:nowrap";
      [...word].forEach((ch, r) => {
        const span = document.createElement("span");
        span.textContent = ch;
        const dark = letters[i + r]?.dark;
        span.style.color = dark || reduced ? "#1A1A1A" : "#999999";
        if (!dark && !reduced) chars.push({ el: span, start: wStart + step * r, end: wStart + step * (r + 1) });
        box.appendChild(span);
      });
      frag.appendChild(box);
      i += word.length + 1;
      if (w < words.length - 1) frag.appendChild(document.createTextNode(" "));
    });
    p.replaceChildren(frag);
    if (chars.length) headings.push({ p, chars, last: -1 });
  });
  if (headings.length) {
    // motion mixes colours in squared space: sqrt(a² (1 - t) + b² t)
    const mix = (t: number) => Math.round(Math.sqrt(153 * 153 * (1 - t) + 26 * 26 * t));
    let frame = 0;
    const paint = () => {
      frame = 0;
      const vh = innerHeight;
      for (const h of headings) {
        const progress = clamp((vh * 0.75 - h.p.getBoundingClientRect().top) / (vh * 0.6));
        if (progress === h.last) continue;
        h.last = progress;
        for (const c of h.chars) {
          const v = mix(clamp((progress - c.start) / (c.end - c.start)));
          c.el.style.color = `rgb(${v}, ${v}, ${v})`;
        }
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    paint();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    cleanups.push(() => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    });
  }

  // ── counters ──
  if (!reduced) {
    const ease = bezier(0.1085438829787234, 0.8664810505319149, 0.56, 1);
    const frames = new Set<number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          const el = e.target as HTMLElement;
          const { prefix, value, suffix, decimals } = JSON.parse(el.dataset.tapeCount!);
          const t0 = performance.now();
          const tick = (now: number) => {
            const t = clamp((now - t0) / 3000);
            el.textContent = prefix + (value * ease(t)).toFixed(decimals) + suffix;
            if (t < 1) frames.add(requestAnimationFrame(tick));
          };
          frames.add(requestAnimationFrame(tick));
        }
      },
      { threshold: 0.5 },
    );
    root.querySelectorAll<HTMLElement>("[data-counter]").forEach((el) => {
      const m = (el.textContent || "").match(/^(\D*)([\d.]+)(.*)$/);
      if (!m) return;
      const value = Number(m[2]);
      if (!value) return;
      el.dataset.tapeCount = JSON.stringify({ prefix: m[1], value, suffix: m[3], decimals: (m[2]!.split(".")[1] || "").length });
      el.style.minWidth = `${el.getBoundingClientRect().width}px`; // keep the final width while counting
      el.textContent = m[1] + (0).toFixed((m[2]!.split(".")[1] || "").length) + m[3];
      io.observe(el);
    });
    cleanups.push(() => {
      io.disconnect();
      frames.forEach(cancelAnimationFrame);
    });
  }

  // ── drawings ──
  if (!reduced) {
    // use-case drawings: loop only while at least 20% is on screen
    const ucs = [...root.querySelectorAll<HTMLElement>(".uc-root")];
    ucs.forEach((u) => u.classList.remove("uc-run", "uc-paused"));
    const ucIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const u = e.target as HTMLElement;
          if (e.isIntersecting) u.classList.add("uc-run");
          u.classList.toggle("uc-paused", !e.isIntersecting);
        }
      },
      { threshold: 0.2 },
    );
    ucs.forEach((u) => ucIo.observe(u));
    cleanups.push(() => ucIo.disconnect());

    // wallets drawing: wipe in from the bottom (1s) each time it comes on screen, then loop
    root.querySelectorAll<HTMLElement>(".ai-root").forEach((ai) => {
      const clip = ai.querySelector<SVGRectElement>('clipPath[id^="ai-reveal"] rect');
      let timer = 0;
      let raf = 0;
      const setClip = (p: number) => {
        clip?.setAttribute("y", String(905 - 1305 * p));
        clip?.setAttribute("height", String(1305 * p));
      };
      setClip(0);
      ai.classList.remove("ai-run");
      let shown = false;
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting && !shown) {
              shown = true;
              const t0 = performance.now();
              const step = (now: number) => {
                const t = clamp((now - t0) / 1000);
                setClip(1 - (1 - t) ** 3);
                if (t < 1) raf = requestAnimationFrame(step);
              };
              raf = requestAnimationFrame(step);
              timer = window.setTimeout(() => ai.classList.add("ai-run"), 300);
            } else if (!e.isIntersecting && shown) {
              shown = false;
              cancelAnimationFrame(raf);
              clearTimeout(timer);
              ai.classList.remove("ai-run");
              setClip(0);
            }
          }
        },
        { threshold: [0, 0.3] },
      );
      io.observe(ai);
      cleanups.push(() => {
        io.disconnect();
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      });
    });
  }

  return () => cleanups.forEach((f) => f());
}
