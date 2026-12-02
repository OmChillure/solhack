export default function Footer() {
  return (
    <footer className="foot">
      <div className="shell">
        <div className="foot__shape">
          <svg
            className="foot__edge"
            aria-hidden="true"
            focusable="false"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                id="footLit"
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="100"
                y2="0"
              >
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset=".5" stopColor="#fff" stopOpacity=".58" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="foot__edge-line" />
            <path className="foot__edge-lit" />
          </svg>
          <div className="foot__card">
            <p className="foot__tab">
              <svg className="glyph" aria-hidden="true" focusable="false">
                <use href="#mark-sym" />
              </svg>
              <span className="wordmark">Umbra</span>
            </p>
            <div className="foot__top">
              <div className="foot__say">
                <p className="foot__stmt">
                  A dark-mode agency system. Nine pages, one system, zero
                  cleanup.
                </p>
                <form className="foot__sub" id="footSub" noValidate>
                  <label className="foot__sublab" htmlFor="footMail">
                    Get the changelog
                  </label>
                  <div className="foot__field">
                    <input
                      id="footMail"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@studio.com"
                    />{" "}
                    <button className="btn btn--solid btn--sm" type="submit">
                      Subscribe
                    </button>
                  </div>
                  <p className="foot__note" id="footNote" role="status">
                    Markup only. Point it at your provider and it works.
                  </p>
                </form>
              </div>
              <div className="foot__cols">
                <nav className="foot__col" aria-labelledby="foot-c1">
                  <p className="foot__colh" id="foot-c1">
                    Sections
                  </p>
                  <a href="#faq">FAQ</a>
                </nav>
                <nav className="foot__col" aria-labelledby="foot-c2">
                  <p className="foot__colh" id="foot-c2">
                    The file
                  </p>
                  <a href="#close">Changelog</a>{" "}
                  <a href="#close">Support</a>
                </nav>
              </div>
            </div>
            <div className="foot__bar">
              <p className="foot__fine">
                Drawn and built in one file. Type is Inter Tight throughout.
              </p>
              <a className="foot__law" href="#close">
                Licence
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
