import { useEffect, useRef, type RefObject } from "react";
import drawing from "./art/wallets.svg?raw";
import { WALLETS } from "./content";
import { reducedMotion } from "./motion";
import { Art, Eyebrow, Frame, Heading, Reveal } from "./primitives";

/** "Sign in with the wallet you already use": the wallets drawing over a faint grid. */
export function Wallets() {
  const drawingRef = useRef<HTMLDivElement>(null);
  useWipeIn(drawingRef);

  return (
    <Frame id="wallets" label="Wallets">
      <img src="/landing/wallets-grid.svg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
      <div className="relative flex flex-col items-center gap-[85px] py-20 tablet:gap-12 tablet:py-[60px]">
        <Reveal y={24} className="flex flex-col items-center gap-2.5 px-5">
          <Eyebrow>{WALLETS.eyebrow}</Eyebrow>
          <Heading
            lead={WALLETS.lead}
            rest={WALLETS.rest}
            className="max-w-[697px] text-center text-[56px] leading-[60px] tracking-[-2px] tablet:text-[58px] tablet:leading-[68px] phone:text-[34px] phone:leading-[48px]"
          />
        </Reveal>
        <div ref={drawingRef} className="w-full max-w-[1110px] aspect-[1110/505] overflow-hidden">
          <Art svg={drawing} className="ai-root w-full" />
        </div>
      </div>
    </Frame>
  );
}

/**
 * Each time the drawing comes on screen it wipes in from the bottom (1s, ease-out cubic),
 * then its loop starts; off screen it resets. Reduced motion: shown as is, no loop.
 */
export function useWipeIn(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const box = ref.current;
    const root = box?.querySelector<HTMLElement>(".ai-root");
    const clip = box?.querySelector<SVGRectElement>('clipPath[id^="ai-reveal"] rect');
    if (!box || !root || reducedMotion()) return;

    const setClip = (p: number) => {
      clip?.setAttribute("y", String(905 - 1305 * p));
      clip?.setAttribute("height", String(1305 * p));
    };
    setClip(0);
    root.classList.remove("ai-run");

    let shown = false;
    let raf = 0;
    let timer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        if (e.isIntersecting && !shown) {
          shown = true;
          const t0 = performance.now();
          const step = (now: number) => {
            const t = Math.min(1, (now - t0) / 1000);
            setClip(1 - (1 - t) ** 3);
            if (t < 1) raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
          timer = window.setTimeout(() => root.classList.add("ai-run"), 300);
        } else if (!e.isIntersecting && shown) {
          shown = false;
          cancelAnimationFrame(raf);
          clearTimeout(timer);
          root.classList.remove("ai-run");
          setClip(0);
        }
      },
      { threshold: [0, 0.3] },
    );
    io.observe(box);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [ref]);
}
