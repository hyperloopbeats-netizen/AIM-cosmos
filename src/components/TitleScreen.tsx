interface TitleScreenProps {
  onStart: () => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none bg-gradient-to-r from-[#04070e]/92 via-[#04070e]/45 to-transparent">
      <div className="flex-1 flex items-center px-8 md:px-16">
        <div className="max-w-lg pointer-events-auto">
          {/* Bespoke inline SVG emblem + display lockup */}
          <svg
            viewBox="0 0 380 112"
            className="w-[320px] md:w-[380px] h-auto mb-5"
            aria-label="AIM Cosmos"
            role="img"
          >
            <g transform="translate(8, 12)">
              <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(245,158,11,0.35)" strokeWidth="1.5" />
              <ellipse cx="40" cy="40" rx="38" ry="13" fill="none" stroke="#38bdf8" strokeWidth="1.5" transform="rotate(-24 40 40)" />
              <ellipse cx="40" cy="40" rx="28" ry="10" fill="none" stroke="#f59e0b" strokeWidth="1.4" transform="rotate(32 40 40)" />
              <circle cx="40" cy="40" r="7.5" fill="#f59e0b" />
              <circle cx="40" cy="40" r="3.2" fill="#fff7ed" />
              <circle cx="67" cy="24" r="3.2" fill="#38bdf8" />
              <circle cx="17" cy="57" r="2.2" fill="#e6edf7" />
            </g>
            <text
              x="104"
              y="56"
              fill="#f8fafc"
              fontFamily="Oxanium, sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="2"
            >
              AIM
            </text>
            <text
              x="105"
              y="88"
              fill="#f59e0b"
              fontFamily="Oxanium, sans-serif"
              fontWeight="600"
              fontSize="24"
              letterSpacing="7"
            >
              COSMOS
            </text>
          </svg>

          <p className="text-[15px] leading-relaxed text-slate-300 max-w-sm mb-8">
            Chart an infinite universe where every single pixel is a star system holding billions of suns.
            Design planets, upgrade AETHER-01, and guide 30 autonomous daemons.
          </p>

          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="font-display px-8 py-3.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#05080f] font-semibold tracking-wider text-sm rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f59e0b]"
          >
            Launch Expedition
          </button>
        </div>
      </div>

      <div className="px-8 md:px-16 pb-6 text-xs text-slate-400 tracking-wide">
        WASD Move · Drag Look · E Extract · F Scan · 1–4 Switch Views · P Pause
      </div>
    </div>
  );
}
