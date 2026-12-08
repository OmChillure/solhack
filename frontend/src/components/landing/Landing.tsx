import { useEffect } from "react";
import ClosingCta from "../sections/ClosingCta";
import { Faq } from "./Faq";
import { HowItWorks } from "./HowItWorks";
import { IssuerStrip } from "./IssuerStrip";
import { MarketData } from "./MarketData";
import { Numbers } from "./Numbers";
import { SiteFooter } from "./SiteFooter";
import { Stocks } from "./Stocks";
import { UseCases } from "./UseCases";
import { Wallets } from "./Wallets";

/** Everything below the hero. Built on the free "Aoutive" Framer template by Gr8r Studio ("free to remix"). */
export default function Landing() {
  // Arriving with a #section link: the browser jumps before React has drawn the section.
  useEffect(() => {
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, []);

  return (
    <div className="landing">
      <IssuerStrip />
      <HowItWorks />
      <MarketData />
      <UseCases />
      <Stocks />
      <Numbers />
      <Wallets />
      <Faq />
      <ClosingCta />
      <SiteFooter />
    </div>
  );
}
