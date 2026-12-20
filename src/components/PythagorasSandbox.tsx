import { useState } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';

interface TriplePreset {
  label: string;
  a: number;
  b: number;
}

const PRESETS: TriplePreset[] = [
  { label: '3 - 4 - 5', a: 3, b: 4 },
  { label: '5 - 12 - 13', a: 5, b: 12 },
  { label: '6 - 8 - 10', a: 6, b: 8 },
  { label: '8 - 15 - 17', a: 8, b: 15 },
];

export function PythagorasSandbox() {
  const [sideA, setSideA] = useState<number>(6);
  const [sideB, setSideB] = useState<number>(8);

  const aSq = sideA * sideA;
  const bSq = sideB * sideB;
  const cSq = aSq + bSq;
  const sideC = Math.sqrt(cSq);
  const isExactTriple = Number.isInteger(sideC);

  // Map a (3..12) & b (4..16) proportionally inside SVG canvas
  const originX = 110;
  const originY = 215;
  const maxWidth = 220;
  const maxHeight = 165;
  const scale = Math.min(maxWidth / Math.max(sideB, 4), maxHeight / Math.max(sideA, 3));
  const pxB = sideB * scale;
  const pxA = sideA * scale;

  const topY = originY - pxA;
  const rightX = originX + pxB;

  const formattedC = isExactTriple ? String(sideC) : sideC.toFixed(2);

  return (
    <section className="rounded-2xl border border-[#9fc2ff]/20 bg-[#112046]/95 p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="text-xs font-semibold text-[#72e5f2] mb-1">
            Laboratorium Mini Sebelum Bermain
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Simulasi Interaktif Rumus a² + b² = c²
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setSideA(3);
            setSideB(4);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#dbe6ff] transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset ke 3-4-5
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Stage (Left Zone) */}
        <div className="lg:col-span-7 rounded-xl border border-[#9fc2ff]/15 bg-[#09122b] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#9fb4e0] mb-2">
            <span>Visualisasi Segitiga Siku-Siku Langsung</span>
            <span className="font-mono text-[#72e5f2] tabular-nums">
              {isExactTriple ? 'Tripel Pythagoras Bulat' : 'Akar Kuadrat'}
            </span>
          </div>

          <div className="w-full flex items-center justify-center py-1">
            <svg
              viewBox="0 0 380 260"
              className="w-full max-w-[420px] h-auto select-none"
              role="img"
              aria-label={`Segitiga siku-siku dengan sisi tegak ${sideA} cm, alas ${sideB} cm, dan sisi miring ${formattedC} cm`}
            >
              <defs>
                <pattern
                  id="sandboxGrid"
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.06"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect
                x="6"
                y="6"
                width="368"
                height="248"
                rx="14"
                fill="#070e23"
                stroke="#9fc2ff"
                strokeOpacity="0.14"
              />
              <rect
                x="6"
                y="6"
                width="368"
                height="248"
                rx="14"
                fill="url(#sandboxGrid)"
              />

              {/* Subtle area block preview on side a (left) */}
              <rect
                x={Math.max(18, originX - Math.min(72, pxA * 0.42))}
                y={topY}
                width={Math.min(72, pxA * 0.42)}
                height={pxA}
                fill="#72e5f2"
                fillOpacity="0.12"
                stroke="#72e5f2"
                strokeOpacity="0.35"
                strokeDasharray="4 3"
              />

              {/* Subtle area block preview on side b (bottom) */}
              <rect
                x={originX}
                y={originY}
                width={pxB}
                height={Math.min(34, pxB * 0.22)}
                fill="#56d6a5"
                fillOpacity="0.12"
                stroke="#56d6a5"
                strokeOpacity="0.35"
                strokeDasharray="4 3"
              />

              {/* Main Right Triangle */}
              <polygon
                points={`${originX},${topY} ${originX},${originY} ${rightX},${originY}`}
                fill="#163268"
                fillOpacity="0.65"
                stroke="#72e5f2"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              {/* Hypotenuse */}
              <line
                x1={originX}
                y1={topY}
                x2={rightX}
                y2={originY}
                stroke="#ffd166"
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* 90-degree square */}
              <polyline
                points={`${originX},${originY - 14} ${originX + 14},${originY - 14} ${originX + 14},${originY}`}
                fill="none"
                stroke="#56d6a5"
                strokeWidth="2.2"
              />

              {/* Side Labels */}
              <text
                x={originX - 10}
                y={topY + pxA / 2 + 4}
                textAnchor="end"
                fill="#72e5f2"
                fontSize="13"
                fontWeight="700"
              >
                a = {sideA}
              </text>
              <text
                x={originX + pxB / 2}
                y={originY + 20}
                textAnchor="middle"
                fill="#56d6a5"
                fontSize="13"
                fontWeight="700"
              >
                b = {sideB}
              </text>
              <text
                x={(originX + rightX) / 2 + 10}
                y={(topY + originY) / 2 - 10}
                textAnchor="start"
                fill="#ffd166"
                fontSize="14"
                fontWeight="800"
              >
                c = {formattedC}
              </text>
            </svg>
          </div>
        </div>

        {/* Controls & Live Calculation (Right Zone) */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sliders className="w-4 h-4 text-[#ffd166]" />
              <span>Geser Panjang Sisi Siku-Siku</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <label htmlFor="slider-side-a" className="font-semibold text-[#72e5f2]">
                  Sisi Tegak (a)
                </label>
                <span className="font-mono font-bold text-white tabular-nums">
                  {sideA} cm
                </span>
              </div>
              <input
                id="slider-side-a"
                type="range"
                min={3}
                max={12}
                step={1}
                value={sideA}
                onChange={(e) => setSideA(Number(e.target.value))}
                className="w-full accent-[#72e5f2] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <label htmlFor="slider-side-b" className="font-semibold text-[#56d6a5]">
                  Sisi Alas (b)
                </label>
                <span className="font-mono font-bold text-white tabular-nums">
                  {sideB} cm
                </span>
              </div>
              <input
                id="slider-side-b"
                type="range"
                min={4}
                max={16}
                step={1}
                value={sideB}
                onChange={(e) => setSideB(Number(e.target.value))}
                className="w-full accent-[#56d6a5] cursor-pointer"
              />
            </div>

            {/* Quick Triple Presets */}
            <div className="space-y-2">
              <div className="text-xs text-[#9fb4e0]">
                Coba Tripel Pythagoras Populer:
              </div>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => {
                  const active = sideA === preset.a && sideB === preset.b;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSideA(preset.a);
                        setSideB(preset.b);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#ffd166] text-[#102044]'
                          : 'bg-[#0c1938] text-[#dbe6ff] border border-white/15 hover:border-[#ffd166]/60'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step-by-step live math box */}
          <div className="rounded-xl bg-[#0b1533] border border-[#ffd166]/30 p-4 space-y-2 font-mono text-xs sm:text-sm tabular-nums">
            <div className="text-[#9fb4e0] font-sans text-xs">
              Perhitungan Otomatis Hipotenusa (c):
            </div>
            <div className="text-white">
              c² = <span className="text-[#72e5f2]">{sideA}²</span> +{' '}
              <span className="text-[#56d6a5]">{sideB}²</span> = {aSq} + {bSq} ={' '}
              <span className="text-[#ffd166] font-bold">{cSq}</span>
            </div>
            <div className="text-[#ffd166] font-bold text-base">
              c = √{cSq} = {formattedC} cm
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
