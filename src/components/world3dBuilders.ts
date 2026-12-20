import * as THREE from 'three';

export interface OverworldIslandRect {
  islandIndex: number;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

export interface BridgeSegment {
  bridgeIndex: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  halfWidth: number;
}

export interface IslandTheme {
  name: string;
  short: string;
  range: string;
  grassHex: number;
  cliffHex: number;
  earthHex: number;
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  accentHex: number;
}

// 5 Floating Sky Islands at tiered elevations matching the fantasy sky-kingdom composition
export const ISLAND_ELEVATIONS: number[] = [0, 1.4, 2.2, 4.6, 5.4];

function makeIslandRect(
  islandIndex: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number
): OverworldIslandRect {
  return {
    islandIndex,
    cx,
    cz,
    halfW,
    halfD,
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
    y: ISLAND_ELEVATIONS[islandIndex],
  };
}

// Staggered 5-Island Archipelago Layout:
// Pulau 1 (Foreground Left/Center) -> Pulau 2 (Mid-Right Crystal Courtyard) ->
// Pulau 3 (Mid-Left Cottage & Windmill Village) -> Pulau 4 (Center-Back Crystal Arch) ->
// Pulau 5 (Right-Back Grand Royal-Blue Castle)
export const OVERWORLD_ISLANDS: OverworldIslandRect[] = [
  makeIslandRect(0, -2, 8, 10, 10),     // Pulau 1: x [-12, 8], z [-2, 18], y = 0
  makeIslandRect(1, 16, -24, 10, 10),   // Pulau 2: x [6, 26], z [-34, -14], y = 1.4
  makeIslandRect(2, -20, -30, 11, 10),  // Pulau 3: x [-31, -9], z [-40, -20], y = 2.2
  makeIslandRect(3, -4, -66, 11, 10),   // Pulau 4: x [-15, 7], z [-76, -56], y = 4.6
  makeIslandRect(4, 30, -60, 13, 14),   // Pulau 5: x [17, 43], z [-74, -46], y = 5.4
];

// 4 Wooden & Rope Suspension Bridges linking Pulau 1 -> 2 -> 3 -> 4 -> 5
export const OVERWORLD_BRIDGES: BridgeSegment[] = [
  {
    bridgeIndex: 0,
    start: new THREE.Vector3(1.5, ISLAND_ELEVATIONS[0], -1.6),
    end: new THREE.Vector3(11.0, ISLAND_ELEVATIONS[1], -14.4),
    halfWidth: 2.55,
  },
  {
    bridgeIndex: 1,
    start: new THREE.Vector3(6.4, ISLAND_ELEVATIONS[1], -24.5),
    end: new THREE.Vector3(-9.4, ISLAND_ELEVATIONS[2], -28.0),
    halfWidth: 2.55,
  },
  {
    bridgeIndex: 2,
    start: new THREE.Vector3(-16.0, ISLAND_ELEVATIONS[2], -39.6),
    end: new THREE.Vector3(-8.2, ISLAND_ELEVATIONS[3], -56.4),
    halfWidth: 2.55,
  },
  {
    bridgeIndex: 3,
    start: new THREE.Vector3(6.6, ISLAND_ELEVATIONS[3], -64.0),
    end: new THREE.Vector3(17.4, ISLAND_ELEVATIONS[4], -61.0),
    halfWidth: 2.55,
  },
];

export const ISLAND_THEMES: IslandTheme[] = [
  {
    name: 'Pulau 1: Gerbang Langit',
    short: 'Gerbang Langit',
    range: 'Pos 1–4',
    grassHex: 0x6ec534,
    cliffHex: 0x6f748d,
    earthHex: 0x875f3c,
    skyTopHex: 0x2268e6,
    skyHorizonHex: 0xc2e8ff,
    fogHex: 0x99d4fc,
    accentHex: 0x38bdf8,
  },
  {
    name: 'Pulau 2: Altar Kristal Biru',
    short: 'Altar Kristal',
    range: 'Pos 5–8',
    grassHex: 0x73ca38,
    cliffHex: 0x6c718a,
    earthHex: 0x8a613e,
    skyTopHex: 0x246ce8,
    skyHorizonHex: 0xc7ebff,
    fogHex: 0x9fd8fc,
    accentHex: 0x38bdf8,
  },
  {
    name: 'Pulau 3: Desa Kincir Angin',
    short: 'Desa Kincir',
    range: 'Pos 9–12',
    grassHex: 0x68bf34,
    cliffHex: 0x71758e,
    earthHex: 0x8a5d3b,
    skyTopHex: 0x276de8,
    skyHorizonHex: 0xd0eeff,
    fogHex: 0xa4d9fc,
    accentHex: 0xffb938,
  },
  {
    name: 'Pulau 4: Gapura Kristal Ungu',
    short: 'Gapura Kristal',
    range: 'Pos 13–16',
    grassHex: 0x67be42,
    cliffHex: 0x696d88,
    earthHex: 0x7e583b,
    skyTopHex: 0x1e5dd9,
    skyHorizonHex: 0xbde5ff,
    fogHex: 0x93cdf9,
    accentHex: 0xc084fc,
  },
  {
    name: 'Pulau 5: Kastil Kerajaan Awan',
    short: 'Kastil Awan',
    range: 'Pos 17–20',
    grassHex: 0x72c836,
    cliffHex: 0x6c708a,
    earthHex: 0x855c3c,
    skyTopHex: 0x2164e0,
    skyHorizonHex: 0xcceeff,
    fogHex: 0x9ed6fc,
    accentHex: 0xffd166,
  },
];

// Portal Coordinates in the Overworld (centered nicely on each floating island)
export const PORTAL_POSITIONS: Array<{ x: number; y: number; z: number }> = [
  { x: -2, y: ISLAND_ELEVATIONS[0], z: 5.5 },
  { x: 16, y: ISLAND_ELEVATIONS[1], z: -24 },
  { x: -20, y: ISLAND_ELEVATIONS[2], z: -30 },
  { x: -4, y: ISLAND_ELEVATIONS[3], z: -65 },
  { x: 27, y: ISLAND_ELEVATIONS[4], z: -55 },
];

// 4 Pos Tower slots inside each Island Dimension (open 46x46 sanctuary)
export const DIM_TOWER_SLOTS: Array<{ x: number; z: number }> = [
  { x: -11, z: 6 },
  { x: 11, z: 4 },
  { x: 11, z: -11 },
  { x: -11, z: -11 },
];

export const DIM_EXIT_PORTAL = { x: 0, z: 19.5 };
export const DIM_HALF_BOUND = 22.2;

export function evalBridgeHeight(bridge: BridgeSegment, t: number): number {
  const tc = THREE.MathUtils.clamp(t, 0, 1);
  const smooth = tc * tc * (3 - 2 * tc);
  const sag = -Math.sin(tc * Math.PI) * 0.34;
  return bridge.start.y + (bridge.end.y - bridge.start.y) * smooth + sag;
}

function projectOntoBridge(
  x: number,
  z: number,
  b: BridgeSegment
): { t: number; s: number; len: number; lat: number } {
  const dx = b.end.x - b.start.x;
  const dz = b.end.z - b.start.z;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const rx = -uz;
  const rz = ux;
  const px = x - b.start.x;
  const pz = z - b.start.z;
  const s = px * ux + pz * uz;
  const lat = px * rx + pz * rz;
  return { t: s / len, s, len, lat };
}

export function groundHeightAtOverworld(x: number, z: number): number {
  for (let i = 0; i < OVERWORLD_ISLANDS.length; i++) {
    const isl = OVERWORLD_ISLANDS[i];
    if (x >= isl.minX && x <= isl.maxX && z >= isl.minZ && z <= isl.maxZ) {
      return isl.y;
    }
  }
  for (let i = 0; i < OVERWORLD_BRIDGES.length; i++) {
    const b = OVERWORLD_BRIDGES[i];
    const { t, s, len, lat } = projectOntoBridge(x, z, b);
    if (s >= -1.0 && s <= len + 1.0 && Math.abs(lat) <= b.halfWidth + 0.2) {
      return evalBridgeHeight(b, t);
    }
  }
  return 0;
}

export function isInsideOverworld(x: number, z: number): boolean {
  const pad = 0.55;
  for (let i = 0; i < OVERWORLD_ISLANDS.length; i++) {
    const isl = OVERWORLD_ISLANDS[i];
    if (
      x >= isl.minX + pad &&
      x <= isl.maxX - pad &&
      z >= isl.minZ + pad &&
      z <= isl.maxZ - pad
    ) {
      return true;
    }
  }
  for (let i = 0; i < OVERWORLD_BRIDGES.length; i++) {
    const b = OVERWORLD_BRIDGES[i];
    const { s, len, lat } = projectOntoBridge(x, z, b);
    if (s >= -1.2 && s <= len + 1.2 && Math.abs(lat) <= b.halfWidth - 0.38) {
      return true;
    }
  }
  return false;
}

export function clampOverworldMove(
  nx: number,
  nz: number,
  px: number,
  pz: number
): { x: number; z: number } {
  if (isInsideOverworld(nx, nz)) return { x: nx, z: nz };
  if (isInsideOverworld(nx, pz)) return { x: nx, z: pz };
  if (isInsideOverworld(px, nz)) return { x: px, z: nz };
  return { x: px, z: pz };
}

export function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// =========================================================================
// PROCEDURAL STYLIZED FANTASY TEXTURES
// =========================================================================
export interface WorldTextureSet {
  grassMap: THREE.CanvasTexture;
  cliffMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  particleMap: THREE.CanvasTexture;
  disposeAll: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createWorldTextures(maxAnisotropy: number): WorldTextureSet {
  const rand = createSeededRandom(42077);

  // 1. Vibrant Stylized Fantasy Grass Map
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const gCtx = grassCanvas.getContext('2d');
  if (gCtx) {
    gCtx.fillStyle = '#e6f7d4';
    gCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 7 + rand() * 20;
      gCtx.fillStyle =
        rand() > 0.48 ? 'rgba(255,255,235,0.16)' : 'rgba(52,118,32,0.12)';
      gCtx.beginPath();
      gCtx.arc(x, y, r, 0, Math.PI * 2);
      gCtx.fill();
    }
    for (let i = 0; i < 750; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      gCtx.strokeStyle =
        rand() > 0.45 ? 'rgba(248,255,220,0.34)' : 'rgba(42,96,28,0.18)';
      gCtx.lineWidth = 1.4;
      gCtx.beginPath();
      gCtx.moveTo(x, y);
      gCtx.lineTo(x + (rand() - 0.5) * 4, y - 4 - rand() * 5);
      gCtx.stroke();
    }
  }
  const grassMap = finalizeTexture(grassCanvas, 5, 5, maxAnisotropy);

