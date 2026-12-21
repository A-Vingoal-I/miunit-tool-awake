import { useId } from 'react'

export function AwakeLandscape() {
  const id = useId()
  return (
    <div className="awake-landscape">
      <svg viewBox="0 0 350 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={id + '-air'} x2="0" y2="1">
            <stop stopColor="var(--sky)" />
            <stop offset=".68" stopColor="var(--horizon)" />
            <stop offset="1" stopColor="var(--haze)" />
          </linearGradient>
          <linearGradient id={id + '-desk'} x2="0" y2="1">
            <stop stopColor="#f0f4fe" />
            <stop offset="1" stopColor="#bfcee7" />
          </linearGradient>
          <linearGradient id={id + '-shell'} x2=".2" y2="1">
            <stop stopColor="#b8c8de" />
            <stop offset="1" stopColor="#536580" />
          </linearGradient>
          <linearGradient id={id + '-oled'} x2=".88" y2="1">
            <stop stopColor="#425779" />
            <stop offset=".58" stopColor="#1e324f" />
            <stop offset="1" stopColor="#12243b" />
          </linearGradient>
          <linearGradient id={id + '-screen'} x2="1" y2=".8">
            <stop stopColor="#c2eeff" />
            <stop offset=".5" stopColor="#58aaff" />
            <stop offset="1" stopColor="#785bd9" />
          </linearGradient>
          <linearGradient id={id + '-pot'}>
            <stop stopColor="#fff8ec" />
            <stop offset="1" stopColor="#c89e85" />
          </linearGradient>
          <linearGradient id={id + '-shine'}>
            <stop stopColor="#fff" stopOpacity=".17" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <path
            id={id + '-tree'}
            d="M0 0l-3 10 2-1-5 9 3-1-5 9 5-1-7 11 9-2v6h2v-6l9 2-7-11 5 1-5-9 3 1-5-9 2 1Z"
          />
          <path
            id={id + '-spark'}
            d="M0-3Q0 0 3 0Q0 0 0 3Q0 0-3 0Q0 0 0-3"
            fill="#fff"
            stroke="#fff"
            strokeWidth=".7"
          />
        </defs>
        <path fill={'url(#' + id + '-air)'} d="M0 0H350V160H0Z" />
        <g data-show="sleep lock">
          <path d="M271 16a15 15 0 1 0 13 22 16 16 0 0 1-13-22Z" fill="#fffae2" />
          <g className="beacon">
            <use href={'#' + id + '-spark'} x="132" y="23" />
            <use href={'#' + id + '-spark'} x="226" y="31" />
            <use href={'#' + id + '-spark'} x="301" y="24" />
            <use href={'#' + id + '-spark'} x="90" y="57" />
          </g>
          <path
            d="M110 40h1M180 17h1M194 30h1M312 48h1M245 12h1M146 45h1M326 12h1M260 52h1"
            stroke="#fff"
            strokeLinecap="round"
            strokeWidth="1.7"
          />
        </g>
        <g data-show="work bright">
          <circle cx="271" cy="35" r="31" fill="#fff4c9" opacity=".3" className="beacon" />
          <circle cx="271" cy="35" r="19" fill="#fff8d9" />
          <path
            d="M166 24q5-1 8 4 0-5 7-7m6 12q4-1 7 3 1-4 5-5"
            fill="none"
            stroke="var(--pine)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
        <g className="clouds" fill="#fff" opacity=".48">
          <path d="M35 47q10-6 22-5 13-17 29-3 16-1 25 8Z" />
          <path d="M278 56q6-5 14-5 7-9 14-5 10-16 26 1 11-2 24 9Z" />
        </g>
        <path
          fill="var(--far)"
          d="M0 93 29 83 51 86 116 54 151 79 196 65 231 82 285 64 301 67 350 38V160H0Z"
        />
        <path fill="var(--near)" d="M0 75Q73 54 148 104T350 61V160H0Z" />
        <path fill="var(--pine)" opacity=".8" d="M0 107q63-22 128 6t123-1l99-27v75H0Z" />
        <g fill="var(--pine)">
          <use href={'#' + id + '-tree'} transform="translate(65 69) scale(1.2)" />
          <use href={'#' + id + '-tree'} transform="translate(78 85) scale(.8)" />
          <use href={'#' + id + '-tree'} x="326" y="69" />
          <use href={'#' + id + '-tree'} transform="translate(344 47) scale(1.6)" />
          <use href={'#' + id + '-tree'} transform="translate(310 80) scale(.78)" />
        </g>
        <path d="M0 122H350V160H0Z" fill={'url(#' + id + '-desk)'} />
        <ellipse cx="214" cy="139" rx="124" ry="7" fill="#456199" opacity=".2" />
        <g transform="translate(103 54)">
          <rect
            x="0"
            width="128"
            height="79"
            rx="6.4"
            fill={'url(#' + id + '-shell)'}
            stroke="#50617e"
            strokeWidth=".8"
          />
          <rect x="1.6" y="1.4" width="124.8" height="77" rx="5.5" fill="#18263c" />
          <rect x="5" y="5" width="118" height="68" rx="2.8" fill={'url(#' + id + '-oled)'} />
          <circle cx="64" cy="3.3" r=".85" fill="#98a6ba" />
          <g data-show="bright">
            <rect x="5" y="5" width="118" height="68" rx="2.8" fill={'url(#' + id + '-screen)'} />
            <path d="M6 59Q26 30 57 46T123 24V72H6Z" fill="#4142b7" opacity=".4" />
            <rect x="21" y="15" width="85" height="47" fill="#f8fcff" rx="4" />
            <path d="M21 24h85" stroke="#d7e1f5" />
            <path
              d="M26 20h.1m4 0h.1m4 0h.1"
              stroke="#7896c6"
              strokeLinecap="round"
              strokeWidth="2.5"
            />
            <rect x="27" y="30" width="20" height="26" fill="#c2ddff" rx="2" />
            <path
              d="M54 33h37M54 40h28M54 47h17"
              stroke="#6b90d3"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path d="m81 43 6 16 3-6 7-1Z" fill="#173667" stroke="#fff" strokeWidth="1.2" />
          </g>
          <path d="M5 7q0-2 3-2h66L26 73H7q-2 0-2-3Z" fill={'url(#' + id + '-shine)'} />
          <g data-show="lock" stroke="#e7f5ff">
            <circle cx="64" cy="38" r="19" fill="#649bff" stroke="none" opacity=".16" />
            <path d="M58 36v-4a6 6 0 0 1 12 0v4" fill="none" strokeWidth="2.3" />
            <rect x="54.5" y="35" width="19" height="14" rx="3.4" fill="#e7f5ff" stroke="none" />
            <path d="M64 41v3" stroke="#42557b" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <g data-show="sleep" fill="#d7dffd">
            <path d="M64 24a15 15 0 1 0 15 21A16 16 0 0 1 64 24" />
            <use href={'#' + id + '-spark'} x="75" y="30" />
            <path
              d="M130 3h7l-7 8h7m4-20h9l-9 10h9"
              stroke="#fff"
              fill="none"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
          <g data-show="work">
            <path
              d="M36 41h12l6-10 10 20 9-28 8 18h12"
              stroke="#75eecc"
              strokeWidth="3.3"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
              className="beacon"
            />
          </g>
          <path d="M0 78h128l11 6q-1 4-8 4H-4q-6 0-7-4Z" fill="#7789a6" />
          <path d="M0 77h128l11 6q-1 2-6 2H-6q-5 0-5-2Z" fill={'url(#' + id + '-desk)'} />
          <path d="M46 83h36q0 2-2 2H48q-2 0-2-2Z" fill="#7589af" />
        </g>
        <g data-show="lock work bright">
          <path
            className="signal"
            d="M238 103Q259 82 280 95"
            fill="none"
            stroke="#fff"
            strokeWidth="2"
            strokeDasharray="3 5"
            strokeLinecap="round"
          />
          <g
            transform="translate(258 88)"
            stroke="#fff"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M-5-5q5-4 10 0M-9-10q9-7 18 0" />
            <circle r="1" fill="#fff" />
          </g>
        </g>
        <g transform="translate(275 87) rotate(6)">
          <rect
            x="0"
            y="0"
            width="28"
            height="54"
            rx="5.5"
            fill="#253957"
            stroke="#7790ad"
            strokeWidth="1"
          />
          <rect x="2" y="2" width="24" height="50" rx="4" fill={'url(#' + id + '-oled)'} />
          <g data-show="lock work bright">
            <rect x="2" y="2" width="24" height="50" rx="4" fill={'url(#' + id + '-screen)'} />
            <circle className="beacon" cx="14" cy="26" r="9" fill="#e4fff8" />
            <path
              d="m10 26 3 3 5-6"
              fill="none"
              stroke="#047e69"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <path data-show="sleep" d="m10 23 8 8m0-8-8 8" stroke="#bec9ef" strokeWidth="2" />
          <path d="M11 4h6" stroke="#243856" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10 49h8" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <g transform="translate(325 119)">
          <path d="M0 4q-2-16-18-22Q-19-4 0 4M-1 6Q14-1 17-15 3-14-1 6" fill="#5faea1" />
          <path d="M0 7Q-14-19 4-28 13-10 0 7" fill="#2f897d" />
          <path d="M-11 0h22L8 18H-8Z" fill={'url(#' + id + '-pot)'} />
          <path d="M-11 1h22" stroke="#f7e4d2" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  )
}
