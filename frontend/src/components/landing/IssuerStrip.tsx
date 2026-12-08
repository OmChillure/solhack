import { BRANDS, type Brand } from "./content";
import { Frame, Reveal } from "./primitives";

/** Repeat the list until one pass is wider than any screen, so the loop never shows a gap. */
const PASS = Array.from({ length: Math.max(1, Math.ceil(10 / BRANDS.length)) }, () => BRANDS).flat();

/**
 * The fund managers Tape copies and the issuers whose tokens it buys, as their official lockups,
 * sliding past in a loop (paused on hover).
 */
export function IssuerStrip() {
  return (
    <Frame id="issuers" label="Fund managers and token issuers" lines="both" className="py-[66px] tablet:py-12 overflow-hidden">
      <div className="flex flex-col items-center gap-10 px-9 tablet:px-5 phone:px-0 phone:gap-[26px]">
        <Reveal y={20} as="p" className="m-0 text-center font-text text-[16px] leading-[1.4] tracking-[-0.01em] text-ink-2">
          Funds from Wall Street’s biggest managers, built from tokens by the leading issuers
        </Reveal>
        <div className="group w-full overflow-x-clip [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
          <ul
            className="m-0 p-0 flex w-max items-center gap-14 list-none animate-[landing-ticker_48s_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none"
            aria-label={BRANDS.map((b) => b.name).join(", ")}
          >
            {[...PASS, ...PASS].map((brand, i) => (
              <li key={i} aria-hidden="true" className="flex-none flex items-center h-8">
                <Lockup {...brand} />
              </li>
            ))}
          </ul>
        </div>
        <p className="m-0 text-center font-text text-[12px] leading-[1.4] text-ink-4">
          Logos belong to their owners. Tape is not affiliated with or endorsed by any fund manager or issuer shown.
        </p>
      </div>
    </Frame>
  );
}

function Lockup({ name, logo, height }: Brand) {
  return <img src={logo} alt={name} height={height} className="block w-auto max-w-none" style={{ height }} loading="lazy" decoding="async" />;
}