  // 2. Stylized Faceted Cliff Rock Map
  const cliffCanvas = document.createElement('canvas');
  cliffCanvas.width = 256;
  cliffCanvas.height = 256;
  const cCtx = cliffCanvas.getContext('2d');
  if (cCtx) {
    cCtx.fillStyle = '#c2c7d6';
    cCtx.fillRect(0, 0, 256, 256);
    for (let band = 0; band < 12; band++) {
      const y = band * 22;
      cCtx.fillStyle =
        band % 2 === 0 ? 'rgba(62,68,92,0.16)' : 'rgba(240,244,255,0.16)';
      cCtx.fillRect(0, y, 256, 10 + rand() * 8);
    }
    for (let i = 0; i < 130; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const w = 14 + rand() * 32;
      const h = 8 + rand() * 18;
      cCtx.fillStyle =
        rand() > 0.5 ? 'rgba(52,56,78,0.18)' : 'rgba(232,236,248,0.18)';
      cCtx.fillRect(x, y, w, h);
    }
    cCtx.strokeStyle = 'rgba(38,42,64,0.28)';
    cCtx.lineWidth = 1.6;
    for (let i = 0; i < 42; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + (rand() - 0.5) * 28, y + 14 + rand() * 26);
      cCtx.stroke();
    }
  }
  const cliffMap = finalizeTexture(cliffCanvas, 3, 2, maxAnisotropy);

  // 3. Warm Timber Wood Planks Map
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d');
  if (wCtx) {
    wCtx.fillStyle = '#d49558';
    wCtx.fillRect(0, 0, 256, 256);
    for (let p = 0; p < 8; p++) {
      const y = p * 32;
      wCtx.fillStyle =
        p % 2 === 0 ? 'rgba(95,50,20,0.12)' : 'rgba(255,225,180,0.14)';
      wCtx.fillRect(0, y, 256, 30);
      wCtx.fillStyle = 'rgba(65,34,12,0.42)';
      wCtx.fillRect(0, y + 30, 256, 2);
      for (let g = 0; g < 14; g++) {
        wCtx.strokeStyle = 'rgba(84,45,18,0.22)';
        wCtx.lineWidth = 1;
        wCtx.beginPath();
        wCtx.moveTo(0, y + 4 + rand() * 24);
        wCtx.bezierCurveTo(
          85,
          y + rand() * 28,
          170,
          y + rand() * 28,
          256,
          y + 4 + rand() * 24
        );
        wCtx.stroke();
      }
      wCtx.fillStyle = 'rgba(42,30,22,0.55)';
      [18, 238].forEach((nx) => {
        wCtx.beginPath();
        wCtx.arc(nx, y + 8, 2.3, 0, Math.PI * 2);
        wCtx.arc(nx, y + 22, 2.3, 0, Math.PI * 2);
        wCtx.fill();
      });
    }
  }
  const woodMap = finalizeTexture(woodCanvas, 2, 2, maxAnisotropy);

