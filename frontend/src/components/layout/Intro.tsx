/** First-visit intro veil (played once per session by the motion script). */
export default function Intro() {
  return (
    <div className="intro" id="intro" aria-hidden="true">
      <div className="intro__lock">
        <svg
          className="umark intro__mark"
          viewBox="-8 -8 116 116"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Umbra"
        >
          <defs>
            <clipPath id="incL">
              <path d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58 C34.3 64 35 68 36.2 70.9 C50 71.6 70 70.6 86 65.4 C89 64 92.5 60.5 94 55.5 C93.8 79 71 94.8 46 94.8 C24 94.8 5.8 78 5.8 54 Z" />
            </clipPath>
            <clipPath id="incB">
              <path d="M94.3 1 L94.3 51.6 C94.3 57.5 92.3 61.5 88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9 C46 69.2 57 64.5 62.5 56 C65.2 51.5 66 45 66 38 C66 31 66.6 27 67.6 24.5 C69.5 19.5 73 14.5 79 10.2 C84 6.6 89.5 3.5 94.3 1 Z" />
            </clipPath>
            <filter id="inb1" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="1" />
            </filter>
            <filter id="inb2" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
            <filter id="inb3" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.4" />
            </filter>
            <filter id="inb6" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <filter id="inb9" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <linearGradient
              id="ingB"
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
              id="ingRim"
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
              id="ingLow"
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
              id="ingBf"
              x1="0"
              y1="40"
              x2="0"
              y2="74"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".55" />
            </linearGradient>
            <filter id="ingrain" x="0" y="0" width="100%" height="100%">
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
          <g clipPath="url(#incL)">
            <rect x="-8" y="-8" width="116" height="116" fill="#202023" />
            <ellipse
              cx="22"
              cy="20"
              rx="14"
              ry="30"
              fill="#a4a4a8"
              opacity=".85"
              filter="url(#inb9)"
            />
            <ellipse
              cx="29"
              cy="40"
              rx="5"
              ry="22"
              fill="#8e8e93"
              opacity=".6"
              filter="url(#inb6)"
            />
            <ellipse
              cx="66"
              cy="80"
              rx="22"
              ry="9"
              fill="#a2a2a6"
              opacity=".9"
              filter="url(#inb6)"
            />
            <ellipse
              cx="80"
              cy="73"
              rx="10"
              ry="5"
              fill="#c8c8cc"
              opacity=".55"
              filter="url(#inb3)"
            />
            <path
              d="M94.3 1 L94.3 51.6 C94.3 57.5 92.3 61.5 88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9 C46 69.2 57 64.5 62.5 56 C65.2 51.5 66 45 66 38 C66 31 66.6 27 67.6 24.5 C69.5 19.5 73 14.5 79 10.2 C84 6.6 89.5 3.5 94.3 1 Z"
              transform="translate(-.4 2.2)"
              fill="#000"
              opacity=".72"
              filter="url(#inb2)"
            />
            <ellipse
              cx="36"
              cy="70"
              rx="6.5"
              ry="5"
              fill="#000"
              opacity=".75"
              filter="url(#inb3)"
            />
            <path
              d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58 C34.3 64 35 68 36.2 70.9 C50 71.6 70 70.6 86 65.4 C89 64 92.5 60.5 94 55.5 C93.8 79 71 94.8 46 94.8 C24 94.8 5.8 78 5.8 54 Z"
              fill="none"
              stroke="#000"
              strokeWidth="7"
              opacity=".62"
              filter="url(#inb3)"
            />
            <path
              d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58"
              fill="none"
              stroke="#fff"
              strokeWidth="3"
              opacity=".22"
              filter="url(#inb2)"
            />
            <path
              d="M5.8 1.7 C13 3 21 6.5 26.5 10.5 C30.5 13.5 32 17.5 32 23 C32 35 32.5 48 33.6 58"
              fill="none"
              stroke="#fff"
              strokeWidth=".9"
              opacity=".32"
              filter="url(#inb1)"
            />
          </g>
          <path
            d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
            fill="none"
            stroke="#fff"
            strokeWidth="9"
            opacity=".2"
            filter="url(#inb9)"
          />
          <g clipPath="url(#incB)">
            <rect x="-8" y="-8" width="116" height="116" fill="url(#ingB)" />
            <rect x="-8" y="-8" width="116" height="116" fill="url(#ingBf)" />
            <path
              d="M94.3 1 L94.3 51.6 C94.3 57.5 92.3 61.5 88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9 C46 69.2 57 64.5 62.5 56 C65.2 51.5 66 45 66 38 C66 31 66.6 27 67.6 24.5 C69.5 19.5 73 14.5 79 10.2 C84 6.6 89.5 3.5 94.3 1 Z"
              fill="none"
              stroke="#000"
              strokeWidth="7"
              opacity=".5"
              filter="url(#inb3)"
            />
            <path
              d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
              fill="none"
              stroke="#fff"
              strokeWidth="11"
              opacity=".62"
              filter="url(#inb6)"
            />
            <path
              d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
              fill="none"
              stroke="#fff"
              strokeWidth="3.2"
              opacity=".75"
              filter="url(#inb2)"
            />
            <path
              d="M79 10.2 C73 14.5 69.5 19.5 67.6 24.5 C66.6 27 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
              fill="none"
              stroke="#fff"
              strokeWidth="1.2"
              opacity=".9"
              filter="url(#inb1)"
            />
            <path
              d="M88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9"
              fill="none"
              stroke="#fff"
              strokeWidth="2.4"
              opacity=".55"
              filter="url(#inb1)"
            />
            <ellipse
              cx="38.5"
              cy="70.6"
              rx="6"
              ry="3.2"
              fill="#000"
              opacity=".72"
              filter="url(#inb2)"
            />
          </g>
          <path
            d="M68.6 21.6 C67.4 24.6 66 31 66 38 C66 45 65.2 51.5 62.5 56 C57 64.5 46 69.2 36.2 70.9"
            fill="none"
            stroke="url(#ingRim)"
            strokeWidth=".45"
            strokeLinecap="round"
          />
          <path
            d="M88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9"
            fill="none"
            stroke="url(#ingLow)"
            strokeWidth=".42"
          />
          <path
            d="M88.5 64.2 C80 69.8 66 72.4 52 71.9 C45 71.6 40 71.3 36.2 70.9"
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            opacity=".14"
            filter="url(#inb3)"
          />
          <g
            clipPath="url(#incL)"
            opacity=".42"
            style={{ mixBlendMode: "overlay" }}
          >
            <rect
              x="-8"
              y="-8"
              width="116"
              height="116"
              filter="url(#ingrain)"
            />
          </g>
          <g
            clipPath="url(#incB)"
            opacity=".36"
            style={{ mixBlendMode: "overlay" }}
          >
            <rect
              x="-8"
              y="-8"
              width="116"
              height="116"
              filter="url(#ingrain)"
            />
          </g>
        </svg>
        <p className="intro__word">Umbra</p>
      </div>
    </div>
  );
}
