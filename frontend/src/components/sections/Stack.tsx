export default function Stack() {
  return (
    <section id="stack" className="band" aria-labelledby="stack-h">
      <div className="shell">
        {/* Problem statement, left-aligned to the shell edge. */}
        <div
          style={{
            paddingTop: "clamp(48px, 6vw, 96px)",
            marginBottom: "clamp(140px, 15vw, 220px)",
            textAlign: "left",
          }}
        >
          <p
            style={{
              color: "var(--amber)",
              fontSize: "14px",
              marginBottom: "18px",
            }}
          >
            The problem
          </p>
          <p
            style={{
              maxWidth: "48ch",
              fontSize: "clamp(1.5rem, 2.8vw, 2.25rem)",
              lineHeight: 1.25,
              letterSpacing: "-0.03em",
              fontWeight: 500,
              color: "var(--bone)",
            }}
          >
            Most studios build their own site in the gaps between client work,
            so it ends up borrowed: a centred hero, three feature cards and a
            violet wash.{" "}
            <span style={{ color: "var(--slate)" }}>
              Umbra is the week you never had, already drawn and already
              built, waiting for your words.
            </span>
          </p>
        </div>
        <div className="mark">
          <i className="mark__r" aria-hidden="true" />
          <span>Where it goes</span>
        </div>
        <div className="grid">
          <div className="sect-head">
            <h2 className="d2" id="stack-h">
              It fits the stack you already have.
            </h2>
            <p className="note">
              It opens in a browser, edits in whatever you write code in,
              versions in Git as plain text, and deploys anywhere that serves
              static files.
            </p>
          </div>
        </div>
      </div>
      <div className="shell shell--wide">
        <div className="hub" id="hub">
          <svg
            className="hub__wires"
            id="hubWires"
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
          />
          <ul className="hub__col hub__col--l">
            <li>
              <button
                className="hub__card"
                type="button"
                aria-pressed="false"
                aria-controls="ide"
              >
                <span className="hub__ico">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2.5" y="4" width="19" height="16" rx="3" />
                    <path d="M2.5 8.5h19" />
                    <circle
                      cx="5.4"
                      cy="6.25"
                      r=".55"
                      fill="currentColor"
                      stroke="none"
                    />
                    <circle
                      cx="7.4"
                      cy="6.25"
                      r=".55"
                      fill="currentColor"
                      stroke="none"
                    />
                    <path
                      className="ac"
                      d="m10 12-2.6 2.6 2.6 2.6M14 12l2.6 2.6-2.6 2.6"
                    />
                  </svg>
                </span>
                <span>
                  <span className="hub__t">Your editor</span>
                  <span className="hub__d">
                    Edit it in whatever you already use.
                  </span>
                </span>
                <i className="hub__port" aria-hidden="true" />
              </button>
            </li>
            <li>
              <button
                className="hub__card"
                type="button"
                aria-pressed="false"
                aria-controls="ide"
              >
                <span className="hub__ico">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" />
                    <path d="M3.5 20.5 7.25 14l3.75 6.5z" />
                    <rect x="13" y="13" width="7.5" height="7.5" rx="3.75" />
                    <circle
                      className="ac"
                      cx="16.75"
                      cy="7.25"
                      r="3.75"
                      fill="currentColor"
                      fillOpacity=".22"
                    />
                  </svg>
                </span>
                <span>
                  <span className="hub__t">Figma</span>
                  <span className="hub__d">
                    Variables match the CSS tokens.
                  </span>
                </span>
                <i className="hub__port" aria-hidden="true" />
              </button>
            </li>
            <li>
              <button
                className="hub__card"
                type="button"
                aria-pressed="false"
                aria-controls="ide"
              >
                <span className="hub__ico">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 2.8h8.2l4.3 4.3v14.1H6z" />
                    <path className="ac" d="M14.2 2.8v4.3h4.3" />
                    <path d="M9 12.5h6.5M9 16h4.5" />
                  </svg>
                </span>
                <span>
                  <span className="hub__t">Local files</span>
                  <span className="hub__d">Plain HTML and CSS, no build.</span>
                </span>
                <i className="hub__port" aria-hidden="true" />
              </button>
            </li>
          </ul>
          <div className="hub__core">
            <i className="hub__stem hub__stem--t" aria-hidden="true" />
            <div
              className="orb"
              role="img"
              aria-label="Umbra, wired into the tools you already use"
            >
              <i className="orb__ring" aria-hidden="true" />
              <div className="orb__u">
                <svg
                  className="umark"
                  viewBox="-8 -8 116 116"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-label="The Umbra file"
                >
                  <defs>
                    <clipPath id="stcL">
                      <path d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58 C34.3 64 35 68 36.2 70.9 C50 71.6 70 70.6 86 65.4 C89 64 92.5 60.5 94 55.5 C93.8 79 71 94.8 46 94.8 C24 94.8 5.8 78 5.8 54 Z" />
                    </clipPath>
                    <clipPath id="stcB">
                      <path d="M94.3 1 L94.3 51.6 C94.3 57.5 92.3 61.5 88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9 C46 69.2 57 64.5 62.5 56 C65.2 51.5 66 45 66 38 C66 31 66.6 27 67.6 24.5 C69.5 19.5 73 14.5 79 10.2 C84 6.6 89.5 3.5 94.3 1 Z" />
                    </clipPath>
                    <filter
                      id="stb1"
                      x="-40%"
                      y="-40%"
                      width="180%"
                      height="180%"
                    >
                      <feGaussianBlur stdDeviation="1" />
                    </filter>
                    <filter
                      id="stb2"
                      x="-40%"
                      y="-40%"
                      width="180%"
                      height="180%"
                    >
                      <feGaussianBlur stdDeviation="2.2" />
                    </filter>
                    <filter
                      id="stb3"
                      x="-40%"
                      y="-40%"
                      width="180%"
                      height="180%"
                    >
                      <feGaussianBlur stdDeviation="3.4" />
                    </filter>
                    <filter
                      id="stb6"
                      x="-60%"
                      y="-60%"
                      width="220%"
                      height="220%"
                    >
                      <feGaussianBlur stdDeviation="6" />
                    </filter>
                    <filter
                      id="stb9"
                      x="-80%"
                      y="-80%"
                      width="260%"
                      height="260%"
                    >
                      <feGaussianBlur stdDeviation="9" />
                    </filter>
                    <linearGradient
                      id="stgB"
                      x1="64"
                      y1="0"
                      x2="96"
                      y2="0"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0" stopColor="#cfcfd3" />
                      <stop offset=".3" stopColor="#8c8c91" />
                      <stop offset=".7" stopColor="#525257" />
                      <stop offset="1" stopColor="#2c2c30" />
                    </linearGradient>
                    <linearGradient
                      id="stgRim"
                      x1="0"
                      y1="21"
                      x2="0"
                      y2="71"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0" stopColor="#fff" stopOpacity="0" />
                      <stop offset=".12" stopColor="#fff" stopOpacity=".95" />
                      <stop offset=".7" stopColor="#fff" stopOpacity=".72" />
                      <stop offset=".92" stopColor="#fff" stopOpacity=".22" />
                      <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient
                      id="stgLow"
                      x1="36"
                      y1="0"
                      x2="89"
                      y2="0"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0" stopColor="#fff" stopOpacity="0" />
                      <stop offset=".2" stopColor="#fff" stopOpacity=".75" />
                      <stop offset=".78" stopColor="#fff" stopOpacity=".7" />
                      <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient
                      id="stgBf"
                      x1="0"
                      y1="40"
                      x2="0"
                      y2="74"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0" stopColor="#000" stopOpacity="0" />
                      <stop offset="1" stopColor="#000" stopOpacity=".55" />
                    </linearGradient>
                    <filter id="stgrain" x="0" y="0" width="100%" height="100%">
                      <feTurbulence
                        type="fractalNoise"
                        baseFrequency="4.2"
                        numOctaves="1"
                        seed="11"
                        result="n"
                      />
                      <feColorMatrix
                        in="n"
                        type="matrix"
                        values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -.62"
                      />
                    </filter>
                  </defs>
                  <g clipPath="url(#stcL)">
                    <rect
                      x="-8"
                      y="-8"
                      width="116"
                      height="116"
                      fill="#202023"
                    />
                    <ellipse
                      cx="22"
                      cy="20"
                      rx="14"
                      ry="30"
                      fill="#a4a4a8"
                      opacity=".85"
                      filter="url(#stb9)"
                    />
                    <ellipse
                      cx="29"
                      cy="40"
                      rx="5"
                      ry="22"
                      fill="#8e8e93"
                      opacity=".6"
                      filter="url(#stb6)"
                    />
                    <ellipse
                      cx="66"
                      cy="80"
                      rx="22"
                      ry="9"
                      fill="#a2a2a6"
                      opacity=".9"
                      filter="url(#stb6)"
                    />
                    <ellipse
                      cx="80"
                      cy="73"
                      rx="10"
                      ry="5"
                      fill="#c8c8cc"
                      opacity=".55"
                      filter="url(#stb3)"
                    />
                    <path
                      d="M94.3 1 L94.3 51.6 C94.3 57.5 92.3 61.5 88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9 C46 69.2 57 64.5 62.5 56 C65.2 51.5 66 45 66 38 C66 31 66.6 27 67.6 24.5 C69.5 19.5 73 14.5 79 10.2 C84 6.6 89.5 3.5 94.3 1 Z"
                      transform="translate(-.4 2.2)"
                      fill="#000"
                      opacity=".72"
                      filter="url(#stb2)"
                    />
                    <ellipse
                      cx="36"
                      cy="70"
                      rx="6.5"
                      ry="5"
                      fill="#000"
                      opacity=".75"
                      filter="url(#stb3)"
                    />
                    <path
                      d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58 C34.3 64 35 68 36.2 70.9 C50 71.6 70 70.6 86 65.4 C89 64 92.5 60.5 94 55.5 C93.8 79 71 94.8 46 94.8 C24 94.8 5.8 78 5.8 54 Z"
                      fill="none"
                      stroke="#000"
                      strokeWidth="7"
                      opacity=".62"
                      filter="url(#stb3)"
                    />
                    <path
                      d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="3"
                      opacity=".22"
                      filter="url(#stb2)"
                    />
                    <path
                      d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58"
                      fill="none"
                      stroke="#fff"
                      strokeWidth=".9"
                      opacity=".32"
                      filter="url(#stb1)"
                    />
                  </g>
                  <path
                    d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="9"
                    opacity=".2"
                    filter="url(#stb9)"
                  />
                  <g clipPath="url(#stcB)">
                    <rect
                      x="-8"
                      y="-8"
                      width="116"
                      height="116"
                      fill="url(#stgB)"
                    />
                    <rect
                      x="-8"
                      y="-8"
                      width="116"
                      height="116"
                      fill="url(#stgBf)"
                    />
                    <path
                      d="M94.3 1 L94.3 51.6 C94.3 57.5 92.3 61.5 88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9 C46 69.2 57 64.5 62.5 56 C65.2 51.5 66 45 66 38 C66 31 66.6 27 67.6 24.5 C69.5 19.5 73 14.5 79 10.2 C84 6.6 89.5 3.5 94.3 1 Z"
                      fill="none"
                      stroke="#000"
                      strokeWidth="7"
                      opacity=".5"
                      filter="url(#stb3)"
                    />
                    <path
                      d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="11"
                      opacity=".62"
                      filter="url(#stb6)"
                    />
                    <path
                      d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="3.2"
                      opacity=".75"
                      filter="url(#stb2)"
                    />
                    <path
                      d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="1.2"
                      opacity=".9"
                      filter="url(#stb1)"
                    />
                    <path
                      d="M88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="2.4"
                      opacity=".55"
                      filter="url(#stb1)"
                    />
                    <ellipse
                      cx="38.5"
                      cy="70.6"
                      rx="6"
                      ry="3.2"
                      fill="#000"
                      opacity=".72"
                      filter="url(#stb2)"
                    />
                  </g>
                  <path
                    d="M68.6 21.6 C67.4 24.6 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
                    fill="none"
                    stroke="url(#stgRim)"
                    strokeWidth=".45"
                    strokeLinecap="round"
                  />
                  <path
                    d="M88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9"
                    fill="none"
                    stroke="url(#stgLow)"
                    strokeWidth=".42"
                  />
                  <path
                    d="M88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="3"
                    opacity=".14"
                    filter="url(#stb3)"
                  />
                  <g
                    clipPath="url(#stcL)"
                    opacity=".42"
                    style={{ mixBlendMode: "overlay" }}
                  >
                    <rect
                      x="-8"
                      y="-8"
                      width="116"
                      height="116"
                      filter="url(#stgrain)"
                    />
                  </g>
                  <g
                    clipPath="url(#stcB)"
                    opacity=".36"
                    style={{ mixBlendMode: "overlay" }}
                  >
                    <rect
                      x="-8"
                      y="-8"
                      width="116"
                      height="116"
                      filter="url(#stgrain)"
                    />
                  </g>
                </svg>
              </div>
              <i className="orb__hit" aria-hidden="true" />{" "}
              <i className="orb__flare" aria-hidden="true" />{" "}
              <i className="orb__foot" aria-hidden="true" />
            </div>
            <i className="hub__stem hub__stem--b" aria-hidden="true" />
            <p className="hub__cap">
              One system.
              <br />
              Everywhere you work.
            </p>
          </div>
          <ul className="hub__col hub__col--r">
            <li>
              <button
                className="hub__card"
                type="button"
                aria-pressed="false"
                aria-controls="ide"
              >
                <span className="hub__ico">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="6.5" cy="5.5" r="2.3" />
                    <circle cx="6.5" cy="18.5" r="2.3" />
                    <circle
                      className="ac"
                      cx="17.5"
                      cy="8.5"
                      r="2.3"
                      fill="currentColor"
                      fillOpacity=".22"
                    />
                    <path d="M6.5 7.8v8.4M17.5 10.8c0 3.6-3.8 4.4-10.6 5.3" />
                  </svg>
                </span>
                <span>
                  <span className="hub__t">Git</span>
                  <span className="hub__d">Every edit is a readable diff.</span>
                </span>
                <i className="hub__port" aria-hidden="true" />
              </button>
            </li>
            <li>
              <button
                className="hub__card"
                type="button"
                aria-pressed="false"
                aria-controls="ide"
              >
                <span className="hub__ico">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <ellipse className="ac" cx="12" cy="6" rx="7.5" ry="2.8" />
                    <path d="M4.5 6v6c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V6" />
                    <path d="M4.5 12v6c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-6" />
                  </svg>
                </span>
                <span>
                  <span className="hub__t">Static hosting</span>
                  <span className="hub__d">
                    Anywhere that serves plain files.
                  </span>
                </span>
                <i className="hub__port" aria-hidden="true" />
              </button>
            </li>
            <li>
              <button
                className="hub__card"
                type="button"
                aria-pressed="false"
                aria-controls="ide"
              >
                <span className="hub__ico">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18" />
                    <path
                      className="ac"
                      d="M12 3c2.7 2.7 3.8 5.6 3.8 9s-1.1 6.3-3.8 9c-2.7-2.7-3.8-5.6-3.8-9S9.3 5.7 12 3z"
                    />
                  </svg>
                </span>
                <span>
                  <span className="hub__t">In your browser</span>
                  <span className="hub__d">
                    No install. Open it and it runs.
                  </span>
                </span>
                <i className="hub__port" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </div>
        <div className="ide" id="ide">
          <svg
            className="ide__frame"
            id="ideFrame"
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
          />
          <div className="ide__win">
            <div className="ide__tree">
              <div className="ide__bar">
                <span>Project</span>
                <button
                  className="ide__btn"
                  type="button"
                  aria-label="Project options"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <circle cx="5.5" cy="12" r="1.5" />
                    <circle cx="12" cy="12" r="1.5" />
                    <circle cx="18.5" cy="12" r="1.5" />
                  </svg>
                </button>
              </div>
              <ul>
                <li>
                  <span className="ide__row">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 17V7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1" />
                      <path d="M3 17l2.4-6.2A1.5 1.5 0 0 1 6.8 10H21l-2.6 7.2a1.5 1.5 0 0 1-1.4.8H4a1 1 0 0 1-1-1z" />
                    </svg>
                    assets
                  </span>
                </li>
                <li>
                  <button
                    className="ide__row ide__row--sub"
                    type="button"
                    data-file="css"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 2.8h8.2l4.3 4.3v14.1H6z" />
                      <path d="M14.2 2.8v4.3h4.3" />
                    </svg>
                    umbra-site.css
                  </button>
                </li>
                <li>
                  <button
                    className="ide__row ide__row--sub"
                    type="button"
                    data-file="js"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 2.8h8.2l4.3 4.3v14.1H6z" />
                      <path d="M14.2 2.8v4.3h4.3" />
                    </svg>
                    umbra-site.js
                  </button>
                </li>
                <li>
                  <span className="ide__row">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    </svg>
                    people
                  </span>
                </li>
                <li>
                  <button
                    className="ide__row is-on"
                    type="button"
                    data-file="html"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 2.8h8.2l4.3 4.3v14.1H6z" />
                      <path d="M14.2 2.8v4.3h4.3" />
                    </svg>
                    index.html
                  </button>
                </li>
              </ul>
            </div>
            <div className="ide__ed">
              <div className="ide__bar">
                <span className="ide__tab">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 2.8h8.2l4.3 4.3v14.1H6z" />
                    <path d="M14.2 2.8v4.3h4.3" />
                    <path d="m10.4 12.6-1.8 1.9 1.8 1.9M13.6 12.6l1.8 1.9-1.8 1.9" />
                  </svg>
                  <span id="ideName">index.html</span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                </svg>
              </div>
              <pre
                className="ide__code"
                id="ideCode"
                aria-label="The open file"
              >
                <span className="l" data-n="1">
                  {"<!doctype html>"}
                </span>
                <span className="l" data-n="2">
                  {'<html lang="en">'}
                </span>
                <span className="l" data-n="3">
                  {"<head>"}
                </span>
                <span className="l" data-n="4">
                  {'  <meta charset="utf-8">'}
                </span>
                <span className="l" data-n="5">
                  {
                    '  <meta name="viewport" content="width=device-width, initial-scale=1">'
                  }
                </span>
                <span className="l" data-n="6">
                  {"  <title>Halden Row</title>"}
                </span>
                <span className="l" data-n="7">
                  {'  <link rel="stylesheet" href="assets/umbra-site.css">'}
                </span>
                <span className="l" data-n="8">
                  {"</head>"}
                </span>
                <span className="l" data-n="9">
                  {"<body>"}
                </span>
                <span className="l" data-n="10">
                  {'  <h1 class="hero">We build the thing, not the deck.</h1>'}
                </span>
                <span className="l" data-n="11">
                  {"</body>"}
                </span>
                <span className="l" data-n="12">
                  {"</html>"}
                </span>
              </pre>
            </div>
            <div className="ide__side">
              <div
                className="ide__bar ide__tabs"
                role="tablist"
                aria-label="Output"
              >
                <button
                  type="button"
                  role="tab"
                  id="ideT1"
                  data-pane="preview"
                  aria-selected="true"
                  aria-controls="ideP1"
                >
                  Preview
                </button>{" "}
                <button
                  type="button"
                  role="tab"
                  id="ideT2"
                  data-pane="term"
                  aria-selected="false"
                  aria-controls="ideP2"
                >
                  Terminal
                </button>{" "}
                <button
                  type="button"
                  role="tab"
                  id="ideT3"
                  data-pane="deploy"
                  aria-selected="false"
                  aria-controls="ideP3"
                >
                  Deploy
                </button>{" "}
                <i className="ide__ul" aria-hidden="true" />
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M14 4h6v6M20 4l-8.5 8.5" />
                  <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
                </svg>
              </div>
              <div className="ide__panes">
                <div
                  className="ide__pane is-on"
                  data-pane="preview"
                  id="ideP1"
                  role="tabpanel"
                  aria-labelledby="ideT1"
                >
                  <div className="site">
                    <i className="site__load" aria-hidden="true" />{" "}
                    <i className="site__moon" aria-hidden="true" />
                    <i className="site__floor" aria-hidden="true" />
                    <div className="site__nav">
                      <b>Halden Row</b>
                      <span>
                        <span>Work</span>
                        <span>Services</span>
                        <span>Contact</span>
                      </span>
                    </div>
                    <div className="site__hero">
                      <p className="site__h" id="siteH">
                        We build the thing, not the deck.
                      </p>
                      <i className="site__rule" aria-hidden="true" />
                    </div>
                  </div>
                </div>
                <div
                  className="ide__pane"
                  data-pane="term"
                  id="ideP2"
                  role="tabpanel"
                  aria-labelledby="ideT2"
                >
                  <pre className="term" id="ideTerm" />
                </div>
                <div
                  className="ide__pane"
                  data-pane="deploy"
                  id="ideP3"
                  role="tabpanel"
                  aria-labelledby="ideT3"
                >
                  <div className="dep is-done">
                    <div className="dep__top">
                      <span>Production</span>
                      <span className="dep__st">
                        <i />
                        <b>Live</b>
                      </span>
                    </div>
                    <ul>
                      <li className="is-up">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="8.5" />
                          <path d="m8.4 12.2 2.4 2.4 4.8-5" />
                        </svg>
                        <span>index.html</span>
                        <span>12.4 kB</span>
                      </li>
                      <li className="is-up">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="8.5" />
                          <path d="m8.4 12.2 2.4 2.4 4.8-5" />
                        </svg>
                        <span>pages.html</span>
                        <span>9.8 kB</span>
                      </li>
                      <li className="is-up">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="8.5" />
                          <path d="m8.4 12.2 2.4 2.4 4.8-5" />
                        </svg>
                        <span>assets/umbra-site.css</span>
                        <span>38.1 kB</span>
                      </li>
                      <li className="is-up">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="8.5" />
                          <path d="m8.4 12.2 2.4 2.4 4.8-5" />
                        </svg>
                        <span>assets/umbra-site.js</span>
                        <span>11.6 kB</span>
                      </li>
                      <li className="is-up">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="8.5" />
                          <path d="m8.4 12.2 2.4 2.4 4.8-5" />
                        </svg>
                        <span>people/</span>
                        <span>6 images</span>
                      </li>
                    </ul>
                    <div className="dep__bar">
                      <i />
                    </div>
                    <div className="dep__foot">
                      <b>halden-row.example</b>
                      <span className="dep__took">Published in 1.4s</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
