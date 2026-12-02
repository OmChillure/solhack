import type { CSSProperties } from "react";

export default function Proof() {
  return (
    <section id="proof" className="band" aria-labelledby="proof-h">
      <div className="shell">
        <div className="mark">
          <i className="mark__r" aria-hidden="true" />
          <span>Named, with numbers</span>
        </div>
        <div className="grid">
          <div className="sect-head">
            <h2 className="d2" id="proof-h">
              Three studios who bought it.
            </h2>
            <p className="note">
              Founders who put Umbra live, in their own words, and the number
              that moved once they had.
            </p>
          </div>
        </div>
      </div>
      <div className="shell shell--wide">
        <div
          className="ts"
          id="ts"
          role="region"
          aria-roledescription="carousel"
          aria-labelledby="proof-h"
        >
          <div className="ts__stage">
            <article
              className="ts__card"
              data-pos="0"
              tabIndex={0}
              aria-label="Callum Reid, Founder, Halden Row"
            >
              <div className="ts__head">
                <img
                  className="ts__ava"
                  src="/images/proof-callum-reid.png"
                  alt=""
                  style={{ "--pos": "50% 30%" } as CSSProperties}
                  width="58"
                  height="58"
                  loading="lazy"
                  decoding="async"
                />
                <div>
                  <p className="ts__name">Callum Reid</p>
                  <p className="ts__role">Founder, Halden Row</p>
                </div>
                <span className="ts__where">Glasgow</span>
              </div>
              <blockquote className="ts__q">
                “We shipped it over a weekend and raised our project minimum
                from twelve to twenty-five thousand the same month. Nobody
                pushed back.”
              </blockquote>
            </article>
            <article
              className="ts__card"
              data-pos="1"
              tabIndex={0}
              aria-label={"Daniel Osei, Partner, Corvid & Sons"}
            >
              <div className="ts__head">
                <img
                  className="ts__ava"
                  src="/images/proof-daniel-osei.png"
                  alt=""
                  style={{ "--pos": "50% 24%" } as CSSProperties}
                  width="58"
                  height="58"
                  loading="lazy"
                  decoding="async"
                />
                <div>
                  <p className="ts__name">Daniel Osei</p>
                  <p className="ts__role">{"Partner, Corvid & Sons"}</p>
                </div>
                <span className="ts__where">Melbourne</span>
              </div>
              <blockquote className="ts__q">
                “Our proposal-to-close rate went from about one in five to one
                in three. Same deck, same people. The only thing that changed
                was where the deck was linked from.”
              </blockquote>
            </article>
            <article
              className="ts__card"
              data-pos="-1"
              tabIndex={0}
              aria-label="Ilse Brandt, Founder, Northsight"
            >
              <div className="ts__head">
                <img
                  className="ts__ava"
                  src="/images/proof-ilse-brandt.png"
                  alt=""
                  style={{ "--pos": "50% 32%" } as CSSProperties}
                  width="58"
                  height="58"
                  loading="lazy"
                  decoding="async"
                />
                <div>
                  <p className="ts__name">Ilse Brandt</p>
                  <p className="ts__role">Founder, Northsight</p>
                </div>
                <span className="ts__where">Utrecht</span>
              </div>
              <blockquote className="ts__q">
                “I had been quoted eleven thousand for a site like this. It took
                two evenings, and the case study template is better than the one
                I was quoted for.”
              </blockquote>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
