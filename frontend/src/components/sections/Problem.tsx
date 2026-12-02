import type { CSSProperties } from "react";

/**
 * "An argument": four isometric cards. Markup copied from the original Umbra
 * template (umbra-agency-template.aura.build). The motion script animates
 * `.bcard`, runs the `.sch-pulse` strokes and toggles `.bento.is-live`.
 */
export default function Problem() {
  return (
    <section id="problem" className="band" aria-labelledby="problem-h">
      <div className="shell">
        <div className="mark">
          <i className="mark__r" aria-hidden="true"></i>
          <span>An argument</span>
        </div>
        <div className="grid">
          <div className="c1-7">
            <h2 className="d2" id="problem-h">
              Everyone bought the same taste.
            </h2>
            <p className="lede-mid">
              Open forty independent agency sites in a row and you start to see
              one site.
            </p>
            <div className="bento">
              <article className="bcard bcard--wide">
                <div className="bcard__vis" aria-hidden="true">
                  <div className="sch">
                    <svg
                      className="iso-art"
                      viewBox="0 0 420 262"
                      role="img"
                      aria-label="An isometric page whose headline, subhead and buttons slide off and snap back onto one centre axis"
                    >
                      <path
                        className="iso iso-r"
                        d="M345.4 192.2 L345.4 187.1 L234.9 250.9 L234.9 256Z"
                      ></path>
                      <path
                        className="iso iso-l"
                        d="M74.6 163.4 L234.9 256 L234.9 250.9 L74.6 158.3Z"
                      ></path>
                      <path
                        className="iso iso-t"
                        d="M185.1 94.5 L345.4 187.1 L234.9 250.9 L74.6 158.3Z"
                      ></path>
                      <path
                        className="iso-line"
                        d="M169 103.7 L329.4 196.3"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M187.7 103.2 L209.1 115.6 L205.5 117.6 L184.2 105.3Z"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M289.3 161.9 L298.2 167 L294.6 169.1 L285.7 163.9Z"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M303.6 170.1 L312.5 175.2 L308.9 177.3 L300 172.2Z"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M317.8 178.3 L326.7 183.5 L323.2 185.5 L314.2 180.4Z"
                      ></path>
                      <path
                        className="iso-dash iso-dash--faint"
                        d="M167.2 139.7 L267 197.4 L249.2 207.6 L149.4 150Z"
                      ></path>
                      <path
                        className="iso-axis"
                        d="M208.2 173.7 L208.2 18.3"
                      ></path>
                      <path
                        className="sch-pulse"
                        d="M208.2 173.7 L208.2 18.3"
                        data-pulse="1"
                      ></path>
                      <g
                        className="iso-mv iso-snap"
                        style={
                          {
                            "--dx": "35",
                            animationDelay: "0s",
                          } as CSSProperties
                        }
                      >
                        <path
                          className="iso iso-r"
                          d="M213.6 117.1 L213.6 113 L197.5 122.3 L197.5 126.4Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M169.9 110.4 L197.5 126.4 L197.5 122.3 L169.9 106.3Z"
                        ></path>
                        <path
                          className="iso iso-t iso-t--hi"
                          d="M185.9 97 L213.6 113 L197.5 122.3 L169.9 106.3Z"
                        ></path>
                        <path
                          className="iso iso-r"
                          d="M246.5 136.1 L246.5 132 L230.5 141.3 L230.5 145.4Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M202.9 129.5 L230.5 145.4 L230.5 141.3 L202.9 125.3Z"
                        ></path>
                        <path
                          className="iso iso-t iso-t--ghost"
                          d="M218.9 116.1 L246.5 132 L230.5 141.3 L202.9 125.3Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-snap"
                        style={
                          {
                            "--dx": "-39.1",
                            animationDelay: ".35s",
                          } as CSSProperties
                        }
                      >
                        <path
                          className="iso iso-r"
                          d="M247.4 100.7 L247.4 97.6 L236.7 103.7 L236.7 106.8Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M169 67.7 L236.7 106.8 L236.7 103.7 L169 64.6Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M179.7 58.5 L247.4 97.6 L236.7 103.7 L169 64.6Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M182.6 65.1 L236 95.9 L233.9 97.2 L180.4 66.3Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-snap"
                        style={
                          {
                            "--dx": "30.9",
                            animationDelay: ".7s",
                          } as CSSProperties
                        }
                      >
                        <path
                          className="iso iso-r"
                          d="M267 68.8 L267 63.6 L249.2 73.9 L249.2 79Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M149.4 21.4 L249.2 79 L249.2 73.9 L149.4 16.3Z"
                        ></path>
                        <path
                          className="iso iso-t iso-t--hi"
                          d="M167.2 6 L267 63.6 L249.2 73.9 L149.4 16.3Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M167.6 14 L253.1 63.4 L248.8 65.9 L163.3 16.5Z"
                        ></path>
                      </g>
                    </svg>
                  </div>
                </div>
                <div className="bcard__txt">
                  <h3>The centred hero</h3>
                  <p>
                    One sentence, two buttons, dead centre. Forty times out of
                    forty.
                  </p>
                </div>
              </article>
              <article className="bcard bcard--wide">
                <div className="bcard__vis" aria-hidden="true">
                  <div className="sch">
                    <svg
                      className="iso-art"
                      viewBox="0 0 420 262"
                      role="img"
                      aria-label="One source feeding three identical cubes that lift by exactly the same amount"
                    >
                      <path
                        className="iso-dash"
                        d="M56 189.9 L106.1 218.8 L56 247.7 L6 218.8Z"
                      ></path>
                      <path
                        className="iso-dash"
                        d="M210 189.9 L260 218.8 L210 247.7 L160 218.8Z"
                      ></path>
                      <path
                        className="iso-dash"
                        d="M364 189.9 L414 218.8 L364 247.7 L313.9 218.8Z"
                      ></path>
                      <g
                        className="iso-mv iso-lift"
                        style={{ animationDelay: "0ms" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M106.1 218.8 L106.1 174.3 L56 203.2 L56 247.7Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M6 218.8 L56 247.7 L56 203.2 L6 174.3Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M56 145.4 L106.1 174.3 L56 203.2 L6 174.3Z"
                        ></path>
                        <ellipse
                          className="iso-line"
                          cx="44.5"
                          cy="167.7"
                          rx="8.2"
                          ry="4.7"
                        ></ellipse>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M59.9 172.1 L75.3 181 L72.4 182.7 L57 173.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M53.2 176 L64.7 182.7 L62.8 183.8 L51.2 177.1Z"
                        ></path>
                        <path
                          className="iso-line iso-wire"
                          d="M210 52.1 L56 174.3"
                        ></path>
                        <path
                          className="sch-pulse"
                          d="M210 52.1 L56 174.3"
                          data-pulse="2"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-lift"
                        style={{ animationDelay: ".32s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M260 218.8 L260 174.3 L210 203.2 L210 247.7Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M160 218.8 L210 247.7 L210 203.2 L160 174.3Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M210 145.4 L260 174.3 L210 203.2 L160 174.3Z"
                        ></path>
                        <ellipse
                          className="iso-line"
                          cx="198.5"
                          cy="167.7"
                          rx="8.2"
                          ry="4.7"
                        ></ellipse>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M213.8 172.1 L229.2 181 L226.4 182.7 L211 173.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M207.1 176 L218.7 182.7 L216.7 183.8 L205.2 177.1Z"
                        ></path>
                        <path
                          className="iso-line iso-wire"
                          d="M210 52.1 L210 174.3"
                        ></path>
                        <path
                          className="sch-pulse"
                          d="M210 52.1 L210 174.3"
                          data-pulse="2"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-lift"
                        style={{ animationDelay: ".64s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M414 218.8 L414 174.3 L364 203.2 L364 247.7Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M313.9 218.8 L364 247.7 L364 203.2 L313.9 174.3Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M364 145.4 L414 174.3 L364 203.2 L313.9 174.3Z"
                        ></path>
                        <ellipse
                          className="iso-line"
                          cx="352.4"
                          cy="167.7"
                          rx="8.2"
                          ry="4.7"
                        ></ellipse>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M367.8 172.1 L383.2 181 L380.3 182.7 L364.9 173.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M361.1 176 L372.6 182.7 L370.7 183.8 L359.2 177.1Z"
                        ></path>
                        <path
                          className="iso-line iso-wire"
                          d="M210 52.1 L364 174.3"
                        ></path>
                        <path
                          className="sch-pulse"
                          d="M210 52.1 L364 174.3"
                          data-pulse="2"
                        ></path>
                      </g>
                      <path
                        className="iso iso-r"
                        d="M260 52.1 L260 43.2 L210 72.1 L210 81Z"
                      ></path>
                      <path
                        className="iso iso-l"
                        d="M160 52.1 L210 81 L210 72.1 L160 43.2Z"
                      ></path>
                      <path
                        className="iso iso-t iso-t--hi"
                        d="M210 14.3 L260 43.2 L210 72.1 L160 43.2Z"
                      ></path>
                      <path
                        className="iso-bar iso-bar--hi"
                        d="M202.3 32.1 L229.2 47.7 L225.4 49.9 L198.5 34.3Z"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M192.7 37.7 L210 47.7 L207.1 49.3 L189.8 39.3Z"
                      ></path>
                    </svg>
                  </div>
                </div>
                <div className="bcard__txt">
                  <h3>Three feature cards</h3>
                  <p>
                    Thin outlined icons, equal widths, and not one decision
                    about hierarchy.
                  </p>
                </div>
              </article>
              <article className="bcard bcard--narrow">
                <div className="bcard__vis" aria-hidden="true">
                  <div className="sch">
                    <svg
                      className="iso-art"
                      viewBox="0 0 420 262"
                      role="img"
                      aria-label="A disc of light hung over a working interface, its source wired to nothing"
                    >
                      <defs>
                        <radialGradient id="isoWash" cx="50%" cy="50%" r="50%">
                          <stop
                            offset="0"
                            stopColor="#fff"
                            stopOpacity=".34"
                          ></stop>
                          <stop
                            offset=".6"
                            stopColor="#fff"
                            stopOpacity=".08"
                          ></stop>
                          <stop
                            offset="1"
                            stopColor="#fff"
                            stopOpacity="0"
                          ></stop>
                        </radialGradient>
                      </defs>
                      <path
                        className="iso iso-r"
                        d="M398.9 180 L398.9 172.7 L267.3 248.6 L267.3 256Z"
                      ></path>
                      <path
                        className="iso iso-l"
                        d="M86.9 151.8 L267.3 256 L267.3 248.6 L86.9 144.5Z"
                      ></path>
                      <path
                        className="iso iso-t"
                        d="M218.5 68.5 L398.9 172.7 L267.3 248.6 L86.9 144.5Z"
                      ></path>
                      <path
                        className="iso-line"
                        d="M197.3 80.8 L377.7 184.9"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M220.6 79.5 L246.1 94.2 L241.8 96.7 L216.4 82Z"
                      ></path>
                      <path
                        className="iso-bar iso-bar--hi"
                        d="M220.6 131 L290.7 171.4 L284.3 175.1 L214.2 134.7Z"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M220.6 145.7 L265.2 171.4 L260.9 173.9 L216.4 148.2Z"
                      ></path>
                      <path
                        className="iso-bar"
                        d="M195.1 150.6 L222.7 166.5 L214.2 171.4 L186.7 155.5Z"
                      ></path>
                      <path
                        className="iso-bar iso-bar--ghost"
                        d="M229.1 170.2 L256.7 186.1 L248.2 191 L220.6 175.1Z"
                      ></path>
                      <g className="iso-mv iso-breathe">
                        <ellipse
                          className="iso-wash"
                          cx="242.9"
                          cy="94.8"
                          rx="126.1"
                          ry="72.8"
                        ></ellipse>
                        <ellipse
                          className="iso-dash"
                          cx="242.9"
                          cy="94.8"
                          rx="126.1"
                          ry="72.8"
                        ></ellipse>
                        <ellipse
                          className="iso-dash iso-dash--faint"
                          cx="242.9"
                          cy="94.8"
                          rx="78"
                          ry="45.1"
                        ></ellipse>
                      </g>
                      <path
                        className="iso-dash iso-flow iso-mv"
                        d="M21.1 133.5 L21.1 15.8"
                      ></path>
                      <ellipse
                        className="iso-dash"
                        cx="21.1"
                        cy="133.5"
                        rx="13.5"
                        ry="7.8"
                      ></ellipse>
                      <path
                        className="sch-pulse"
                        d="M21.1 133.5 L21.1 15.8"
                        data-pulse="3"
                      ></path>
                      <circle
                        className="iso-sun"
                        cx="21.1"
                        cy="6"
                        r="5"
                      ></circle>
                      <g className="iso-rays iso-mv">
                        <line x1="30.1" y1="6" x2="34.1" y2="6"></line>
                        <line x1="27.5" y1="12.4" x2="30.3" y2="15.2"></line>
                        <line x1="21.1" y1="15" x2="21.1" y2="19"></line>
                        <line x1="14.7" y1="12.4" x2="11.9" y2="15.2"></line>
                        <line x1="12.1" y1="6" x2="8.1" y2="6"></line>
                        <line x1="14.7" y1="-0.4" x2="11.9" y2="-3.2"></line>
                        <line x1="21.1" y1="-3" x2="21.1" y2="-7"></line>
                        <line x1="27.5" y1="-0.4" x2="30.3" y2="-3.2"></line>
                      </g>
                    </svg>
                  </div>
                </div>
                <div className="bcard__txt">
                  <h3>The colour wash</h3>
                  <p>A violet haze near the top, doing no work at all.</p>
                </div>
              </article>
              <article className="bcard bcard--broad">
                <div
                  className="bcard__vis bcard__vis--bleed"
                  aria-hidden="true"
                >
                  <div className="sch sch--wide">
                    <svg
                      className="iso-art"
                      viewBox="0 0 560 262"
                      role="img"
                      aria-label="A row of identical sheets, each carrying the same layout"
                    >
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: "0ms" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M252.2 89.3 L252.2 7.3 L157.5 62 L157.5 144Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M155.3 142.8 L157.5 144 L157.5 62 L155.3 60.7Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M250 6 L252.2 7.3 L157.5 62 L155.3 60.7Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M252.2 21 L157.5 75.7 L157.5 76.5 L252.2 21.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M244.8 17.5 L230 26.1 L230 28.6 L244.8 20.1Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M230 50.9 L179.7 79.9 L179.7 86.8 L230 57.7Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M221.2 68 L188.6 86.8 L188.6 90.2 L221.2 71.4Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M225.6 79.1 L207.8 89.3 L207.8 97.9 L225.6 87.6Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M203.4 91.9 L185.6 102.2 L185.6 110.7 L203.4 100.4Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".11s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M271.5 100.4 L271.5 18.4 L176.7 73.1 L176.7 155.1Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M174.5 153.9 L176.7 155.1 L176.7 73.1 L174.5 71.8Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M269.3 17.1 L271.5 18.4 L176.7 73.1 L174.5 71.8Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M271.5 32.1 L176.7 86.8 L176.7 87.6 L271.5 32.9Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M264.1 28.6 L249.3 37.2 L249.3 39.8 L264.1 31.2Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M249.3 62 L198.9 91 L198.9 97.9 L249.3 68.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M240.4 79.1 L207.8 97.9 L207.8 101.3 L240.4 82.5Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M244.8 90.2 L227.1 100.4 L227.1 109 L244.8 98.7Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M222.6 103 L204.9 113.3 L204.9 121.8 L222.6 111.6Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".22s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M290.7 111.6 L290.7 29.5 L196 84.2 L196 166.3Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M193.8 165 L196 166.3 L196 84.2 L193.8 82.9Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M288.5 28.2 L290.7 29.5 L196 84.2 L193.8 82.9Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M290.7 43.2 L196 97.9 L196 98.7 L290.7 44Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M283.3 39.8 L268.5 48.3 L268.5 50.9 L283.3 42.3Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M268.5 73.1 L218.2 102.2 L218.2 109 L268.5 79.9Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M259.6 90.2 L227.1 109 L227.1 112.4 L259.6 93.6Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M264.1 101.3 L246.3 111.6 L246.3 120.1 L264.1 109.8Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M241.9 114.1 L224.1 124.4 L224.1 132.9 L241.9 122.7Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".33s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M310 122.7 L310 40.6 L215.2 95.3 L215.2 177.4Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M213 176.1 L215.2 177.4 L215.2 95.3 L213 94Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M307.8 39.3 L310 40.6 L215.2 95.3 L213 94Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M310 54.3 L215.2 109 L215.2 109.8 L310 55.1Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M302.6 50.9 L287.8 59.4 L287.8 62 L302.6 53.4Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M287.8 84.2 L237.4 113.3 L237.4 120.1 L287.8 91Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M278.9 101.3 L246.3 120.1 L246.3 123.5 L278.9 104.7Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M283.3 112.4 L265.6 122.7 L265.6 131.2 L283.3 121Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M261.1 125.2 L243.4 135.5 L243.4 144 L261.1 133.8Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".44s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M329.2 133.8 L329.2 51.7 L234.5 106.4 L234.5 188.5Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M232.3 187.2 L234.5 188.5 L234.5 106.4 L232.3 105.1Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M327 50.4 L329.2 51.7 L234.5 106.4 L232.3 105.1Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M329.2 65.4 L234.5 120.1 L234.5 121 L329.2 66.3Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M321.8 62 L307 70.5 L307 73.1 L321.8 64.5Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M307 95.3 L256.7 124.4 L256.7 131.2 L307 102.2Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M298.1 112.4 L265.6 131.2 L265.6 134.6 L298.1 115.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M302.6 123.5 L284.8 133.8 L284.8 142.3 L302.6 132.1Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M280.4 136.3 L262.6 146.6 L262.6 155.1 L280.4 144.9Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".55s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M348.5 144.9 L348.5 62.8 L253.7 117.5 L253.7 199.6Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M251.5 198.3 L253.7 199.6 L253.7 117.5 L251.5 116.3Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M346.2 61.6 L348.5 62.8 L253.7 117.5 L251.5 116.3Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M348.5 76.5 L253.7 131.2 L253.7 132.1 L348.5 77.4Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M341.1 73.1 L326.3 81.6 L326.3 84.2 L341.1 75.7Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M326.3 106.4 L275.9 135.5 L275.9 142.3 L326.3 113.3Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M317.4 123.5 L284.8 142.3 L284.8 145.7 L317.4 126.9Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M321.8 134.6 L304.1 144.9 L304.1 153.4 L321.8 143.2Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M299.6 147.5 L281.9 157.7 L281.9 166.3 L299.6 156Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".66s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M367.7 156 L367.7 73.9 L273 128.6 L273 210.7Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M270.7 209.4 L273 210.7 L273 128.6 L270.7 127.4Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M365.5 72.7 L367.7 73.9 L273 128.6 L270.7 127.4Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M367.7 87.6 L273 142.3 L273 143.2 L367.7 88.5Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M360.3 84.2 L345.5 92.8 L345.5 95.3 L360.3 86.8Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M345.5 117.5 L295.2 146.6 L295.2 153.4 L345.5 124.4Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M336.6 134.6 L304.1 153.4 L304.1 156.9 L336.6 138.1Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M341.1 145.7 L323.3 156 L323.3 164.5 L341.1 154.3Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M318.9 158.6 L301.1 168.8 L301.1 177.4 L318.9 167.1Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".77s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M387 167.1 L387 85.1 L292.2 139.8 L292.2 221.8Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M290 220.5 L292.2 221.8 L292.2 139.8 L290 138.5Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M384.7 83.8 L387 85.1 L292.2 139.8 L290 138.5Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M387 98.7 L292.2 153.4 L292.2 154.3 L387 99.6Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M379.6 95.3 L364.8 103.9 L364.8 106.4 L379.6 97.9Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M364.8 128.6 L314.4 157.7 L314.4 164.5 L364.8 135.5Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M355.9 145.7 L323.3 164.5 L323.3 168 L355.9 149.2Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M360.3 156.9 L342.5 167.1 L342.5 175.7 L360.3 165.4Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M338.1 169.7 L320.3 179.9 L320.3 188.5 L338.1 178.2Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".88s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M406.2 178.2 L406.2 96.2 L311.5 150.9 L311.5 232.9Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M309.2 231.6 L311.5 232.9 L311.5 150.9 L309.2 149.6Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M404 94.9 L406.2 96.2 L311.5 150.9 L309.2 149.6Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M406.2 109.8 L311.5 164.5 L311.5 165.4 L406.2 110.7Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M398.8 106.4 L384 115 L384 117.5 L398.8 109Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M384 139.8 L333.7 168.8 L333.7 175.7 L384 146.6Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M375.1 156.9 L342.5 175.7 L342.5 179.1 L375.1 160.3Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M379.6 168 L361.8 178.2 L361.8 186.8 L379.6 176.5Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M357.4 180.8 L339.6 191 L339.6 199.6 L357.4 189.3Z"
                        ></path>
                      </g>
                      <g
                        className="iso-mv iso-wave"
                        style={{ animationDelay: ".99s" } as CSSProperties}
                      >
                        <path
                          className="iso iso-r"
                          d="M425.4 189.3 L425.4 107.3 L330.7 162 L330.7 244Z"
                        ></path>
                        <path
                          className="iso iso-l"
                          d="M328.5 242.8 L330.7 244 L330.7 162 L328.5 160.7Z"
                        ></path>
                        <path
                          className="iso iso-t"
                          d="M423.2 106 L425.4 107.3 L330.7 162 L328.5 160.7Z"
                        ></path>
                        <path
                          className="iso-rule"
                          d="M425.4 121 L330.7 175.7 L330.7 176.5 L425.4 121.8Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M418 117.5 L403.2 126.1 L403.2 128.6 L418 120.1Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--hi"
                          d="M403.2 150.9 L352.9 179.9 L352.9 186.8 L403.2 157.7Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M394.4 168 L361.8 186.8 L361.8 190.2 L394.4 171.4Z"
                        ></path>
                        <path
                          className="iso-bar"
                          d="M398.8 179.1 L381 189.3 L381 197.9 L398.8 187.6Z"
                        ></path>
                        <path
                          className="iso-bar iso-bar--ghost"
                          d="M376.6 191.9 L358.8 202.2 L358.8 210.7 L376.6 200.4Z"
                        ></path>
                      </g>
                      <path
                        className="iso-line iso-floor"
                        d="M134.6 142.8 L330.7 256"
                      ></path>
                      <path
                        className="sch-pulse"
                        d="M134.6 142.8 L330.7 256"
                        data-pulse="4"
                      ></path>
                    </svg>
                  </div>
                </div>
                <div className="bcard__txt">
                  <h3>Forty sites, one layout</h3>
                  <p>
                    Ten studios, ten price points, and a client who cannot tell
                    them apart until the invoice arrives.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