  // 4. Tree Bark Map
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 128;
  barkCanvas.height = 256;
  const bCtx = barkCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#99673f';
    bCtx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 65; i++) {
      const x = rand() * 128;
      bCtx.fillStyle =
        rand() > 0.5 ? 'rgba(52,30,14,0.32)' : 'rgba(225,185,140,0.22)';
      bCtx.fillRect(x, 0, 2 + rand() * 5, 256);
    }
  }
  const barkMap = finalizeTexture(barkCanvas, 2, 2, maxAnisotropy);

  // 5. Castle Cream Ashlar Stone Map
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#efe9db';
    sCtx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const bx = c * 64 + offset;
        const by = r * rowH;
        const shade = Math.floor(220 + rand() * 28);
        sCtx.fillStyle = `rgb(${shade},${shade - 3},${shade - 10})`;
        sCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);
      }
    }
    sCtx.strokeStyle = 'rgba(110,104,96,0.32)';
    sCtx.lineWidth = 2;
    for (let r = 0; r <= rows; r++) {
      sCtx.beginPath();
      sCtx.moveTo(0, r * rowH);
      sCtx.lineTo(256, r * rowH);
      sCtx.stroke();
    }
  }
  const stoneMap = finalizeTexture(stoneCanvas, 2, 2, maxAnisotropy);

  // 6. Warm Sandy Dirt & Stone Cobble Map
  const cobCanvas = document.createElement('canvas');
  cobCanvas.width = 128;
  cobCanvas.height = 128;
  const cbCtx = cobCanvas.getContext('2d');
  if (cbCtx) {
    cbCtx.fillStyle = '#e5c17d';
    cbCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 95; i++) {
      const r = rand();
      cbCtx.fillStyle =
        r > 0.5 ? 'rgba(255,244,210,0.22)' : 'rgba(170,122,64,0.18)';
      cbCtx.beginPath();
      cbCtx.arc(rand() * 128, rand() * 128, 4 + rand() * 9, 0, Math.PI * 2);
      cbCtx.fill();
    }
  }
  const cobbleMap = finalizeTexture(cobCanvas, 2, 2, maxAnisotropy);

  // 7. Flowing Waterfall Streaks Texture (scrolls vertically in animate!)
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 128;
  waterCanvas.height = 256;
  const wtCtx = waterCanvas.getContext('2d');
  if (wtCtx) {
    const wg = wtCtx.createLinearGradient(0, 0, 128, 0);
    wg.addColorStop(0, '#38bdf8');
    wg.addColorStop(0.2, '#7dd3fc');
    wg.addColorStop(0.5, '#38bdf8');
    wg.addColorStop(0.8, '#7dd3fc');
    wg.addColorStop(1, '#38bdf8');
    wtCtx.fillStyle = wg;
    wtCtx.fillRect(0, 0, 128, 256);

    for (let s = 0; s < 42; s++) {
      const sx = rand() * 124;
      const sy = rand() * 256;
      const sh = 24 + rand() * 58;
      wtCtx.fillStyle =
        rand() > 0.35 ? 'rgba(255,255,255,0.68)' : 'rgba(224,242,254,0.45)';
      wtCtx.fillRect(sx, sy, 2 + rand() * 5, sh);
    }
  }
  const waterMap = finalizeTexture(waterCanvas, 1, 2, maxAnisotropy);

  // 8. Soft Radial Glow Particle Sprite
  const partCanvas = document.createElement('canvas');
  partCanvas.width = 64;
  partCanvas.height = 64;
  const pCtx = partCanvas.getContext('2d');
  if (pCtx) {
    const grad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,248,205,0.88)');
    grad.addColorStop(1, 'rgba(255,248,205,0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 64, 64);
  }
  const particleMap = new THREE.CanvasTexture(partCanvas);
  particleMap.colorSpace = THREE.SRGBColorSpace;
  particleMap.needsUpdate = true;

  return {
    grassMap,
    cliffMap,
    woodMap,
    barkMap,
    stoneMap,
    cobbleMap,
    waterMap,
    particleMap,
    disposeAll: () => {
      grassMap.dispose();
      cliffMap.dispose();
      woodMap.dispose();
      barkMap.dispose();
      stoneMap.dispose();
      cobbleMap.dispose();
      waterMap.dispose();
      particleMap.dispose();
    },
  };
}

// =========================================================================
// GRADIENT FANTASY SKY DOME
// =========================================================================
export function createGradientSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x2268e6) },
    uMidColor: { value: new THREE.Color(0x62b4fa) },
    uBottomColor: { value: new THREE.Color(0xd2efff) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos - cameraPosition);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.32, 0.58, h));
        col = mix(col, uTopColor, smoothstep(0.56, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(220, 28, 20), mat);
  return { mesh, uniforms };
}

// =========================================================================
// FLOATING ISLAND 3D MESH (Thick Rounded Turf Overhang + Craggy Faceted Cliff + Floating Shards)
// =========================================================================
export interface BridgeAnchorLocal {
  x: number;
  z: number;
}

export interface FloatingIslandOptions {
  width: number;
  depth: number;
  baseY: number;
  undersideDepth: number;
  grassHex: number;
  cliffHex: number;
  earthHex: number;
  textures: WorldTextureSet;
  seed: number;
  bridgeAnchorsLocal?: BridgeAnchorLocal[];
  addPerimeterTerraces?: boolean;
  addFloatingDebris?: boolean;
}

