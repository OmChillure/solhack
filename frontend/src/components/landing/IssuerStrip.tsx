import { ISSUERS } from "./content";
import { Frame, Reveal } from "./primitives";

/** "Tracking tokens from every major issuer": the issuer names slide past in a loop (paused on hover). */
export function IssuerStrip() {
  return (
    <Frame id="issuers" label="Issuers" lines="both" className="py-[66px] tablet:py-12 overflow-hidden">
      <div className="flex flex-col items-center gap-10 px-9 tablet:px-5 phone:px-0 phone:gap-[26px]">
        <Reveal y={20} as="p" className="m-0 text-center font-text text-[16px] leading-[1.4] tracking-[-0.01em] text-ink-2">
          Tracking tokens from every major issuer
        </Reveal>
        <div className="group w-full overflow-x-clip">
          <ul className="m-0 p-0 flex w-max items-center gap-14 list-none animate-[landing-ticker_42s_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none">
            {[...ISSUERS, ...ISSUERS].map((name, i) => (
              <li
                key={i}
                aria-hidden={i >= ISSUERS.length || undefined}
                className="flex-none whitespace-nowrap font-display text-[22px] leading-[1.5] font-semibold tracking-[-0.02em] text-ink opacity-[0.78]"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Frame>
  );
}
