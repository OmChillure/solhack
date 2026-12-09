import type { ReactNode } from "react";
import { BRANDS, type Brand } from "./content";
import { Reveal } from "./primitives";

/** All lockups at this share of their tuned height, so their sizes stay relative to each other. */
const LOGO_SCALE = 0.75;

/** Repeat the list until one pass is wider than any screen, so the loop never shows a gap. */
const PASS = Array.from({ length: Math.max(1, Math.ceil(12 / BRANDS.length)) }, () => BRANDS).flat();

/**
 * The fund managers Tape copies and the issuers whose tokens it buys, as their official lockups.
 * The section runs edge to edge with the logos in black, sliding past in a loop (paused on hover).
 */
export function IssuerStrip() {
  return (
    <section id="issuers" aria-label="Fund managers and token issuers" className="relative border-y border-hair overflow-hidden">
      <div className="group relative w-full pt-12 tablet:pt-10">
        <ul
          className="m-0 p-0 flex w-max items-center gap-12 list-none animate-[landing-ticker_60s_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none phone:gap-9"
          aria-label={BRANDS.map((b) => b.name).join(", ")}
        >
          {[...PASS, ...PASS].map((brand, i) => (
            <li key={i} aria-hidden="true" className="flex-none flex items-center h-6">
              <Lockup {...brand} />
            </li>
          ))}
        </ul>
      </div>

      <Column className="pt-8 pb-[66px] tablet:pb-12 phone:pt-[22px]">
        <Reveal y={20} as="p" className="m-0 mx-auto text-center font-text text-[16px] leading-[1.4] tracking-[-0.01em] text-ink-2 max-[599px]:text-[14px]">
          Funds from Wall Street's biggest managers, built from tokens by the leading issuers
        </Reveal>
      </Column>
    </section>
  );
}

/** Centres the text; unlike other sections this one has no column side lines, so it reads edge to edge. */
function Column({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className="px-[30px] tablet:px-7 phone:px-5">
      <div className={`mx-auto w-full max-w-(--tape-wide) tablet:max-w-none phone:max-w-[580px] px-9 tablet:px-5 phone:px-0 ${className}`}>{children}</div>
    </div>
  );
}

function Lockup({ name, logo, height: tuned }: Brand) {
  const height = Math.round(tuned * LOGO_SCALE);
  return <img src={logo} alt={name} height={height} className="block w-auto max-w-none [filter:brightness(0)] opacity-80" style={{ height }} loading="lazy" decoding="async" />;
}
