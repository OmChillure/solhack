import { APP_URL, FUNDS_URL, STOCKS_URL } from "../../config/links";
import { TapeMark } from "../TapeMark";
import { Frame } from "./primitives";
import { body, cx } from "./styles";

const MENUS = [
  {
    title: "Sections",
    links: [
      { label: "Home", href: "#hero" },
      { label: "How it works", href: "#how" },
      { label: "Funds", href: "#use-cases" },
      { label: "Stocks", href: "#stocks" },
      { label: "FAQ", href: "#faq" },
    ],
  },
  {
    title: "Product",
    links: [
      { label: "Launch app", href: APP_URL },
      { label: "Funds", href: FUNDS_URL },
      { label: "Stocks", href: STOCKS_URL },
      { label: "Watchlist", href: `${STOCKS_URL}&list=watchlist` },
    ],
  },
];

const menuTitle = "m-0 font-display text-[24px] leading-[1.2] font-medium tracking-[-1px] text-ink";

/** Grey text link; on hover it darkens and a rule grows in underneath from the left. */
function FooterLink({ href, children }: { href: string; children: string }) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      {...(external && { target: "_blank", rel: "noreferrer" })}
      className="relative inline-block font-text text-[14px] leading-[1.7] tracking-[-0.03em] text-[#666666] no-underline transition-colors duration-[400ms] hover:text-ink after:absolute after:left-0 after:bottom-0 after:h-px after:w-full after:bg-ink after:content-[''] after:origin-left after:scale-x-0 after:transition-transform after:duration-[400ms] after:ease-[cubic-bezier(0.4,0,0.2,1)] hover:after:scale-x-100"
    >
      {children}
    </a>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <Frame lines="both">
        <div className="flex flex-col gap-16 px-[30px] border-b border-hair tablet:gap-12 phone:px-5">
          <div className="flex items-start justify-between pt-20 tablet:flex-col tablet:gap-10 phone:gap-12 phone:pt-[60px]">
            <div className="flex flex-col gap-6 pl-[13px] max-w-[348px]">
              <a href="#hero" className="inline-flex items-center gap-[0.24em] font-wordmark text-[26px] leading-none font-extrabold tracking-[-0.03em] [font-synthesis:none] text-[#0a0a0b] no-underline">
                <TapeMark />
                tape.
              </a>
              <p className={cx(body, "m-0 max-w-[335px]")}>Wall Street funds rebuilt from tokenized stocks on Solana, and the best-priced token for each stock.</p>
            </div>

            <nav
              aria-label="Footer"
              className="flex w-full max-w-[721px] items-start justify-between pr-[13px] tablet:px-[13px] phone:grid phone:grid-cols-2 phone:gap-x-14 phone:gap-y-12"
            >
              {MENUS.map((menu) => (
                <div key={menu.title} className="flex flex-col gap-5">
                  <p className={menuTitle}>{menu.title}</p>
                  <ul className="m-0 p-0 list-none flex flex-col gap-3">
                    {menu.links.map((l) => (
                      <li key={l.label}>
                        <FooterLink href={l.href}>{l.label}</FooterLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="flex flex-col gap-5 w-[372px] max-w-full phone:w-auto phone:col-span-2">
                <p className={menuTitle}>Data</p>
                <div className="font-text text-[16px] leading-[1.6] tracking-[-0.02em] text-ink-3">
                  <p className="m-0">Market data from the <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="text-ink-3 underline underline-offset-2 hover:text-ink">CoinGecko API</a>.</p>
                  <p className="m-0">Fund holdings from iShares, ARK and SPDR.</p>
                </div>
              </div>
            </nav>
          </div>

          <div className="flex items-center justify-between gap-6 pb-[60px] pl-[13px] phone:flex-col phone:items-start">
            <p className={cx(body, "m-0")}>© 2026 Tape. All rights reserved.</p>
            <div className="flex gap-12">
              <FooterLink href="#faq">Not financial advice</FooterLink>
              <FooterLink href="#hero">Back to top</FooterLink>
            </div>
          </div>
        </div>
        <div className="h-[82px]" aria-hidden="true" />
      </Frame>
    </footer>
  );
}
