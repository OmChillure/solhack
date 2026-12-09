import { APP_URL } from "../../config/links";
import { TapeMark } from "../TapeMark";
import { LogoDrag } from "../landing/LogoDrag";

export default function Masthead() {
  return (
    <header className="masthead" id="masthead">
      <div className="shell">
        <div className="mast [--tabH:0px]" id="mast">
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
          <div className="mast__card !pr-[calc((var(--barH)_-_38px)_/_2)]">
            <a
              className="mast__tab !pt-0 !pl-[calc((var(--barH)_-_24px)_/_2)]"
              href="#hero"
              aria-label="Tape, back to top"
            >
              <span className="flex items-center gap-[0.24em] text-[24px]">
                <LogoDrag>
                  <TapeMark />
                </LogoDrag>
              <span className="font-wordmark text-[24px] font-extrabold [font-synthesis:none] text-[#0a0a0b] tracking-[-0.03em] normal-case leading-none whitespace-nowrap mr-0 relative -top-[0.06em]">
                tape.
              </span>
              </span>
            </a>
            <nav className="navlinks" aria-label="Primary">
              <a href="#how">How it works</a>{" "}
              <a href="#faq">FAQ</a>{" "}
              {/* Nested shape: same gap on every side, radius = card radius minus that gap. */}
              <a className="nav-cta !h-[38px] !rounded-[calc(var(--cardR)_-_(var(--barH)_-_38px)_/_2)]" href={APP_URL}>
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
