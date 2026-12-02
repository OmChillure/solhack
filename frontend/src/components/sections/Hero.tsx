import type { CSSProperties } from "react";

export default function Hero() {
  return (
    <section id="hero" aria-labelledby="hero-h">
      <div className="hero__brand" aria-hidden="true">
        <span className="hero__brand-ghost">Umbra</span>{" "}
        <span className="hero__brand-lit">Umbra</span>
      </div>
      <div
        className="hero__glow threeui-background data-pixel-arc data-pixel-arc--dark"
        id="heroArc"
        data-mode="dark"
        aria-hidden="true"
      >
        <canvas style={{ filter: "hue-rotate(0deg) saturate(1)" }} />
      </div>
      <div className="hero__terrain" aria-hidden="true">
        <div className="range" id="heroRange" />
      </div>
      <div className="beams" aria-hidden="true">
        <b style={{ "--x": "8%", "--r": "-9deg" } as CSSProperties}>
          <i />
        </b>{" "}
        <b style={{ "--x": "17%", "--r": "-7deg" } as CSSProperties}>
          <i />
        </b>{" "}
        <b style={{ "--x": "26%", "--r": "-5deg" } as CSSProperties}>
          <i />
        </b>{" "}
        <b style={{ "--x": "35%", "--r": "-3deg" } as CSSProperties}>
          <i style={{ "--c": "#C9A227" } as CSSProperties} />
        </b>{" "}
        <b style={{ "--x": "53%", "--r": "1deg" } as CSSProperties}>
          <i />
        </b>{" "}
        <b style={{ "--x": "71%", "--r": "5deg" } as CSSProperties}>
          <i style={{ "--c": "#C9A227" } as CSSProperties} />
        </b>{" "}
        <b style={{ "--x": "89%", "--r": "9deg" } as CSSProperties}>
          <i />
        </b>
      </div>
      <div className="shell">
        <div className="grid hero__grid">
          <div className="hero__copy c1-6">
            <div className="mark">
              <i className="mark__r" aria-hidden="true" />
              <span>A dark-mode agency system</span>
            </div>
            <h1 className="d1" id="hero-h">
              Your work is better than your website.
            </h1>
            <p className="lede hero__sub">
              Nine pages, one system and zero cleanup, in a single file you edit
              rather than rebuild.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