export function createFloatingIslandBase(opts: FloatingIslandOptions): {
  group: THREE.Group;
  swayParts: Array<{ obj: THREE.Object3D; phase: number; speed: number; amp: number }>;
  grassMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  earthMat: THREE.MeshStandardMaterial;
} {
  const {
    width,
    depth,
    baseY,
    undersideDepth,
    grassHex,
    cliffHex,
    earthHex,
    textures,
    seed,
    bridgeAnchorsLocal = [],
    addPerimeterTerraces = true,
    addFloatingDebris = true,
  } = opts;

  const rand = createSeededRandom(seed);
  const group = new THREE.Group();
  group.position.y = baseY;
  const swayParts: Array<{ obj: THREE.Object3D; phase: number; speed: number; amp: number }> = [];

  const grassMat = new THREE.MeshStandardMaterial({
    color: grassHex,
    map: textures.grassMap,
    roughness: 0.8,
  });
  const turfLipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(grassHex).offsetHSL(0.01, 0.04, -0.06),
    map: textures.grassMap,
    roughness: 0.84,
  });
  const earthMat = new THREE.MeshStandardMaterial({
    color: earthHex,
    map: textures.cliffMap,
    roughness: 0.92,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    color: cliffHex,
    map: textures.cliffMap,
    roughness: 0.86,
    flatShading: true,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: 0x3eb649,
    roughness: 0.72,
    flatShading: true,
  });

  // 1. Organic scalloped oval-plateau top grass surface (matching the rounded overhanging cliff rims)
  const hw = width / 2;
  const hd = depth / 2;
  const ptsCount = 32;
  const perimeterPts: Array<{ x: number; z: number }> = [];

  for (let i = 0; i < ptsCount; i++) {
    const ang = (i / ptsCount) * Math.PI * 2;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    // Super-ellipse blend so playable rectangle corners remain cleanly inside the sculpted organic rim!
    const pow = 0.68;
    const rxBase = Math.sign(cosA) * Math.pow(Math.abs(cosA), pow) * (hw + 2.3);
    const rzBase = Math.sign(sinA) * Math.pow(Math.abs(sinA), pow) * (hd + 2.3);
    const lobe = 1.0 + Math.sin(ang * 5 + seed) * 0.055 + (rand() - 0.5) * 0.04;
    let px = rxBase * lobe;
    let pz = rzBase * lobe;

    // Pull rim inward softly right around bridge attachment sockets so bridges connect seamlessly
    bridgeAnchorsLocal.forEach((ba) => {
      if (Math.hypot(px - ba.x, pz - ba.z) < 4.0) {
        const pull = 0.88;
        px *= pull;
        pz *= pull;
      }
    });
    perimeterPts.push({ x: px, z: pz });
  }

  const grassShape = new THREE.Shape();
  perimeterPts.forEach((pt, idx) => {
    if (idx === 0) grassShape.moveTo(pt.x, -pt.z);
    else grassShape.lineTo(pt.x, -pt.z);
  });
  grassShape.closePath();

  const topGrassGeo = new THREE.ExtrudeGeometry(grassShape, {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.34,
    bevelSize: 0.42,
    bevelSegments: 2,
    curveSegments: 2,
  });
  topGrassGeo.rotateX(-Math.PI / 2);
  const topGrassMesh = new THREE.Mesh(topGrassGeo, grassMat);
  // Top surface sits cleanly at y = 0
  topGrassMesh.position.y = -0.99;
  topGrassMesh.receiveShadow = true;
  topGrassMesh.castShadow = true;
  group.add(topGrassMesh);

  // Thick overhanging mossy grass rim puffs draping slightly down the top cliff lip
  for (let i = 0; i < ptsCount; i += 2) {
    const pt = perimeterPts[i];
    const nearBridge = bridgeAnchorsLocal.some((ba) => Math.hypot(pt.x - ba.x, pt.z - ba.z) < 3.6);
    if (nearBridge) continue;
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.75 + rand() * 0.45, 1),
      turfLipMat
    );
    puff.scale.set(1.35, 0.72, 1.35);
    puff.position.set(pt.x * 0.98, -0.45, pt.z * 0.98);
    puff.receiveShadow = true;
    group.add(puff);
  }

  // 2. Stepped Soil Cushion Layer under grass lip
  const soilGeo = new THREE.ExtrudeGeometry(grassShape, {
    depth: 1.4,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.16,
    bevelSegments: 1,
  });
  soilGeo.rotateX(-Math.PI / 2);
  const soilMesh = new THREE.Mesh(soilGeo, earthMat);
  soilMesh.scale.set(0.95, 1, 0.95);
  soilMesh.position.y = -2.28;
  soilMesh.receiveShadow = true;
  group.add(soilMesh);

  // 3. Sculpted Craggy Faceted Cliff Underside (steep vertical rock pillars + deep tapered bottom spires)
  const radX = hw + 1.4;
  const radZ = hd + 1.4;
  const cragTiers = [
    { topR: 0.96, botR: 0.78, h: undersideDepth * 0.36, yTop: -1.8 },
    { topR: 0.79, botR: 0.48, h: undersideDepth * 0.38, yTop: -1.8 - undersideDepth * 0.32 },
    { topR: 0.48, botR: 0.06, h: undersideDepth * 0.45, yTop: -1.8 - undersideDepth * 0.64 },
  ];
  cragTiers.forEach((tier, tIdx) => {
    const geo = new THREE.CylinderGeometry(tier.topR, tier.botR, tier.h, 12, 2);
    const posAttr = geo.attributes.position;
    for (let vi = 0; vi < posAttr.count; vi++) {
      const vx = posAttr.getX(vi);
      const vy = posAttr.getY(vi);
      const vz = posAttr.getZ(vi);
      const n = 0.86 + Math.sin(vx * 3.9 + vz * 4.5 + seed + tIdx) * 0.17;
      posAttr.setXYZ(vi, vx * radX * n, vy, vz * radZ * n);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, cliffMat);
    m.position.y = tier.yTop - tier.h / 2;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  // Prominent vertical faceted rock buttresses & downward stalactite spires (signature shape in reference image!)
  const pillarCount = 10;
  for (let i = 0; i < pillarCount; i++) {
    const ang = (i / pillarCount) * Math.PI * 2 + rand() * 0.25;
    const distFrac = 0.56 + rand() * 0.28;
    const sx = Math.cos(ang) * radX * distFrac;
    const sz = Math.sin(ang) * radZ * distFrac;
    const spikeH = 3.5 + rand() * (undersideDepth * 0.68);
    const spikeR = 1.2 + rand() * 1.5;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(spikeR, spikeH, 6), cliffMat);
    spike.rotation.x = Math.PI;
    spike.rotation.y = rand() * Math.PI;
    spike.position.set(sx, -2.0 - spikeH * 0.42, sz);
    group.add(spike);
  }

  // 4. Trailing Leafy Green Vine Garlands hanging down the rocky cliffs (prominent on all reference cliffs!)
  for (let i = 0; i < 14; i++) {
    const pt = perimeterPts[Math.floor((i / 14) * perimeterPts.length)];
    const nearBridge = bridgeAnchorsLocal.some((ba) => Math.hypot(pt.x - ba.x, pt.z - ba.z) < 3.8);
    if (nearBridge) continue;

    const vinePivot = new THREE.Group();
    vinePivot.position.set(pt.x * 0.99, -0.35, pt.z * 0.99);
    const len = 2.0 + rand() * 3.4;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3((rand() - 0.5) * 0.25, -len * 0.45, (rand() - 0.5) * 0.25),
      new THREE.Vector3((rand() - 0.5) * 0.38, -len, (rand() - 0.5) * 0.38),
    ]);
    const strand = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 6, 0.08, 5, false),
      vineMat
    );
    vinePivot.add(strand);
    for (let l = 0; l < 5; l++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26 - l * 0.025, 0), vineMat);
      leaf.scale.set(1.2, 0.75, 0.9);
      leaf.position.set(
        (rand() - 0.5) * 0.35,
        -0.25 - l * (len * 0.2),
        (rand() - 0.5) * 0.35
      );
      vinePivot.add(leaf);
    }
    swayParts.push({
      obj: vinePivot,
      phase: rand() * Math.PI * 2,
      speed: 1.3 + rand() * 0.7,
      amp: 0.055,
    });
    group.add(vinePivot);
  }

  // 5. Raised Stepped Grass/Rock Terraces at outer corners
  if (addPerimeterTerraces) {
    const cornerTerraces = [
      { x: -hw - 0.6, z: -hd + 3.4, r: 2.6, h: 0.9 },
      { x: hw + 0.6, z: -hd + 3.4, r: 2.4, h: 0.75 },
      { x: -hw - 0.5, z: hd - 3.4, r: 2.5, h: 0.85 },
      { x: hw + 0.5, z: hd - 3.4, r: 2.6, h: 0.7 },
    ];
    cornerTerraces.forEach((ct, cIdx) => {
      if (bridgeAnchorsLocal.some((ba) => Math.hypot(ct.x - ba.x, ct.z - ba.z) < 4.5)) return;
      const rockLedge = new THREE.Mesh(
        new THREE.CylinderGeometry(ct.r * 0.92, ct.r * 1.12, ct.h, 7),
        cliffMat
      );
      rockLedge.position.set(ct.x, ct.h * 0.5 - 0.05, ct.z);
      rockLedge.rotation.y = cIdx * 0.9;
      rockLedge.castShadow = true;
      rockLedge.receiveShadow = true;

      const grassCap = new THREE.Mesh(
        new THREE.CylinderGeometry(ct.r * 0.98, ct.r * 0.95, 0.3, 7),
        turfLipMat
      );
      grassCap.position.set(ct.x, ct.h + 0.05, ct.z);
      grassCap.rotation.y = cIdx * 0.9;
      grassCap.receiveShadow = true;
      group.add(rockLedge, grassCap);
    });
  }

  // 6. Floating Detached Rock Shards hovering beside the cliffs (signature detail in image!)
  if (addFloatingDebris) {
    for (let d = 0; d < 6; d++) {
      const ang = (d / 6) * Math.PI * 2 + rand() * 0.6;
      const dist = 1.2 + rand() * 0.28;
      const rx = Math.cos(ang) * radX * dist;
      const rz = Math.sin(ang) * radZ * dist;
      const ry = -2.2 - rand() * (undersideDepth * 0.7);
      const shard = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.55 + rand() * 0.65, 0),
        cliffMat
      );
      shard.scale.set(1.0, 1.35 + rand() * 0.5, 0.9);
      shard.position.set(rx, ry, rz);
      shard.rotation.set(rand(), rand(), rand());
      group.add(shard);
      swayParts.push({
        obj: shard,
        phase: rand() * Math.PI * 2,
        speed: 0.7 + rand() * 0.4,
        amp: 0.08,
      });
    }
  }

  return { group, swayParts, grassMat, cliffMat, earthMat };
}

