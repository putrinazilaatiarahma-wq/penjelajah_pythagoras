export interface AvatarColorOption {
  id: string;
  label: string;
  hex: string;
  shade: string;
}

export interface AvatarHatOption {
  id: string;
  label: string;
}

export const AVATAR_COLORS: AvatarColorOption[] = [
  { id: 'cyan', label: 'Biru Langit', hex: '#38bdf8', shade: '#0284c7' },
  { id: 'red', label: 'Merah Berani', hex: '#f43f5e', shade: '#be123c' },
  { id: 'green', label: 'Hijau Rimba', hex: '#34d399', shade: '#059669' },
  { id: 'gold', label: 'Emas Kapten', hex: '#fbbf24', shade: '#d97706' },
  { id: 'purple', label: 'Ungu Galaksi', hex: '#a78bfa', shade: '#6d28d9' },
  { id: 'orange', label: 'Oranye Api', hex: '#fb923c', shade: '#c2410c' },
  { id: 'pink', label: 'Merah Muda', hex: '#f472b6', shade: '#be185d' },
  { id: 'teal', label: 'Tosca Laut', hex: '#2dd4bf', shade: '#0f766e' },
];

export const AVATAR_HATS: AvatarHatOption[] = [
  { id: 'none', label: 'Polos' },
  { id: 'explorer', label: 'Topi Rimba' },
  { id: 'crown', label: 'Mahkota' },
  { id: 'antenna', label: 'Antena' },
  { id: 'bandana', label: 'Bando Segitiga' },
];

export function resolveAvatarColor(colorHexOrId?: string): AvatarColorOption {
  return (
    AVATAR_COLORS.find((c) => c.hex === colorHexOrId || c.id === colorHexOrId) ||
    AVATAR_COLORS[0]
  );
}

interface CharacterPreviewSvgProps {
  color: string;
  hat: string;
  size?: number;
}

export function CharacterPreviewSvg({
  color,
  hat,
  size = 96,
}: CharacterPreviewSvgProps) {
  const palette = resolveAvatarColor(color);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 110 120"
      className="select-none shrink-0"
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="56" cy="110" rx="28" ry="6" fill="#050b18" fillOpacity="0.55" />

      {/* Backpack */}
      <rect
        x="18"
        y="46"
        width="18"
        height="40"
        rx="8"
        fill={palette.shade}
        stroke="#0f172a"
        strokeWidth="3"
      />

      {/* Legs */}
      <rect
        x="34"
        y="84"
        width="16"
        height="22"
        rx="6"
        fill={palette.shade}
        stroke="#0f172a"
        strokeWidth="3"
      />
      <rect
        x="58"
        y="84"
        width="16"
        height="22"
        rx="6"
        fill={palette.hex}
        stroke="#0f172a"
        strokeWidth="3"
      />

      {/* Main Crewmate / Explorer Body */}
      <rect
        x="30"
        y="30"
        width="50"
        height="62"
        rx="24"
        fill={palette.hex}
        stroke="#0f172a"
        strokeWidth="3"
      />

      {/* Visor */}
      <rect
        x="48"
        y="42"
        width="34"
        height="20"
        rx="10"
        fill="#a5f3fc"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <ellipse cx="69" cy="48" rx="8" ry="3.2" fill="#ffffff" fillOpacity="0.85" />

      {/* Hats */}
      {hat === 'explorer' && (
        <g>
          <ellipse
            cx="55"
            cy="30"
            rx="30"
            ry="6"
            fill="#c28e50"
            stroke="#0f172a"
            strokeWidth="2.5"
          />
          <path
            d="M 38 30 C 40 16, 70 16, 72 30 Z"
            fill="#d9a464"
            stroke="#0f172a"
            strokeWidth="2.5"
          />
        </g>
      )}
      {hat === 'crown' && (
        <polygon
          points="37,30 41,14 50,23 55,11 60,23 69,14 73,30"
          fill="#ffd166"
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {hat === 'antenna' && (
        <g>
          <line
            x1="55"
            y1="30"
            x2="55"
            y2="13"
            stroke="#cbd5e1"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle
            cx="55"
            cy="12"
            r="6"
            fill="#72e5f2"
            stroke="#0f172a"
            strokeWidth="2.5"
          />
        </g>
      )}
      {hat === 'bandana' && (
        <g>
          <rect
            x="29"
            y="28"
            width="52"
            height="10"
            rx="4"
            fill="#ffd166"
            stroke="#0f172a"
            strokeWidth="2.5"
          />
          <polygon
            points="55,18 48,30 62,30"
            fill="#56d6a5"
            stroke="#0f172a"
            strokeWidth="2"
          />
        </g>
      )}
    </svg>
  );
}

interface CharacterPickerProps {
  selectedColor: string;
  selectedHat: string;
  onChangeColor: (hex: string) => void;
  onChangeHat: (hatId: string) => void;
  compact?: boolean;
}

export function CharacterPicker({
  selectedColor,
  selectedHat,
  onChangeColor,
  onChangeHat,
  compact = false,
}: CharacterPickerProps) {
  return (
    <div
      className={`rounded-2xl border border-[#9fc2ff]/20 bg-[#0b1533]/90 ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      } space-y-4`}
    >
      <div className="flex items-center gap-4">
        <div className="rounded-xl bg-[#132552] border border-white/10 p-2 flex items-center justify-center">
          <CharacterPreviewSvg
            color={selectedColor}
            hat={selectedHat}
            size={compact ? 72 : 84}
          />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#72e5f2]">
            Pilih Karakter Penjelajah
          </div>
          <div className="text-sm sm:text-base font-bold text-white truncate">
            {resolveAvatarColor(selectedColor).label}
          </div>
          <p className="text-xs text-[#9fb4e0] mt-0.5">
            Karakter ini terlihat langsung oleh semua temanmu di pulau.
          </p>
        </div>
      </div>

      {/* Color Picker */}
      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-[#dbe6ff]">Warna Kostum</div>
        <div className="flex flex-wrap gap-2">
          {AVATAR_COLORS.map((c) => {
            const active = selectedColor === c.hex;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onChangeColor(c.hex)}
                title={c.label}
                aria-label={`Pilih warna ${c.label}`}
                className={`w-8 h-8 rounded-full border-2 transition-transform ${
                  active
                    ? 'border-white scale-110 ring-2 ring-[#ffd166]'
                    : 'border-white/25 hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Hat / Accessory Picker */}
      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-[#dbe6ff]">Aksesori Kepala</div>
        <div className="flex flex-wrap gap-1.5">
          {AVATAR_HATS.map((h) => {
            const active = selectedHat === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => onChangeHat(h.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#ffd166] text-[#102044]'
                    : 'bg-[#14254d] text-[#dbe6ff] border border-white/10 hover:border-[#ffd166]/50'
                }`}
              >
                {h.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
