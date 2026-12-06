import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ClosingCta from "../sections/ClosingCta";
import { startMotion } from "./motion";

/**
 * Everything below the hero: the Aoutive template's sections (free Framer template by
 * Gr8r Studio, "free to remix"), kept as their rendered markup so the layout matches exactly,
 * with Tape's content. The template has a desktop, tablet and phone layout; only the one that
 * fits the window is loaded (each is its own chunk), and it swaps if the window crosses a breakpoint. Styles: styles/template/aoutive.css (generated, scoped under .aoutive) and
 * styles/template/aoutive-tape.css (marquee, FAQ, cycling list, hover states). Scroll motion: ./motion.ts.
 *
 * The closing call to action is a React component (sections/ClosingCta) rendered into the
 * [data-tape-closer] slot the markup keeps for it.
 *
 * The markup carries Framer's variant classes; the two interactive pieces flip them here:
 *   FAQ rows        [data-tape-faq]   open: framer-v-ruzhyr / closed: framer-v-18en8vx
 *   list (6s cycle) [data-tape-step]  active: framer-v-rpfj2p / default: framer-v-1x40rd0
 */
const FAQ_OPEN = "framer-v-ruzhyr";
const FAQ_SHUT = "framer-v-18en8vx";
const ICON_MINUS = "framer-v-1hiorv2";
const ICON_PLUS = "framer-v-1xl0qrv";
const STEP_ON = "framer-v-rpfj2p";
const STEP_OFF = "framer-v-1x40rd0";
const BAR_ON = "framer-v-1gk219q";
const BAR_OFF = "framer-v-1c7ienp";

// Breakpoints as the template defines them (desktop from 1440px, tablet from 810px).
const LAYOUTS = [
  { query: "(min-width: 1440px)", load: () => import("./sections-1440.html?raw") },
  { query: "(min-width: 810px)", load: () => import("./sections-1024.html?raw") },
  { query: "(min-width: 0px)", load: () => import("./sections-390.html?raw") },
];
const pick = () => LAYOUTS.findIndex((l) => matchMedia(l.query).matches);

function swapClass(el: Element | null, from: string, to: string) {
  if (!el) return;
  el.classList.remove(from);
  el.classList.add(to);
}

export default function AoutiveSections() {
  const root = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState(pick);
  const [html, setHtml] = useState("");
  const [closer, setCloser] = useState<HTMLElement | null>(null);

  // Follow the window across breakpoints.
  useEffect(() => {
    const mqs = LAYOUTS.slice(0, 2).map((l) => matchMedia(l.query));
    const on = () => setLayout(pick());
    mqs.forEach((m) => m.addEventListener("change", on));
    return () => mqs.forEach((m) => m.removeEventListener("change", on));
  }, []);

  useEffect(() => {
    let live = true;
    LAYOUTS[layout]!.load().then((m) => {
      if (!live) return;
      setCloser(null);
      setHtml(m.default);
    });
    return () => {
      live = false;
    };
  }, [layout]);

  useEffect(() => {
    const el = root.current;
    if (!el || !html) return;
    setCloser(el.querySelector<HTMLElement>("[data-tape-closer]"));

    // Arriving with a #section link: the markup has only just appeared, so scroll now.
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();

    // ── FAQ ──
    const faqs = [...el.querySelectorAll<HTMLElement>("[data-tape-faq]")];
    const setFaq = (item: HTMLElement, open: boolean) => {
      item.setAttribute("aria-expanded", String(open));
      item.dataset.framerName = open ? "Answer" : "Quartion";
      if (open) swapClass(item, FAQ_SHUT, FAQ_OPEN);
      else swapClass(item, FAQ_OPEN, FAQ_SHUT);
      const icon = item.querySelector(".framer-LkzOw");
      if (open) swapClass(icon, ICON_PLUS, ICON_MINUS);
      else swapClass(icon, ICON_MINUS, ICON_PLUS);
      // plus → minus: the cross bar turns flat, the upright one shrinks away
      const across = icon?.querySelector<HTMLElement>(".framer-c60hpo");
      const upright = icon?.querySelector<HTMLElement>(".framer-4uv8s8");
      if (across) across.style.transform = open ? "rotate(90deg)" : "none";
      if (upright) {
        upright.style.opacity = open ? "0" : "1";
        upright.style.transform = open ? "scale(0)" : "rotate(90deg)";
      }
    };
    const toggleFaq = (item: HTMLElement) => {
      const open = item.getAttribute("aria-expanded") !== "true";
      faqs.forEach((f) => setFaq(f, f === item ? open : false));
    };
    faqs.forEach((f, i) => setFaq(f, i === 0));

    // ── cycling list (each row has its own drawing: Illus 1…5) ──
    const steps = [...el.querySelectorAll<HTMLElement>("[data-tape-step]")];
    const illus = steps.map((_, i) => el.querySelector<HTMLElement>(`[data-framer-name="Illus ${i + 1}"]`));
    let current = -1;
    const setStep = (n: number) => {
      current = n;
      steps.forEach((s, i) => {
        const on = i === n;
        s.toggleAttribute("data-on", on);
        s.dataset.framerName = on ? "Active" : "Default";
        if (on) swapClass(s, STEP_OFF, STEP_ON);
        else swapClass(s, STEP_ON, STEP_OFF);
        const text = s.querySelector<HTMLElement>(".framer-13hjox6");
        text?.style.setProperty("--1pc4oft", on ? "0px 25px 26px 25px" : "25px 25px 26px 25px");
        const rich = s.querySelector<HTMLElement>(".framer-1lp4d9d");
        rich?.style.setProperty("--extracted-r6o4lv", on ? "rgb(0, 0, 0)" : "rgb(115, 115, 115)");
        const art = illus[i];
        if (art) {
          art.style.opacity = on ? "1" : "0";
          art.style.transform = on ? "none" : "scale(0.98)";
        }
        const bar = s.querySelector(".framer-WRN72");
        if (on) swapClass(bar, BAR_OFF, BAR_ON);
        else swapClass(bar, BAR_ON, BAR_OFF);
        // restart the fill animation
        const fill = s.querySelector<HTMLElement>(".framer-ge9wbk");
        if (fill && on) {
          fill.style.animation = "none";
          void fill.offsetWidth;
          fill.style.animation = "";
        }
      });
    };
    setStep(steps.findIndex((s) => s.dataset.framerName === "Active") >= 0 ? steps.findIndex((s) => s.dataset.framerName === "Active") : 0);

    const onClick = (e: MouseEvent) => {
      const t = e.target as Element;
      const faq = t.closest<HTMLElement>("[data-tape-faq]");
      if (faq) return toggleFaq(faq);
      const step = t.closest<HTMLElement>("[data-tape-step]");
      if (step) return setStep(Number(step.dataset.tapeStep));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = e.target as Element;
      const hit = t.closest("[data-tape-faq], [data-tape-step]");
      if (!hit) return;
      e.preventDefault();
      (hit as HTMLElement).click();
    };
    const onEnd = (e: AnimationEvent) => {
      if (e.animationName !== "tape-step") return;
      if ((e.target as Element).closest("[data-tape-step]") === steps[current]) setStep((current + 1) % steps.length);
    };
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    el.addEventListener("animationend", onEnd);
    const stopMotion = startMotion(el);
    return () => {
      stopMotion();
      el.removeEventListener("click", onClick);
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("animationend", onEnd);
    };
  }, [html]);

  return (
    <>
      <div ref={root} className="aoutive" dangerouslySetInnerHTML={{ __html: html }} />
      {closer && createPortal(<ClosingCta />, closer)}
    </>
  );
}