// =========================================================================
// ANIMATED CASCADING WATERFALL OVER CLIFF EDGE
// =========================================================================
export function createCliffWaterfall(opts: {
  x: number;
  y: number;
  z: number;
  rotY: number;
  width: number;
  dropHeight: number;
  textures: WorldTextureSet;
}): { group: THREE.Group; foamRings: THREE.Mesh[] } {
  const { x, y, z, rotY, width, dropHeight, textures } = opts;
  const wf = new THREE.Group();
  wf.position.set(x, y, z);
  wf.rotation.y = rotY;

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    map: textures.waterMap,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.25,
    roughness: 0.7,
    transparent: true,
    opacity: 0.88,
  });
  const rockNotchMat = new THREE.MeshStandardMaterial({
    color: 0x6b7088,
    map: textures.cliffMap,
    roughness: 0.88,
    flatShading: true,
  });

  // Shallow pool / rocky channel lip at top edge
  const topPool = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.05, 0.14, 1.6),
    waterMat
  );
  topPool.position.set(0, 0.04, -0.5);
  wf.add(topPool);

  [-width * 0.56, width * 0.56].forEach((bx) => {
    const bankRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rockNotchMat);
    bankRock.scale.set(0.9, 0.65, 1.2);
    bankRock.position.set(bx, 0.22, -0.15);
    wf.add(bankRock);
  });

  // Curved cascading ribbon pouring out (+Z local) and down (-Y)
  const ribbonGeo = new THREE.PlaneGeometry(width, dropHeight, 4, 10);
  const pos = ribbonGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vy = pos.getY(i); // +dropHeight/2 at top, -dropHeight/2 at bottom
    const t = (dropHeight / 2 - vy) / dropHeight; // 0 at top -> 1 at bottom
    const forwardCurve = Math.min(1.0, Math.sqrt(Math.max(0, t)) * 1.15) * 1.15;
    pos.setZ(i, forwardCurve);
  }
  ribbonGeo.computeVertexNormals();
  const ribbon = new THREE.Mesh(ribbonGeo, waterMat);
  ribbon.position.set(0, -dropHeight / 2 + 0.04, 0.25);
  wf.add(ribbon);

  // Top & bottom misty white foam puffs
  const foamRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const topFoam = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28 + (i % 2) * 0.1, 1),
      foamMat
    );
    topFoam.position.set((i - 1.5) * (width * 0.24), 0.05, 0.35);
    wf.add(topFoam);
    foamRings.push(topFoam);

    const botFoam = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.52 + (i % 2) * 0.18, 1),
      foamMat
    );
    botFoam.position.set((i - 1.5) * (width * 0.28), -dropHeight + 0.3, 1.35);
    wf.add(botFoam);
    foamRings.push(botFoam);
  }

  return { group: wf, foamRings };
}

// =========================================================================
// ANGLED WOODEN & ROPE SUSPENSION BRIDGE (Supports staggered 3D island coords)
// =========================================================================
export function createSuspensionBridge(opts: {
  bridge: BridgeSegment;
  textures: WorldTextureSet;
}): THREE.Group {
  const { bridge, textures } = opts;
  const g = new THREE.Group();

  const plankMat = new THREE.MeshStandardMaterial({
    color: 0xc27e42,
    map: textures.woodMap,
    roughness: 0.76,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x764823,
    map: textures.barkMap,
    roughness: 0.88,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xe6c385,
    roughness: 0.88,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe596,
    emissive: 0xffa62b,
    emissiveIntensity: 1.0,
    roughness: 0.3,
  });

  const dx = bridge.end.x - bridge.start.x;
  const dz = bridge.end.z - bridge.start.z;
  const len = Math.hypot(dx, dz) || 1;
  const yaw = Math.atan2(dx, dz); // local +Z points from start -> end
  const hw = bridge.halfWidth;

  const evalLocalY = (t: number) => evalBridgeHeight(bridge, t);

  const localToWorld = (lx: number, ly: number, t: number) => {
    const s = t * len;
    const ux = dx / len;
    const uz = dz / len;
    const rx = -uz;
    const rz = ux;
    return new THREE.Vector3(
      bridge.start.x + ux * s + rx * lx,
      ly,
      bridge.start.z + uz * s + rz * lx
    );
  };

  // Twin curved wooden stringers underneath planks
  [-hw * 0.65, hw * 0.65].forEach((sx) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push(localToWorld(sx, evalLocalY(t) - 0.18, t));
    }
    const stringer = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.16, 6, false),
      postMat
    );
    g.add(stringer);
  });

  // Individual wooden planks oriented along bridge yaw
  const plankCount = Math.max(18, Math.round(len * 1.45));
  const plankGeo = new THREE.BoxGeometry(hw * 2 - 0.18, 0.18, 0.52);
  for (let i = 0; i <= plankCount; i++) {
    const t = i / plankCount;
    const y = evalLocalY(t);
    const yNext = evalLocalY(Math.min(1, t + 0.03));
    const ds = 0.03 * len;
    const pitch = Math.atan2(yNext - y, ds);

    const plank = new THREE.Mesh(plankGeo, plankMat);
    plank.position.copy(localToWorld(0, y - 0.08, t));
    plank.rotation.order = 'YXZ';
    plank.rotation.y = yaw;
    plank.rotation.x = -pitch * 0.7;
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }

  // Timber anchor posts + sagging ropes on both sides
  [-hw + 0.18, hw - 0.18].forEach((lx) => {
    const postSpots = [0, 0.25, 0.5, 0.75, 1];
    const upperRopePts: THREE.Vector3[] = [];
    const midRopePts: THREE.Vector3[] = [];

    postSpots.forEach((t, pIdx) => {
      const py = evalLocalY(t);
      const isEndPost = pIdx === 0 || pIdx === postSpots.length - 1;
      const postH = isEndPost ? 1.8 : 1.28;

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(isEndPost ? 0.19 : 0.13, isEndPost ? 0.23 : 0.15, postH, 8),
        postMat
      );
      post.position.copy(localToWorld(lx, py + postH / 2 - 0.08, t));
      post.castShadow = true;
      g.add(post);

      if (isEndPost) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 6), postMat);
        cap.position.copy(localToWorld(lx, py + postH - 0.04, t));
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), lanternGlowMat);
        lantern.position.copy(localToWorld(lx, py + postH + 0.18, t));
        g.add(cap, lantern);
      }
    });

    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const py = evalLocalY(t);
      const sag = Math.sin(t * Math.PI) * 0.2;
      upperRopePts.push(localToWorld(lx, py + 1.15 - sag, t));
      midRopePts.push(localToWorld(lx, py + 0.58 - sag * 0.55, t));

      if (i % 2 === 1) {
        const hangerH = 1.15 - sag;
        const hanger = new THREE.Mesh(
          new THREE.CylinderGeometry(0.026, 0.026, hangerH, 5),
          ropeMat
        );
        hanger.position.copy(localToWorld(lx, py + hangerH / 2, t));
        g.add(hanger);
      }
    }

    const topRope = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperRopePts), 18, 0.065, 6, false),
      ropeMat
    );
    const lowRope = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midRopePts), 18, 0.042, 6, false),
      ropeMat
    );
    g.add(topRope, lowRope);
  });

  return g;
}

