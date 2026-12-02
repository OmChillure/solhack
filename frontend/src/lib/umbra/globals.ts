import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

declare global {
  interface Window {
    gsap: typeof gsap;
    ScrollTrigger: typeof ScrollTrigger;
    Lenis: typeof Lenis;
    __lenis?: Lenis;
  }
}

/**
 * The original template loaded GSAP, ScrollTrigger and Lenis from CDNs as globals
 * and feature-checks them via `window.*`, so expose the bundled copies the same way.
 */
export function installGlobals(): void {
  gsap.registerPlugin(ScrollTrigger);
  window.gsap = gsap;
  window.ScrollTrigger = ScrollTrigger;
  window.Lenis = Lenis;
}
