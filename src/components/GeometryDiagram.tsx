import type { DiagramSpec } from '../types/game';

interface GeometryDiagramProps {
  diagram: DiagramSpec;
  mission: string;
}

function LabelPill({
  x,
  y,
  text,
  color,
  anchor = 'middle',
}: {
  x: number;
  y: number;
  text: string;
  color: string;
  anchor?: 'start' | 'middle' | 'end';
}) {
  const approxWidth = Math.max(56, text.length * 7.2 + 16);
  const rx =
    anchor === 'start'
      ? x - 4
      : anchor === 'end'
      ? x - approxWidth + 4
      : x - approxWidth / 2;

  return (
    <g>
      <rect
        x={rx}
        y={y - 13}
        width={approxWidth}
        height={22}
        rx={6}
        fill="#081229"
        fillOpacity="0.92"
        stroke={color}
        strokeWidth="1.4"
      />
      <text
        x={rx + approxWidth / 2}
        y={y + 2}
        textAnchor="middle"
        fill={color}
        fontSize="11.5"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {text}
      </text>
    </g>
  );
}

export function GeometryDiagram({ diagram, mission }: GeometryDiagramProps) {
  const { type, labelA, labelB, labelC, caption } = diagram;

  const isCaveScene = type === 'tunnel' || type === 'cave_light';
  const isOutdoorGreen =
    type === 'tent' ||
    type === 'tree_rope' ||
    type === 'bridge_ditch' ||
    type === 'zipline' ||
    type === 'field' ||
    type === 'park' ||
    type === 'kite' ||
    type === 'compass';

  const skyTop = isCaveScene ? '#0f172a' : isOutdoorGreen ? '#12336b' : '#162d61';
  const skyBottom = isCaveScene ? '#1e293b' : '#254f94';

  return (
    <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#0d193b] p-4 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 text-xs text-[#9fb4e0] mb-2">
        <span className="font-semibold text-[#72e5f2]">{mission}</span>
        <span>Ilustrasi Cerita</span>
      </div>

      <div className="w-full flex items-center justify-center py-1">
        <svg
          viewBox="0 0 380 245"
          className="w-full max-w-[380px] h-auto select-none"
          role="img"
          aria-label={`Ilustrasi ${type}: ${labelA}, ${labelB}, ${labelC}`}
        >
          <defs>
            <linearGradient id="storySkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={skyTop} />
              <stop offset="100%" stopColor={skyBottom} />
            </linearGradient>
            <pattern
              id="storyGrid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.04"
                strokeWidth="1"
              />
            </pattern>
            <clipPath id="sceneClip">
              <rect x="6" y="6" width="368" height="233" rx="14" />
            </clipPath>
          </defs>

          <rect
            x="6"
            y="6"
            width="368"
            height="233"
            rx="14"
            fill="url(#storySkyGrad)"
            stroke="#9fc2ff"
            strokeOpacity="0.22"
          />

          <g clipPath="url(#sceneClip)">
            <rect x="6" y="6" width="368" height="233" fill="url(#storyGrid)" />

            {/* Atmospheric background sun/clouds or cave ceiling */}
            {isCaveScene ? (
              <g>
                <path
                  d="M 6 6 L 374 6 L 374 44 L 330 32 L 290 50 L 235 28 L 190 46 L 135 26 L 85 48 L 36 30 L 6 42 Z"
                  fill="#0b1220"
                />
                <polygon points="315,195 330,152 344,195" fill="#38bdf8" fillOpacity="0.65" />
                <polygon points="338,195 349,165 360,195" fill="#72e5f2" fillOpacity="0.8" />
                <rect x="6" y="195" width="368" height="44" fill="#1e293b" />
              </g>
            ) : (
              <g>
                <circle cx="326" cy="44" r="18" fill="#ffd166" fillOpacity="0.22" />
                <circle cx="326" cy="44" r="11" fill="#ffd166" fillOpacity="0.75" />
                <ellipse cx="75" cy="42" rx="28" ry="10" fill="#dbeafe" fillOpacity="0.16" />
                <ellipse cx="94" cy="37" rx="18" ry="9" fill="#dbeafe" fillOpacity="0.18" />
                <ellipse cx="240" cy="36" rx="22" ry="8" fill="#dbeafe" fillOpacity="0.14" />
                <rect
                  x="6"
                  y="194"
                  width="368"
                  height="45"
                  fill={isOutdoorGreen ? '#1b5e4c' : '#26395e'}
                />
                <line
                  x1="6"
                  y1="194"
                  x2="374"
                  y2="194"
                  stroke={isOutdoorGreen ? '#56d6a5' : '#94a3b8'}
                  strokeOpacity="0.5"
                  strokeWidth="2"
                />
              </g>
            )}

            {/* SCENE 1: TENT */}
            {type === 'tent' && (
              <g>
                <polygon points="32,194 52,140 72,194" fill="#146c53" />
                <polygon points="38,166 52,126 66,166" fill="#1e9c74" />
                <polygon
                  points="106,194 106,68 278,194"
                  fill="#f59e0b"
                  fillOpacity="0.28"
                  stroke="#fbbf24"
                  strokeWidth="2.5"
                />
                <line x1="106" y1="62" x2="106" y2="194" stroke="#e2e8f0" strokeWidth="5" strokeLinecap="round" />
                <polygon points="103,60 124,68 103,76" fill="#ff8190" />
                <line x1="106" y1="68" x2="278" y2="194" stroke="#ffd166" strokeWidth="3.5" />
                <circle cx="278" cy="194" r="4.5" fill="#ffd166" />
                <polyline points="106,178 122,178 122,194" fill="none" stroke="#56d6a5" strokeWidth="2.5" />
                <LabelPill x={100} y={132} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={192} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={208} y={114} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 2: TREE ROPE */}
            {type === 'tree_rope' && (
              <g>
                <rect x="92" y="64" width="18" height="130" rx="4" fill="#7c4d2b" />
                <circle cx="101" cy="56" r="28" fill="#1f8a65" />
                <circle cx="82" cy="66" r="20" fill="#27ab7d" />
                <circle cx="120" cy="66" r="20" fill="#27ab7d" />
                <polygon
                  points="102,72 102,194 276,194"
                  fill="#72e5f2"
                  fillOpacity="0.16"
                />
                <line x1="102" y1="72" x2="102" y2="194" stroke="#72e5f2" strokeWidth="3" />
                <line x1="102" y1="194" x2="276" y2="194" stroke="#56d6a5" strokeWidth="3" />
                <line x1="102" y1="72" x2="276" y2="194" stroke="#ffd166" strokeWidth="3.5" strokeDasharray="6 4" />
                <rect x="272" y="184" width="8" height="16" rx="2" fill="#d97706" />
                <polyline points="102,176 120,176 120,194" fill="none" stroke="#56d6a5" strokeWidth="2.5" />
                <LabelPill x={90} y={134} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={190} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={195} y={114} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 3: BRIDGE OVER DITCH OR RAMP */}
            {(type === 'bridge_ditch' || type === 'ramp') && (
              <g>
                {/* Left platform / dock */}
                <rect x="24" y="76" width="82" height="118" rx="4" fill="#785337" stroke="#b07c52" strokeWidth="2" />
                <rect x="24" y="70" width="82" height="12" rx="3" fill="#b47e4e" />
                {/* Water/ditch for bridge_ditch */}
                {type === 'bridge_ditch' && (
                  <rect x="106" y="182" width="180" height="18" fill="#0ea5e9" fillOpacity="0.5" />
                )}
                {/* Triangle */}
                <polygon points="106,76 106,194 282,194" fill="#72e5f2" fillOpacity="0.18" />
                {/* Wooden ramp plank */}
                <line x1="106" y1="76" x2="282" y2="194" stroke="#ffd166" strokeWidth="7" strokeLinecap="round" />
                <line x1="106" y1="76" x2="282" y2="194" stroke="#925b24" strokeWidth="3" strokeDasharray="8 6" />
                <line x1="106" y1="76" x2="106" y2="194" stroke="#72e5f2" strokeWidth="2.5" />
                <line x1="106" y1="194" x2="282" y2="194" stroke="#56d6a5" strokeWidth="2.5" />
                <polyline points="106,177 123,177 123,194" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <LabelPill x={98} y={136} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={194} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={200} y={114} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 4: LADDER AGAINST WALL */}
            {type === 'ladder' && (
              <g>
                {/* Brick Wall */}
                <rect x="64" y="42" width="44" height="152" rx="3" fill="#7c2d12" stroke="#c2410c" strokeWidth="2" />
                <line x1="64" y1="78" x2="108" y2="78" stroke="#9a3412" strokeWidth="2" />
                <line x1="64" y1="114" x2="108" y2="114" stroke="#9a3412" strokeWidth="2" />
                <line x1="64" y1="150" x2="108" y2="150" stroke="#9a3412" strokeWidth="2" />
                <polygon points="108,66 108,194 274,194" fill="#72e5f2" fillOpacity="0.16" />
                {/* Ladder rails */}
                <line x1="108" y1="66" x2="274" y2="194" stroke="#ffd166" strokeWidth="5" strokeLinecap="round" />
                <line x1="118" y1="58" x2="284" y2="186" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="138" y1="88" x2="147" y2="80" stroke="#fde68a" strokeWidth="3" />
                <line x1="176" y1="118" x2="185" y2="110" stroke="#fde68a" strokeWidth="3" />
                <line x1="214" y1="148" x2="223" y2="140" stroke="#fde68a" strokeWidth="3" />
                <line x1="250" y1="176" x2="259" y2="168" stroke="#fde68a" strokeWidth="3" />
                <polyline points="108,177 125,177 125,194" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <LabelPill x={100} y={132} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={192} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={208} y={108} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 5: ZIPLINE / POLE */}
            {(type === 'zipline' || type === 'pole') && (
              <g>
                {type === 'zipline' ? (
                  <g>
                    <rect x="78" y="68" width="28" height="126" fill="#78350f" />
                    <rect x="70" y="62" width="44" height="12" rx="3" fill="#b45309" />
                  </g>
                ) : (
                  <g>
                    <line x1="102" y1="48" x2="102" y2="194" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
                    <polygon points="105,52 145,62 105,72" fill="#ef4444" />
                  </g>
                )}
                <polygon points="102,68 102,194 280,194" fill="#72e5f2" fillOpacity="0.16" />
                <line x1="102" y1="68" x2="280" y2="194" stroke="#ffd166" strokeWidth="3.5" />
                <circle cx="280" cy="194" r="5" fill="#ffd166" />
                <polyline points="102,177 119,177 119,194" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <LabelPill x={94} y={132} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={192} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={202} y={110} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 6: TUNNEL / CAVE LIGHT */}
            {(type === 'tunnel' || type === 'cave_light') && (
              <g>
                {type === 'cave_light' && (
                  <polygon
                    points="102,66 282,188 260,195 102,195"
                    fill="#fde047"
                    fillOpacity="0.14"
                  />
                )}
                <polygon points="102,66 102,195 276,195" fill="#38bdf8" fillOpacity="0.16" />
                <line x1="102" y1="66" x2="102" y2="195" stroke="#72e5f2" strokeWidth="3" />
                <line x1="102" y1="195" x2="276" y2="195" stroke="#56d6a5" strokeWidth="3" />
                <line x1="102" y1="66" x2="276" y2="195" stroke="#ffd166" strokeWidth="3.5" />
                <circle cx="102" cy="66" r="7" fill="#ffd166" />
                <polygon points="276,174 287,195 265,195" fill="#38bdf8" />
                <polyline points="102,178 119,178 119,195" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <LabelPill x={94} y={132} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={190} y={215} text={labelB} color="#56d6a5" />
                <LabelPill x={202} y={110} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 7: VILLAGE HOUSE ROOF */}
            {type === 'roof' && (
              <g>
                <rect x="92" y="132" width="196" height="62" fill="#f3e8d2" stroke="#cbd5e1" strokeWidth="2" />
                <rect x="172" y="152" width="36" height="42" rx="3" fill="#7c4d2b" />
                <polygon points="74,132 306,132 190,48" fill="#c2410c" stroke="#fdba74" strokeWidth="2.5" />
                <polygon points="190,48 190,132 306,132" fill="#ffd166" fillOpacity="0.22" />
                <line x1="190" y1="48" x2="190" y2="132" stroke="#72e5f2" strokeWidth="3" strokeDasharray="5 3" />
                <line x1="190" y1="48" x2="306" y2="132" stroke="#ffd166" strokeWidth="3.5" />
                <polyline points="190,118 204,118 204,132" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <LabelPill x={182} y={96} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={248} y={152} text={labelB} color="#56d6a5" />
                <LabelPill x={260} y={76} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* SCENE 8: FIELD / PARK / SQUARE */}
            {(type === 'field' || type === 'park' || type === 'square') && (
              <g>
                <rect
                  x={type === 'square' ? 120 : 88}
                  y="54"
                  width={type === 'square' ? 140 : 204}
                  height="136"
                  rx="6"
                  fill={type === 'square' ? '#334155' : '#15803d'}
                  fillOpacity="0.72"
                  stroke="#72e5f2"
                  strokeWidth="2.8"
                />
                {type === 'park' && (
                  <g>
                    <circle cx="120" cy="84" r="6" fill="#f472b6" />
                    <circle cx="136" cy="76" r="5" fill="#fbbf24" />
                    <circle cx="252" cy="158" r="6" fill="#f472b6" />
                    <circle cx="266" cy="166" r="5" fill="#a78bfa" />
                  </g>
                )}
                <line
                  x1={type === 'square' ? 120 : 88}
                  y1="190"
                  x2={type === 'square' ? 260 : 292}
                  y2="54"
                  stroke="#ffd166"
                  strokeWidth="3.5"
                  strokeDasharray="7 4"
                />
                <polyline
                  points={`${type === 'square' ? 120 : 88},173 ${
                    type === 'square' ? 137 : 105
                  },173 ${type === 'square' ? 137 : 105},190`}
                  fill="none"
                  stroke="#56d6a5"
                  strokeWidth="2.4"
                />
                <LabelPill x={type === 'square' ? 112 : 80} y={122} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={190} y={212} text={labelB} color="#56d6a5" />
                <LabelPill x={195} y={114} text={labelC} color="#ffd166" />
              </g>
            )}

            {/* SCENE 9: COMPASS NAVIGATION */}
            {type === 'compass' && (
              <g>
                <path
                  d="M 88 186 L 266 186 L 266 64"
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity="0.45"
                />
                <polygon points="88,186 266,186 266,64" fill="#38bdf8" fillOpacity="0.16" />
                <line x1="88" y1="186" x2="266" y2="186" stroke="#56d6a5" strokeWidth="3.2" />
                <line x1="266" y1="186" x2="266" y2="64" stroke="#72e5f2" strokeWidth="3.2" />
                <line x1="88" y1="186" x2="266" y2="64" stroke="#ffd166" strokeWidth="3.5" strokeDasharray="6 4" />
                <circle cx="88" cy="186" r="6" fill="#56d6a5" />
                <circle cx="266" cy="64" r="6" fill="#ffd166" />
                <polyline points="249,186 249,169 266,169" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                {/* Mini compass rose */}
                <g transform="translate(56,56)">
                  <circle cx="0" cy="0" r="20" fill="#0b1430" stroke="#9fc2ff" strokeOpacity="0.45" />
                  <text x="0" y="-7" textAnchor="middle" fill="#ffd166" fontSize="10" fontWeight="700">U</text>
                  <text x="11" y="4" textAnchor="middle" fill="#56d6a5" fontSize="10" fontWeight="700">T</text>
                </g>
                <LabelPill x={274} y={124} text={labelA} color="#72e5f2" anchor="start" />
                <LabelPill x={176} y={212} text={labelB} color="#56d6a5" />
                <LabelPill x={166} y={108} text={labelC} color="#ffd166" anchor="end" />
              </g>
            )}

            {/* SCENE 10: KITE IN THE SKY */}
            {type === 'kite' && (
              <g>
                <polygon points="104,194 268,194 268,62" fill="#72e5f2" fillOpacity="0.16" />
                <line x1="104" y1="194" x2="268" y2="194" stroke="#56d6a5" strokeWidth="3" />
                <line x1="268" y1="194" x2="268" y2="62" stroke="#72e5f2" strokeWidth="3" strokeDasharray="5 4" />
                <line x1="104" y1="194" x2="268" y2="62" stroke="#ffd166" strokeWidth="3.2" />
                {/* Kite diamond */}
                <polygon points="268,36 286,58 268,80 250,58" fill="#f43f5e" stroke="#ffd166" strokeWidth="2" />
                <polyline points="252,194 252,178 268,178" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <circle cx="104" cy="186" r="6" fill="#38bdf8" />
                <LabelPill x={276} y={128} text={labelA} color="#72e5f2" anchor="start" />
                <LabelPill x={186} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={174} y={108} text={labelC} color="#ffd166" anchor="end" />
              </g>
            )}

            {/* SCENE 11: CLIFF & TREASURE */}
            {type === 'cliff_treasure' && (
              <g>
                <rect x="44" y="64" width="60" height="130" rx="4" fill="#475569" stroke="#94a3b8" strokeWidth="2" />
                <rect x="104" y="182" width="188" height="16" fill="#0ea5e9" fillOpacity="0.55" />
                <polygon points="104,64 104,194 278,194" fill="#ffd166" fillOpacity="0.14" />
                <line x1="104" y1="64" x2="104" y2="194" stroke="#72e5f2" strokeWidth="3" />
                <line x1="104" y1="194" x2="278" y2="194" stroke="#56d6a5" strokeWidth="3" />
                <line x1="104" y1="64" x2="278" y2="194" stroke="#ffd166" strokeWidth="4" strokeDasharray="6 4" />
                {/* Treasure chest on cliff */}
                <rect x="62" y="46" width="26" height="18" rx="3" fill="#d97706" stroke="#fde68a" strokeWidth="1.5" />
                <polyline points="104,177 121,177 121,194" fill="none" stroke="#56d6a5" strokeWidth="2.4" />
                <LabelPill x={96} y={130} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={190} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={202} y={110} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}

            {/* FALLBACK / CLASSIC TRIANGLE */}
            {type === 'triangle' && (
              <g>
                <polygon
                  points="106,58 106,192 276,192"
                  fill="#163268"
                  fillOpacity="0.6"
                  stroke="#72e5f2"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <line x1="106" y1="58" x2="276" y2="192" stroke="#ffd166" strokeWidth="3.5" />
                <polyline points="106,174 124,174 124,192" fill="none" stroke="#56d6a5" strokeWidth="2.5" />
                <LabelPill x={96} y={125} text={labelA} color="#72e5f2" anchor="end" />
                <LabelPill x={192} y={214} text={labelB} color="#56d6a5" />
                <LabelPill x={204} y={108} text={labelC} color="#ffd166" anchor="start" />
              </g>
            )}
          </g>
        </svg>
      </div>

      <p className="text-xs text-[#b9c8e9] text-center mt-1">{caption}</p>
    </div>
  );
}