// =========================================================================
// CHUNKY TIMBER POST-AND-RAIL CLIFF FENCE
// =========================================================================
export function createTimberFenceLine(
  points: THREE.Vector3[],
  textures: WorldTextureSet
): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a24,
    map: textures.barkMap,
    roughness: 0.86,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xb97c43,
    map: textures.woodMap,
    roughness: 0.78,
  });

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = a.distanceTo(b);
    if (len < 0.2) continue;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const ang = Math.atan2(b.x - a.x, b.z - a.z);

    [0.36, 0.74].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, len), railMat);
      rail.position.set(mid.x, mid.y + ry, mid.z);
      rail.rotation.y = ang;
      rail.castShadow = true;
      g.add(rail);
    });

    const segPosts = Math.max(2, Math.floor(len / 3.4) + 1);
    for (let k = 0; k < segPosts; k++) {
      if (i > 0 && k === 0) continue;
      const t = k / (segPosts - 1);
      const px = THREE.MathUtils.lerp(a.x, b.x, t);
      const py = THREE.MathUtils.lerp(a.y, b.y, t);
      const pz = THREE.MathUtils.lerp(a.z, b.z, t);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, 1.02, 7),
        postMat
      );
      post.position.set(px, py + 0.51, pz);
      post.castShadow = true;
      g.add(post);
    }
  }
  return g;
}

// =========================================================================
// WINDING WARM SANDY DIRT FOOTPATH + GREY STEPPING STONES (Just like reference!)
// =========================================================================
export function createWindingFootpath(
  points: THREE.Vector3[],
  stepSpacing: number,
  textures: WorldTextureSet,
  seed = 11
): THREE.Group {
  const g = new THREE.Group();
  const rand = createSeededRandom(seed);
  const curve = new THREE.CatmullRomCurve3(points);
  const totalLen = curve.getLength();
  const dirtCount = Math.max(6, Math.floor(totalLen / 0.85));
  const stoneCount = Math.max(4, Math.floor(totalLen / stepSpacing));

  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0xe3bd76,
    map: textures.cobbleMap,
    roughness: 0.92,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x8f99a6,
    map: textures.cliffMap,
    roughness: 0.82,
    flatShading: true,
  });

  const dirtGeo = new THREE.CylinderGeometry(1.42, 1.55, 0.04, 10);
  for (let i = 0; i <= dirtCount; i++) {
    const p = curve.getPointAt(i / dirtCount);
    const pad = new THREE.Mesh(dirtGeo, dirtMat);
    pad.scale.set(1.05, 1, 0.92);
    pad.position.set(p.x, p.y + 0.02, p.z);
    pad.receiveShadow = true;
    g.add(pad);
  }

  const pebbleGeo = new THREE.CylinderGeometry(0.54, 0.64, 0.08, 7);
  for (let i = 0; i <= stoneCount; i++) {
    const p = curve.getPointAt(i / stoneCount);
    const stone = new THREE.Mesh(pebbleGeo, stoneMat);
    const s = 0.82 + rand() * 0.34;
    stone.scale.set(s * 1.18, 1, s * 0.86);
    stone.rotation.y = rand() * Math.PI;
    stone.position.set(p.x + (rand() - 0.5) * 0.48, p.y + 0.048, p.z);
    stone.receiveShadow = true;
    g.add(stone);
  }
  return g;
}

// =========================================================================
// FOREGROUND COMPASS SIGNPOST, WOODEN CRATES & BARREL (Signature foreground prop!)
// =========================================================================
export function createCompassSignpostAndCrates(textures: WorldTextureSet): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xa46633,
    map: textures.woodMap,
    roughness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e1b,
    map: textures.barkMap,
    roughness: 0.86,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.3,
    metalness: 0.7,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.45,
    metalness: 0.75,
  });

  // Tall wooden post + pointed arrow board + golden compass badge
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 2.35, 8), darkWoodMat);
  post.position.set(0, 1.175, 0);
  post.castShadow = true;

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.56, 0.16), woodMat);
  board.position.set(0.35, 1.78, 0.14);
  board.castShadow = true;

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.45, 4), woodMat);
  tip.rotation.z = -Math.PI / 2;
  tip.scale.set(1, 1, 0.38);
  tip.position.set(1.4, 1.78, 0.14);

  const compassRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), goldMat);
  compassRing.rotation.x = Math.PI / 2;
  compassRing.position.set(0.18, 1.78, 0.22);

  // Wooden crates + barrel tucked at base of signpost
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.85), woodMat);
  crate.position.set(-0.85, 0.39, 0.22);
  crate.rotation.y = 0.25;
  crate.castShadow = true;

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.88, 10), woodMat);
  barrel.position.set(-0.92, 1.22, 0.22);
  barrel.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.1, 10), ironMat);
  band.position.set(-0.92, 1.38, 0.22);

  g.add(post, board, tip, compassRing, crate, barrel, band);
  return g;
}

// =========================================================================
// MULTI-PART STYLIZED FANTASY TREES, BUSHES, FLOWERS & BOULDERS
// =========================================================================
export function createStylizedFantasyTree(opts: {
  scale?: number;
  leafTint?: number;
  style?: 'oak' | 'pine' | 'blossom';
  textures: WorldTextureSet;
  seed?: number;
}): { group: THREE.Group; canopyPivot: THREE.Group } {
  const {
    scale = 1,
    leafTint = 0x52b738,
    style = 'oak',
    textures,
    seed = 7,
  } = opts;
  const rand = createSeededRandom(seed);
  const tree = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7c4f2b,
    map: textures.barkMap,
    roughness: 0.9,
  });

  const trunkH = style === 'pine' ? 1.85 : 1.7;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.38, trunkH, 8),
    trunkMat
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  for (let r = 0; r < 4; r++) {
    const ang = (r / 4) * Math.PI * 2 + rand() * 0.4;
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.16, 0.72, 6),
      trunkMat
    );
    root.position.set(Math.cos(ang) * 0.26, 0.15, Math.sin(ang) * 0.26);
    root.rotation.z = -Math.cos(ang) * 0.95;
    root.rotation.x = Math.sin(ang) * 0.95;
    tree.add(root);
  }

  const canopyPivot = new THREE.Group();
  canopyPivot.position.y = trunkH - 0.15;

  const baseColor = new THREE.Color(leafTint);
  const lightColor = baseColor.clone().offsetHSL(0.02, 0.04, 0.08);
  const leafMat1 = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.74,
    flatShading: true,
  });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: lightColor,
    roughness: 0.7,
    flatShading: true,
  });

  if (style === 'pine') {
    [
      { r: 1.45, h: 1.75, y: 0.78, mat: leafMat1 },
      { r: 1.12, h: 1.5, y: 1.72, mat: leafMat2 },
      { r: 0.76, h: 1.2, y: 2.52, mat: leafMat1 },
    ].forEach((c) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(c.r, c.h, 7), c.mat);
      cone.position.y = c.y;
      cone.rotation.y = rand() * Math.PI;
      cone.castShadow = true;
      canopyPivot.add(cone);
    });
  } else {
    const puffs = [
      { x: 0, y: 1.05, z: 0, r: 1.25, mat: leafMat1 },
      { x: -0.78, y: 0.65, z: 0.35, r: 0.88, mat: leafMat2 },
      { x: 0.78, y: 0.72, z: -0.25, r: 0.86, mat: leafMat1 },
      { x: 0.15, y: 0.7, z: 0.78, r: 0.82, mat: leafMat2 },
      { x: -0.2, y: 1.65, z: -0.15, r: 0.78, mat: leafMat2 },
    ];
    puffs.forEach((pf) => {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(pf.r, 1), pf.mat);
      puff.position.set(pf.x, pf.y, pf.z);
      puff.scale.set(1.1, 0.82, 1.08);
      puff.rotation.y = rand() * Math.PI;
      puff.castShadow = true;
      canopyPivot.add(puff);
    });

    if (style === 'blossom') {
      const petalMat = new THREE.MeshStandardMaterial({
        color: 0xffd1e6,
        emissive: 0xdb2777,
        emissiveIntensity: 0.18,
        roughness: 0.6,
      });
      for (let b = 0; b < 6; b++) {
        const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), petalMat);
        const a = (b / 6) * Math.PI * 2;
        dot.position.set(Math.cos(a) * 1.15, 0.75 + (b % 2) * 0.45, Math.sin(a) * 1.15);
        canopyPivot.add(dot);
      }
    }
  }

  tree.add(canopyPivot);
  tree.scale.setScalar(scale);
  return { group: tree, canopyPivot };
}

