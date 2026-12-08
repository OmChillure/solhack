import { useEffect, useRef } from "react";
import { buildScene, cardAt, drawScene, frameAt, pickLayout, type Scene } from "./heroMapScene";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
/** The four tiny squares in the card's corners. */
const corner = "absolute w-[3px] h-[3px] bg-[#8a8a93]";
/** Status and amount lines roll vertically (the transform is set from the animation loop). */
const rolling = "inline-flex items-center text-[12px] font-medium leading-4 will-change-transform motion-reduce:transition-none";
const cardLine =
  "mt-[6px] mb-0 mx-0 overflow-hidden [font-family:'Geist_Mono',ui-monospace,monospace] text-[11px] font-normal leading-4 text-ellipsis whitespace-nowrap";

const SUCCESS = "#067647";
const MUTED = "#6b6b74";

export default function HeroMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLElement>(null);
  const tickRef = useRef<SVGSVGElement>(null);
  const labelRef = useRef<HTMLElement>(null);
  const secondsRef = useRef<HTMLElement>(null);
  const amountRef = useRef<HTMLElement>(null);
  const intRef = useRef<HTMLElement>(null);
  const decRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!root || !canvas || !card) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const buffer = document.createElement("canvas");
    const scratch = buffer.getContext("2d");
    if (!scratch) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let scene: Scene | null = null;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let introAt = -1;
    let wall = 0;
    let visible = document.visibilityState !== "hidden";
    let inView = true;
    const par = { x: 0, y: 0, tx: 0, ty: 0 };
    let cache = "";

    const reduced = () => motion.matches;

    const paintCard = (time: number, still: boolean) => {
      const state = cardAt(time, still);
      const dot = still || state.settled ? "none" : "inline-block";
      const tick = still || state.settled ? "inline-block" : "none";
      const label = state.settled ? "Rebuilt" : "Rebuilding…";
      const color = state.settled ? SUCCESS : MUTED;
      const next = `${label}|${state.seconds.toFixed(1)}|${state.amountText}|${state.statusShift.toFixed(2)}|${state.amountShift.toFixed(2)}|${color}|${dot}`;
      if (next === cache) return;
      cache = next;
      if (labelRef.current) {
        labelRef.current.textContent = label;
        labelRef.current.style.color = color;
      }
      if (dotRef.current) dotRef.current.style.display = dot;
      if (tickRef.current) tickRef.current.style.display = tick;
      if (secondsRef.current) secondsRef.current.textContent = `${state.seconds.toFixed(1)} s`;
      if (statusRef.current) statusRef.current.style.transform = `translateY(${(state.statusShift * 100).toFixed(1)}%)`;
      const cut = state.amountText.lastIndexOf(".");
      if (intRef.current) intRef.current.textContent = state.amountText.slice(0, cut);
      if (decRef.current) decRef.current.textContent = state.amountText.slice(cut);
      if (amountRef.current) amountRef.current.style.transform = `translateY(${(state.amountShift * 100).toFixed(1)}%)`;
    };

    const draw = (time: number, intro: number) => {
      if (!scene) return;
      const still = reduced();
      drawScene(ctx, scratch, scene, frameAt(time, still), intro, par.x, par.y, dpr);
      paintCard(time, still);
    };

    const resize = () => {
      const rect = root.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      if (!width || !height) return false;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const layout = pickLayout(window.innerWidth);
      if (scene && scene.W === width && scene.H === height && scene.kind === layout.kind && dpr === nextDpr) return false;
      dpr = nextDpr;
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      buffer.width = canvas.width;
      buffer.height = canvas.height;
      scene = buildScene(width, height, layout);
      root.dataset.layout = layout.kind;
      card.style.left = `${scene.card.x}px`;
      card.style.top = `${scene.card.y}px`;
      card.style.width = `${scene.card.w}px`;
      cache = "";
      return true;
    };

    const loop = (now: number) => {
      raf = 0;
      if (!active()) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      wall += dt;
      if (introAt < 0) introAt = wall;
      const intro = reduced() ? 1 : Math.max(0, Math.min(1, (wall - introAt) / 1.4));
      clock = (clock + dt) % 12;
      const ease = 1 - Math.exp(-dt / 0.35);
      par.x += (par.tx - par.x) * ease;
      par.y += (par.ty - par.y) * ease;
      draw(reduced() ? 9 : clock, intro);
      raf = requestAnimationFrame(loop);
    };

    const active = () => !reduced() && visible && inView;

    const kick = () => {
      if (active()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(loop);
        }
        return;
      }
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      par.x = 0;
      par.y = 0;
      draw(9, 1);
    };

    const onResize = () => {
      if (resize()) kick();
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(root);
    const seen = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        kick();
      },
      { threshold: [0, 0.05] },
    );
    seen.observe(root);
    const onVisibility = () => {
      visible = document.visibilityState !== "hidden";
      kick();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const onPointer = (event: PointerEvent) => {
      if (!fine.matches || reduced() || event.pointerType === "touch") return;
      const rect = root.getBoundingClientRect();
      par.tx = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2))) * 6;
      par.ty = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2))) * 4;
    };
    const onLeave = () => {
      par.tx = 0;
      par.ty = 0;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    const onMotion = () => kick();
    motion.addEventListener("change", onMotion);
    document.fonts?.load('500 10px "Geist Mono"').then(() => draw(reduced() ? 9 : clock, reduced() ? 1 : 1)).catch(() => undefined);

    resize();
    draw(reduced() ? 9 : 0, reduced() ? 1 : 0);
    kick();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      observer.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerleave", onLeave);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden pointer-events-none" ref={rootRef} role="img" aria-label="Animated map of real funds, such as ARKK, IVV, XLK and SOXX, flowing into one Tape fund.">
      <canvas className="absolute inset-0 block w-full h-full" ref={canvasRef} aria-hidden="true" />
      <div
        className="absolute z-2 box-border py-3 px-[14px] border border-(--line) rounded-[10px] bg-white [box-shadow:0_1px_2px_rgba(17,17,24,0.05),0_2px_6px_rgba(17,17,24,0.04)] tabular-nums"
        ref={cardRef}
        aria-hidden="true"
      >
        <i className={cx(corner, 'top-[5px] left-[5px]')} />
        <i className={cx(corner, 'top-[5px] right-[5px]')} />
        <i className={cx(corner, 'bottom-[5px] left-[5px]')} />
        <i className={cx(corner, 'bottom-[5px] right-[5px]')} />
        <div className="flex items-center justify-between h-4 overflow-hidden">
          <span className={rolling} ref={statusRef}>
            <i className="inline-block w-[6px] h-[6px] mr-2 rounded-[50%] bg-[#8a8a93]" ref={dotRef} />
            <svg className="hidden mr-[6px]" ref={tickRef} width="10" height="10" viewBox="0 0 10 10">
              <path d="M1.5 5.2 4 7.6 8.6 2.6" fill="none" stroke="#12B76A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <b className="font-medium" ref={labelRef}>Rebuilding…</b>
          </span>
          <em className="text-(--quiet) [font-family:'Geist_Mono',ui-monospace,monospace] text-[11px] not-italic font-normal leading-4" ref={secondsRef}>0.0 s</em>
        </div>
        <div className="h-7 mt-[6px] overflow-hidden">
          <span
            className="inline-block text-(--ink) [font-family:Manrope,Geist,sans-serif] text-[22px] font-semibold tracking-[-0.02em] leading-[28px] whitespace-nowrap will-change-transform motion-reduce:transition-none"
            ref={amountRef}
          >
            <strong ref={intRef}>0</strong>
            <small className="text-(--quiet) text-[22px] font-semibold" ref={decRef}>.00</small>
            <abbr className="ml-[5px] text-(--quiet) [font-family:'Geist_Mono',ui-monospace,monospace] text-[11px] font-medium tracking-[0.02em] no-underline">USD</abbr>
          </span>
        </div>
        <p className={cx(cardLine, 'text-(--ink)')}>
          IVV <span className="text-[#1d5bd8]">→</span> 50 stocks <span className="text-[#1d5bd8]">→</span> 1 basket
        </p>
        <p className={cx(cardLine, 'text-(--quiet)')}>Holdings · after the US close</p>
      </div>
    </div>
  );
}
