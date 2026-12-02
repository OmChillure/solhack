import { APP_URL } from "../../config/links";

export default function Masthead() {
  return (
    <header className="masthead" id="masthead">
      <div className="shell">
        <div className="mast" id="mast">
          <svg
            className="mast__edge"
            aria-hidden="true"
            focusable="false"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                id="mastLit"
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="100"
                y2="0"
              >
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset=".5" stopColor="#fff" stopOpacity=".5" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="mast__edge-line" />
            <path className="mast__edge-lit" />
          </svg>
          <div className="mast__card">
            <a
              className="mast__tab"
              href="#hero"
              aria-label="Umbra, back to top"
            >
              <svg className="glyph" aria-hidden="true" focusable="false">
                <use href="#mark-sym" />
              </svg>
              <span className="wordmark">Umbra</span>
            </a>
            <nav className="navlinks" aria-label="Primary">
              <a href="#faq">FAQ</a>{" "}
              <a className="nav-cta" href={APP_URL}>
                Launch app
              </a>
            </nav>
            <button
              className="menu-btn"
              id="menuBtn"
              aria-expanded="false"
              aria-controls="drawer"
            >
              Menu
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