export function createBushAndFlowerCluster(
  seed: number,
  grassHex = 0x52b738
): THREE.Group {
  const rand = createSeededRandom(seed);
  const g = new THREE.Group();
  const shrubMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(grassHex).offsetHSL(0, 0.05, -0.04),
    roughness: 0.8,
    flatShading: true,
  });

  for (let i = 0; i < 3; i++) {
    const r = 0.34 + rand() * 0.24;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), shrubMat);
    puff.position.set((i - 1) * 0.34, r * 0.65, (rand() - 0.5) * 0.3);
    puff.scale.y = 0.78;
    g.add(puff);
  }

  const flowerPalette = [0xffffff, 0xf472b6, 0xfef08a, 0x93c5fd];
  for (let f = 0; f < 5; f++) {
    const fCol = flowerPalette[Math.floor(rand() * flowerPalette.length)];
    const flower = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.12, 0),
      new THREE.MeshStandardMaterial({
        color: fCol,
        emissive: fCol,
        emissiveIntensity: 0.16,
        roughness: 0.45,
      })
    );
    flower.position.set((rand() - 0.5) * 1.1, 0.38 + rand() * 0.24, (rand() - 0.5) * 0.65);
    g.add(flower);
  }
  return g;
}

export function createBoulderCluster(
  textures: WorldTextureSet,
  seed: number,
  scale = 1
): THREE.Group {
  const rand = createSeededRandom(seed);
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x7a8096,
    map: textures.cliffMap,
    roughness: 0.86,
    flatShading: true,
  });
  const count = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < count; i++) {
    const r = (i === 0 ? 0.65 : 0.38) * (0.85 + rand() * 0.35);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.scale.set(1.2, 0.75, 1.05);
    rock.position.set(
      i === 0 ? 0 : (rand() - 0.5) * 1.1,
      r * 0.45,
      i === 0 ? 0 : (rand() - 0.5) * 1.0
    );
    rock.rotation.set(rand() * 0.6, rand() * Math.PI, rand() * 0.6);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
  g.scale.setScalar(scale);
  return g;
}

// =========================================================================
// TERRACOTTA VILLAGE COTTAGE WITH DORMER, CHIMNEY SMOKE & ROTATING WINDMILL
// =========================================================================
export function createFantasyCottageGroup(
  roofColor: number,
  textures: WorldTextureSet
): THREE.Group {
  const house = new THREE.Group();
  const foundationMat = new THREE.MeshStandardMaterial({
    color: 0x868c9e,
    map: textures.stoneMap,
    roughness: 0.85,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e1,
    roughness: 0.8,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x7c4824,
    map: textures.woodMap,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.58,
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xfff2b8,
    emissive: 0xffa324,
    emissiveIntensity: 1.15,
    roughness: 0.22,
  });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.95,
    transparent: true,
    opacity: 0.85,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.48, 3.4), foundationMat);
  base.position.y = 0.24;
  base.receiveShadow = true;
  house.add(base);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.75, 2.1, 3.0), wallMat);
  wall.position.y = 1.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  house.add(wall);

  [
    [-1.82, -1.45],
    [1.82, -1.45],
    [-1.82, 1.45],
    [1.82, 1.45],
  ].forEach(([bx, bz]) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.15, 0.2), timberMat);
    beam.position.set(bx, 1.5, bz);
    house.add(beam);
  });

  // Sloped Gable Roof (2 pitched planes + front dormer porch gable!)
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.2, 2.25), roofMat);
  roofL.position.set(0, 3.15, -0.78);
  roofL.rotation.x = -0.58;
  roofL.castShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.2, 2.25), roofMat);
  roofR.position.set(0, 3.15, 0.78);
  roofR.rotation.x = 0.58;
  roofR.castShadow = true;
  house.add(roofL, roofR);

  // Front entry dormer gable + warm glowing arched door
  const dormerWall = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 0.9), wallMat);
  dormerWall.position.set(0.35, 1.65, 1.45);
  const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.15, 4), roofMat);
  dormerRoof.position.set(0.35, 2.95, 1.5);
  dormerRoof.rotation.y = Math.PI / 4;
  dormerRoof.castShadow = true;
  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.14), warmWinMat);
  doorGlow.position.set(0.35, 1.1, 1.9);
  house.add(dormerWall, dormerRoof, doorGlow);

  // Stone Chimney + Rising Smoke Puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.95, 0.62), foundationMat);
  chimney.position.set(-0.95, 3.55, -0.45);
  chimney.castShadow = true;
  house.add(chimney);

  [
    [0, 0.55, 0, 0.28],
    [0.18, 1.05, -0.1, 0.36],
    [0.36, 1.65, -0.18, 0.44],
  ].forEach(([sx, sy, sz, sr]) => {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(sr, 1), smokeMat);
    puff.position.set(-0.95 + sx, 4.55 + sy, -0.45 + sz);
    house.add(puff);
  });

  // Glowing windows on front & sides
  [
    [-1.05, 1.55, 1.52, 0],
    [1.9, 1.55, 0, Math.PI / 2],
    [-1.9, 1.55, 0, Math.PI / 2],
  ].forEach(([wx, wy, wz, ry]) => {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.62, 0.12), timberMat);
    winFrame.position.set(wx, wy, wz);
    winFrame.rotation.y = ry;
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.46, 0.14), warmWinMat);
    winGlass.position.set(wx, wy, wz);
    winGlass.rotation.y = ry;
    house.add(winFrame, winGlass);
  });

  return house;
}

// =========================================================================
// CRYSTAL ARCHWAY SHRINE (Pulau 4 distant elevated island landmark!)
// =========================================================================
export function createCrystalArchShrine(textures: WorldTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xb6becf,
    map: textures.stoneMap,
    roughness: 0.82,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0xa21caf,
    emissiveIntensity: 0.78,
    roughness: 0.18,
    metalness: 0.2,
  });

  // Stepped ruin platform
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 4.6), stoneMat);
  step1.position.y = 0.225;
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 3.4), stoneMat);
  step2.position.y = 0.68;
  g.add(step1, step2);

  // Twin tall carved pillars + lintel arch
  [-1.9, 1.9].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.1, 0.95), stoneMat);
    col.position.set(px, 2.95, 0);
    col.castShadow = true;
    g.add(col);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.95, 1.15), stoneMat);
  lintel.position.set(0, 5.2, 0);
  lintel.castShadow = true;
  g.add(lintel);

  // Towering Magenta/Violet Crystals beside & inside the arch
  [
    [3.8, 2.4, 0.2, 1.35],
    [4.6, 1.6, 0.9, 0.88],
    [-3.7, 1.9, 0.4, 1.05],
    [0, 1.95, 0, 0.85],
  ].forEach(([cx, cy, cz, sc]) => {
    const cry = new THREE.Mesh(new THREE.OctahedronGeometry(sc, 0), crystalMat);
    cry.scale.set(0.72, 2.25, 0.72);
    cry.position.set(cx, cy, cz);
    cry.rotation.z = cx > 0 ? -0.14 : cx < 0 ? 0.14 : 0;
    cry.castShadow = true;
    g.add(cry);
  });

  return g;
}

// =========================================================================
// BLUE GLOWING CRYSTAL ALTAR PEDESTAL (Pulau 2 Courtyard Landmark!)
// =========================================================================
export function createBlueCrystalPedestal(textures: WorldTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe8,
    map: textures.stoneMap,
    roughness: 0.78,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x0284c7,
    emissiveIntensity: 1.05,
    roughness: 0.15,
    metalness: 0.25,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // Tiered circular stone plinth
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.45, 8), stoneMat);
  base1.position.y = 0.225;
  base1.receiveShadow = true;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.3, 0.45, 8), stoneMat);
  base2.position.y = 0.68;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.18, 8, 16), glowMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.95;
  g.add(base1, base2, ring);

  // 4 mini corner lantern posts around altar
  [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.15, 6), stoneMat);
    p.position.set(px, 1.05, pz);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat);
    orb.position.set(px, 1.75, pz);
    g.add(p, orb);
  });

  // Central faceted azure crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), crystalMat);
  crystal.scale.set(0.82, 2.05, 0.82);
  crystal.position.y = 2.45;
  crystal.castShadow = true;
  g.add(crystal);

  return g;
}

// =========================================================================
// GRAND ROYAL-BLUE-SPIRED FANTASY CASTLE ON STONE STAIRS (Pulau 5 Landmark!)
// =========================================================================
export function createFantasyCastleGroup(textures: WorldTextureSet): {
  group: THREE.Group;
  flags: THREE.Mesh[];
} {
  const castle = new THREE.Group();
  const flags: THREE.Mesh[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf1ebd9,
    map: textures.stoneMap,
    roughness: 0.76,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x9fa8ba,
    map: textures.stoneMap,
    roughness: 0.72,
  });
  const royalRoofMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.42,
  });
  const deepBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.28,
    metalness: 0.74,
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b8,
    emissive: 0xffa21f,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  // 1. Wide Raised Stone Terrace + Front Grand Staircase leading up!
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.5, 8.2), trimStoneMat);
  terrace.position.set(0, 0.75, 0);
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  castle.add(terrace);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.3, 3.0 - s * 0.55),
      stoneMat
    );
    step.position.set(0, 0.15 + s * 0.3, 5.2 - s * 0.28);
    step.receiveShadow = true;
    castle.add(step);
  }

  // Twin stair-approach lantern pillars
  [-2.5, 2.5].forEach((lx) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.65, 0.62), trimStoneMat);
    pil.position.set(lx, 0.82, 5.4);
    const orb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.45, 0.38), warmWinMat);
    orb.position.set(lx, 1.88, 5.4);
    castle.add(pil, orb);
  });

  // 2. Main Cream-Stone Keep + Battlements + Central Royal-Blue Keep Spire
  const keep = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.4, 5.0), stoneMat);
  keep.position.set(0, 4.2, -0.3);
  keep.castShadow = true;
  keep.receiveShadow = true;
  castle.add(keep);

  const centralSpireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 4.4, 8), stoneMat);
  centralSpireBase.position.set(0, 8.9, -0.6);
  centralSpireBase.castShadow = true;
  const centralRoof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 3.4, 8), royalRoofMat);
  centralRoof.position.set(0, 12.75, -0.6);
  centralRoof.castShadow = true;
  const centralFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
  centralFinial.position.set(0, 14.65, -0.6);
  castle.add(centralSpireBase, centralRoof, centralFinial);

  const mainPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), goldMat);
  mainPole.position.set(0, 15.1, -0.6);
  const mainFlag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.06), deepBlueMat);
  mainFlag.position.set(0.55, 15.3, -0.6);
  flags.push(mainFlag);
  castle.add(mainPole, mainFlag);

  // 3. 4 Multi-Height Turret Towers with Royal-Blue Conical Roofs & Blue-Gold Flags
  [
    [-5.0, -2.2, 5.6],
    [5.0, -2.2, 5.6],
    [-4.8, 2.3, 4.8],
    [4.8, 2.3, 4.8],
  ].forEach(([tx, tz, th]) => {
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.32, th, 8),
      stoneMat
    );
    tower.position.set(tx, 1.5 + th / 2, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.26, 1.12, 0.48, 8),
      trimStoneMat
    );
    ring.position.set(tx, 1.5 + th, tz);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.44, 2.4, 8), royalRoofMat);
    roof.position.set(tx, 1.5 + th + 1.42, tz);
    roof.castShadow = true;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6), goldMat);
    pole.position.set(tx, 1.5 + th + 2.9, tz);

    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.44, 0.05), deepBlueMat);
    flag.position.set(tx + 0.45, 1.5 + th + 3.1, tz);
    flags.push(flag);

    const tw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.76, 0.26), warmWinMat);
    tw.position.set(tx, 1.5 + th * 0.65, tz + 1.1);

    // Blue & gold heraldic banner on front turrets
    if (tz > 0) {
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 0.08), deepBlueMat);
      banner.position.set(tx, 3.3, tz + 1.24);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
      star.position.set(tx, 3.35, tz + 1.3);
      castle.add(banner, star);
    }

    castle.add(tower, ring, roof, pole, flag, tw);
  });

  // 4. Grand Glowing Golden Arched Gatehouse Entrance
  const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 0.7), trimStoneMat);
  gateFrame.position.set(0, 3.0, 2.35);
  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.35, 0.78), warmWinMat);
  gateDoor.position.set(0, 2.65, 2.38);
  castle.add(gateFrame, gateDoor);

  // Warm windows along Keep facade & Spire
  [-2.1, 2.1].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.22), warmWinMat);
    win.position.set(wx, 5.1, 2.24);
    castle.add(win);
  });
  const topWin = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.25, 0.22), warmWinMat);
  topWin.position.set(0, 8.6, 1.1);
  castle.add(topWin);

  // Golden-trimmed battlements along Keep front wall
  for (let bx = -3.1; bx <= 3.1; bx += 1.04) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.45), trimStoneMat);
    merlon.position.set(bx, 7.15, 2.08);
    const goldCap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.48), goldMat);
    goldCap.position.set(bx, 7.45, 2.08);
    castle.add(merlon, goldCap);
  }

  return { group: castle, flags };
}
