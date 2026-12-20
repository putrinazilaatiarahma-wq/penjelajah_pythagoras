import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Compass,
  Navigation,
  Sparkles,
  ArrowUp,
  Palette,
  Users,
  DoorOpen,
} from 'lucide-react';
import type { PlayerPos3D, PlayerRecord } from '../types/game';
import {
  ISLAND_ELEVATIONS,
  OVERWORLD_ISLANDS,
  OVERWORLD_BRIDGES,
  ISLAND_THEMES,
  PORTAL_POSITIONS,
  DIM_TOWER_SLOTS,
  DIM_EXIT_PORTAL,
  DIM_HALF_BOUND,
  groundHeightAtOverworld,
  clampOverworldMove,
  createSeededRandom,
  createWorldTextures,
  createGradientSkyDome,
  createFloatingIslandBase,
  createCliffWaterfall,
  createSuspensionBridge,
  createTimberFenceLine,
  createWindingFootpath,
  createCompassSignpostAndCrates,
  createStylizedFantasyTree,
  createBushAndFlowerCluster,
  createBoulderCluster,
  createFantasyCottageGroup,
  createCrystalArchShrine,
  createBlueCrystalPedestal,
  createFantasyCastleGroup,
} from './world3dBuilders';

interface PythagorasWorld3DProps {
  mode?: 'waiting' | 'playing';
  currentQuestionIndex: number;
  answeredCount: number;
  hasArrivedAtCurrent?: boolean;
  isCurrentAnswered: boolean;
  isChallengeOpen: boolean;
  myUid: string;
  myName?: string;
  myColor?: string;
  myHat?: string;
  players: PlayerRecord[];
  onOpenChallenge: () => void;
  onReachStation?: (questionIndex: number) => void;
  onOpenCharacterPicker?: () => void;
  onCollectExploreCoin?: () => void;
  onSyncPosition?: (pos: PlayerPos3D) => void;
  landscapeFit?: boolean;
  cssRotated90?: boolean;
}

// Kept exported for compatibility; maps each of 20 stations to its dimension slot
export const STATION_POSITIONS: Array<{ x: number; y: number; z: number }> = Array.from(
  { length: 20 },
  (_, idx) => {
    const slot = DIM_TOWER_SLOTS[idx % 4];
    return { x: slot.x, y: 0, z: slot.z };
  }
);

// Pre-allocated math helpers outside render loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _arrowTarget = new THREE.Vector3();
const _tmpSkyTop = new THREE.Color();
const _tmpSkyHoriz = new THREE.Color();
const _tmpFogCol = new THREE.Color();

interface AvatarParts {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  outfitKey: string;
  walkPhase: number;
  prevX: number;
  prevZ: number;
}

function parseColorNumber(hexStr?: string, fallback = 0x38bdf8): number {
  if (!hexStr) return fallback;
  const cleaned = hexStr.replace('#', '');
  const parsed = parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function drawPosSignCanvas(
  canvas: HTMLCanvasElement,
  num: number,
  state: 'waiting' | 'active' | 'done' | 'upcoming' | 'solved_active'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const bg =
    state === 'active'
      ? 'rgba(255, 209, 102, 0.96)'
      : state === 'done' || state === 'solved_active'
      ? 'rgba(16, 185, 129, 0.94)'
      : state === 'waiting'
      ? 'rgba(14, 116, 144, 0.92)'
      : 'rgba(15, 28, 66, 0.9)';
  const border =
    state === 'active'
      ? '#ffffff'
      : state === 'done' || state === 'solved_active'
      ? '#d1fae5'
      : state === 'waiting'
      ? '#72e5f2'
      : '#93c5fd';
  const textColor = state === 'active' ? '#102044' : '#ffffff';
  const subColor =
    state === 'active'
      ? '#451a03'
      : state === 'done' || state === 'solved_active'
      ? '#ecfdf5'
      : '#cbd5e1';

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(10, 8, canvas.width - 20, canvas.height - 16, 20);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`POS ${num}`, canvas.width / 2, 40);

  ctx.fillStyle = subColor;
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  const subText =
    state === 'active'
      ? 'TUJUAN AKTIF'
      : state === 'done' || state === 'solved_active'
      ? 'SELESAI ✓'
      : state === 'waiting'
      ? 'MENARA SOAL'
      : 'BERIKUTNYA';
  ctx.fillText(subText, canvas.width / 2, 70);
}

function createPosSignSprite(
  num: number,
  state: 'waiting' | 'active' | 'done' | 'upcoming' | 'solved_active'
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  drawPosSignCanvas(canvas, num, state);
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.0, 1.12, 1);
  sprite.position.set(0, 6.85, 0);
  return { sprite, texture, canvas };
}

function createBannerSprite(
  title: string,
  subtitle: string,
  borderColor = '#ffd166'
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 104;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  drawBannerCanvas(canvas, title, subtitle, borderColor);
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.6, 1.32, 1);
  sprite.position.set(0, 5.2, 0);
  return { sprite, texture, canvas };
}

function drawBannerCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  borderColor: string
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(11, 20, 48, 0.93)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(10, 8, canvas.width - 20, canvas.height - 16, 20);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = borderColor;
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, canvas.width / 2, 42);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, canvas.width / 2, 74);
}

function createNameTagSprite(name: string, isMe: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = isMe ? 'rgba(12, 27, 59, 0.92)' : 'rgba(11, 20, 48, 0.85)';
    ctx.strokeStyle = isMe ? '#ffd166' : '#72e5f2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(14, 12, canvas.width - 28, canvas.height - 24, 18);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isMe ? '#ffd166' : '#ffffff';
    const label = name.length > 15 ? name.slice(0, 14) + '…' : name;
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.25, 0.52, 1);
  sprite.position.set(0, 2.72, 0);
  return sprite;
}

function disposeGroupResources(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
}

function createAmongExplorerAvatar(
  suitColorHex: string,
  hatId: string,
  playerName: string,
  isMe: boolean
): AvatarParts {
  const group = new THREE.Group();
  const suitNum = parseColorNumber(suitColorHex, 0x38bdf8);

  const suitMat = new THREE.MeshStandardMaterial({
    color: suitNum,
    roughness: 0.42,
    metalness: 0.12,
  });
  const shadeColor = new THREE.Color(suitNum).multiplyScalar(0.72);
  const packMat = new THREE.MeshStandardMaterial({
    color: shadeColor,
    roughness: 0.52,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: 0x0e7490,
    emissiveIntensity: 0.28,
    roughness: 0.15,
    metalness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.28,
    metalness: 0.72,
  });
  const explorerHatMat = new THREE.MeshStandardMaterial({
    color: 0xd9a464,
    roughness: 0.75,
    metalness: 0.05,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.7, 0);
  const leftLegMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.68, 0.36),
    packMat
  );
  leftLegMesh.position.y = -0.34;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.7, 0);
  const rightLegMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.68, 0.36),
    suitMat
  );
  rightLegMesh.position.y = -0.34;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  group.add(rightLeg);

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.46, 0.62, 6, 14),
    suitMat
  );
  body.position.y = 1.24;
  body.castShadow = true;
  group.add(body);

  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.7, 0.28),
    packMat
  );
  backpack.position.set(0, 1.24, 0.42);
  backpack.castShadow = true;
  group.add(backpack);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.32, 0.22),
    visorMat
  );
  visor.position.set(0, 1.46, -0.4);
  visor.castShadow = true;
  group.add(visor);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.54, 1.25, 0);
  const leftArmMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    suitMat
  );
  leftArmMesh.position.y = -0.18;
  leftArm.add(leftArmMesh);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.54, 1.25, 0);
  const rightArmMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    suitMat
  );
  rightArmMesh.position.y = -0.18;
  rightArm.add(rightArmMesh);
  group.add(rightArm);

  if (hatId === 'explorer') {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 0.08, 16),
      explorerHatMat
    );
    brim.position.y = 1.98;
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 0.32, 14),
      explorerHatMat
    );
    crown.position.y = 2.14;
    crown.castShadow = true;
    group.add(brim, crown);
  } else if (hatId === 'crown') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.34, 0.24, 6),
      goldMat
    );
    base.position.y = 2.04;
    base.castShadow = true;
    group.add(base);
  } else if (hatId === 'antenna') {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5 })
    );
    stem.position.y = 2.12;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 12),
      visorMat
    );
    orb.position.y = 2.34;
    group.add(stem, orb);
  } else if (hatId === 'bandana') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.07, 8, 20),
      goldMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.78;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13, 0),
      new THREE.MeshStandardMaterial({
        color: 0x56d6a5,
        emissive: 0x059669,
        emissiveIntensity: 0.4,
      })
    );
    gem.position.set(0, 1.85, -0.44);
    group.add(band, gem);
  }

  if (playerName) {
    group.add(createNameTagSprite(playerName, isMe));
  }

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 20),
    new THREE.MeshBasicMaterial({
      color: 0x050914,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    outfitKey: `${suitColorHex}|${hatId}|${playerName}`,
    walkPhase: 0,
    prevX: 0,
    prevZ: 0,
  };
}

interface AnimatedAnimal {
  kind: 'sheep' | 'duck' | 'bunny' | 'deer' | 'butterfly';
  group: THREE.Group;
  originX: number;
  originZ: number;
  radius: number;
  speed: number;
  phase: number;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
}

function createSheepMesh(): THREE.Group {
  const g = new THREE.Group();
  const woolMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), woolMat);
  body.scale.set(1.0, 0.85, 1.25);
  body.position.y = 0.66;
  body.castShadow = true;

  const puff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), woolMat);
  puff.position.set(0, 0.84, 0.12);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.38), skinMat);
  head.position.set(0, 0.76, -0.58);

  const legGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.38, 6);
  [
    [-0.2, 0.19, -0.28],
    [0.2, 0.19, -0.28],
    [-0.2, 0.19, 0.28],
    [0.2, 0.19, 0.28],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, skinMat);
    leg.position.set(lx, ly, lz);
    g.add(leg);
  });

  g.add(body, puff, head);
  return g;
}

function createDuckMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.65 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.55 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bodyMat);
  body.scale.set(0.9, 0.75, 1.3);
  body.position.y = 0.24;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), headMat);
  head.position.set(0, 0.56, -0.28);

  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.18), beakMat);
  beak.position.set(0, 0.53, -0.44);

  g.add(body, head, beak);
  return g;
}

function createBunnyMesh(furHex = 0xfef3c7): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), furMat);
  body.scale.set(0.9, 0.85, 1.15);
  body.position.y = 0.25;
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), furMat);
  head.position.set(0, 0.46, -0.21);

  const earGeo = new THREE.CapsuleGeometry(0.05, 0.22, 4, 6);
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(-0.08, 0.72, -0.19);
  earL.rotation.z = 0.14;
  const earR = new THREE.Mesh(earGeo, furMat);
  earR.position.set(0.08, 0.72, -0.19);
  earR.rotation.z = -0.14;

  g.add(body, head, earL, earR);
  return g;
}

function createDeerMesh(): THREE.Group {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0xc2783e, roughness: 0.78 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 1.12), coatMat);
  body.position.y = 0.86;
  body.castShadow = true;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.52, 8), coatMat);
  neck.position.set(0, 1.2, -0.44);
  neck.rotation.x = 0.25;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.25, 0.44), coatMat);
  head.position.set(0, 1.48, -0.6);

  const antlerGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.38, 6);
  const antL = new THREE.Mesh(antlerGeo, antlerMat);
  antL.position.set(-0.13, 1.72, -0.52);
  antL.rotation.z = 0.3;
  const antR = new THREE.Mesh(antlerGeo, antlerMat);
  antR.position.set(0.13, 1.72, -0.52);
  antR.rotation.z = -0.3;

  const legGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6);
  [
    [-0.18, 0.3, -0.4],
    [0.18, 0.3, -0.4],
    [-0.18, 0.3, 0.4],
    [0.18, 0.3, 0.4],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, ly, lz);
    g.add(leg);
  });

  g.add(body, neck, head, antL, antR);
  return g;
}

function createButterflyMesh(wingHex: number): {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
} {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.04, 0.2, 4, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  body.rotation.x = Math.PI / 2;

  const wingMat = new THREE.MeshStandardMaterial({
    color: wingHex,
    emissive: wingHex,
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
    roughness: 0.4,
  });
  const wingGeo = new THREE.CircleGeometry(0.22, 8);
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(-0.17, 0, 0);
  wingL.rotation.x = -Math.PI / 2;
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.position.set(0.17, 0, 0);
  wingR.rotation.x = -Math.PI / 2;

  g.add(body, wingL, wingR);
  return { group: g, wingL, wingR };
}

export function PythagorasWorld3D({
  mode = 'playing',
  currentQuestionIndex,
  answeredCount,
  hasArrivedAtCurrent = false,
  isCurrentAnswered,
  isChallengeOpen,
  myUid,
  myName = 'Kamu',
  myColor = '#38bdf8',
  myHat = 'explorer',
  players,
  onOpenChallenge,
  onReachStation,
  onOpenCharacterPicker,
  onCollectExploreCoin,
  onSyncPosition,
  landscapeFit = false,
  cssRotated90 = false,
}: PythagorasWorld3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const joystickRef = useRef<HTMLDivElement | null>(null);

  const [currentZoneUi, setCurrentZoneUi] = useState<string>('overworld');
  const [portalFlashText, setPortalFlashText] = useState<string | null>(null);
  const [nearActiveTarget, setNearActiveTarget] = useState(false);
  const [distanceToTarget, setDistanceToTarget] = useState(0);
  const [localCoinsCollected, setLocalCoinsCollected] = useState(0);
  const [webglError, setWebglError] = useState(false);

  const modeRef = useRef(mode);
  const currentQRef = useRef(currentQuestionIndex);
  const hasArrivedRef = useRef(hasArrivedAtCurrent);
  const isChallengeOpenRef = useRef(isChallengeOpen);
  const isCurrentAnsweredRef = useRef(isCurrentAnswered);
  const playersRef = useRef(players);
  const myUidRef = useRef(myUid);
  const cssRotated90Ref = useRef(cssRotated90);
  const myOutfitRef = useRef({ name: myName, color: myColor, hat: myHat });
  const callbacksRef = useRef({
    onOpenChallenge,
    onReachStation,
    onCollectExploreCoin,
    onSyncPosition,
  });

  modeRef.current = mode;
  currentQRef.current = currentQuestionIndex;
  hasArrivedRef.current = hasArrivedAtCurrent;
  isChallengeOpenRef.current = isChallengeOpen;
  isCurrentAnsweredRef.current = isCurrentAnswered;
  playersRef.current = players;
  myUidRef.current = myUid;
  cssRotated90Ref.current = cssRotated90;
  myOutfitRef.current = { name: myName, color: myColor, hat: myHat };
  callbacksRef.current = {
    onOpenChallenge,
    onReachStation,
    onCollectExploreCoin,
    onSyncPosition,
  };

  const keysRef = useRef<Record<string, boolean>>({});
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const jumpRequestRef = useRef(false);
  const resetToIslandStartRef = useRef(false);
  const manualToggleDimensionRef = useRef<'enter_active' | 'exit_overworld' | null>(null);
  const arrivalTriggeredForQRef = useRef<number>(-1);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!portalFlashText) return;
    const t = setTimeout(() => setPortalFlashText(null), 1500);
    return () => clearTimeout(t);
  }, [portalFlashText]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const textures = createWorldTextures(
      isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy())
    );

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(ISLAND_THEMES[0].fogHex);
    scene.background = skyColor;
    const sceneFog = new THREE.Fog(ISLAND_THEMES[0].fogHex, 46, 175);
    scene.fog = sceneFog;

    const skyDome = createGradientSkyDome();
    skyDome.uniforms.uTopColor.value.setHex(ISLAND_THEMES[0].skyTopHex);
    skyDome.uniforms.uBottomColor.value.setHex(ISLAND_THEMES[0].skyHorizonHex);
    skyDome.uniforms.uMidColor.value
      .copy(skyDome.uniforms.uTopColor.value)
      .lerp(skyDome.uniforms.uBottomColor.value, 0.55);
    scene.add(skyDome.mesh);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      300
    );

    // Balanced sunny fantasy sky-kingdom lighting rig
    const hemiLight = new THREE.HemisphereLight(0xe6f6ff, 0x457034, 1.18);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0c7, 2.25);
    keyLight.position.set(26, 40, 22);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 165;
    keyLight.shadow.camera.left = -38;
    keyLight.shadow.camera.right = 38;
    keyLight.shadow.camera.top = 38;
    keyLight.shadow.camera.bottom = -38;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x93d8ff, 0.72);
    rimLight.position.set(-24, 18, -32);
    scene.add(rimLight);

    // Wind-animated foliage/vine targets, waterfall foams & billowing cumulus clouds
    const swayParts: Array<{ obj: THREE.Object3D; phase: number; speed: number; amp: number }> = [];
    const waterfallFoams: THREE.Mesh[] = [];
    const floatingClouds: Array<{ group: THREE.Group; baseX: number; baseY: number; speed: number; phase: number }> = [];

    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      transparent: true,
      opacity: 0.95,
      flatShading: true,
    });
    const mistCloudMat = new THREE.MeshStandardMaterial({
      color: 0xeaf6ff,
      roughness: 0.96,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });

    function createStylizedCloud(scale: number, isLowerMist = false): THREE.Group {
      const cg = new THREE.Group();
      const mat = isLowerMist ? mistCloudMat : cloudMat;
      [
        [0, 0, 0, 2.4, 1.05, 1.6],
        [-1.9, -0.2, 0.2, 1.6, 0.85, 1.25],
        [2.0, -0.15, -0.1, 1.75, 0.88, 1.35],
        [0.4, 0.65, 0.1, 1.45, 0.82, 1.15],
      ].forEach(([px, py, pz, rx, ry, rz]) => {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
        puff.scale.set(rx, ry, rz);
        puff.position.set(px, py, pz);
        cg.add(puff);
      });
      cg.scale.setScalar(scale);
      return cg;
    }

    // Billowing horizon cumulus clouds + soft cloud sea beneath floating islands
    const cloudRand = createSeededRandom(8841);
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const isMist = i % 3 === 0;
      const c = createStylizedCloud(
        isMist ? 3.2 + cloudRand() * 2.4 : 1.35 + cloudRand() * 1.4,
        isMist
      );
      const bx = side * (24 + cloudRand() * 44);
      const by = isMist ? -15 - cloudRand() * 10 : 8 + cloudRand() * 16;
      c.position.set(bx, by, 18 - i * 5.8);
      scene.add(c);
      floatingClouds.push({
        group: c,
        baseX: bx,
        baseY: by,
        speed: 0.2 + cloudRand() * 0.22,
        phase: cloudRand() * Math.PI * 2,
      });
    }

    // Soft bright cloud-sea mist beneath archipelago
    const mistStrata = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 380),
      new THREE.MeshBasicMaterial({
        color: 0xdff2ff,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      })
    );
    mistStrata.rotation.x = -Math.PI / 2;
    mistStrata.position.set(0, -24, -45);
    scene.add(mistStrata);

    // Sparkling floating dust-motes / firefly particles
    const particleCount = 150;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleBase = new Float32Array(particleCount * 3);
    const pRand = createSeededRandom(9913);
    for (let i = 0; i < particleCount; i++) {
      const px = (pRand() - 0.5) * 64;
      const py = 0.8 + pRand() * 13;
      const pz = 18 - pRand() * 165;
      particleBase[i * 3] = px;
      particleBase[i * 3 + 1] = py;
      particleBase[i * 3 + 2] = pz;
      particlePositions[i * 3] = px;
      particlePositions[i * 3 + 1] = py;
      particlePositions[i * 3 + 2] = pz;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.62,
      map: textures.particleMap,
      color: 0xffe89a,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkleParticles = new THREE.Points(particleGeo, particleMat);
    sparkleParticles.frustumCulled = false;
    scene.add(sparkleParticles);

    // =========================================================================
    // WORLD 1: OVERWORLD (5 Floating Sky Islands + Rope Suspension Bridges)
    // =========================================================================
    const overworldGroup = new THREE.Group();
    scene.add(overworldGroup);

    // Warm golden Sun Disc & soft outer halo
    const sunGroup = new THREE.Group();
    sunGroup.position.set(54, 42, -172);
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(8.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff0b3 })
    );
    const sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(12.5, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    sunGroup.add(sunDisc, sunHalo);
    overworldGroup.add(sunGroup);

    const fenceWoodMat = new THREE.MeshStandardMaterial({
      color: 0x7c4e28,
      map: textures.barkMap,
      roughness: 0.86,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xb97f47,
      map: textures.woodMap,
      roughness: 0.78,
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe694,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });

    // Build the 4 Angled Rope & Timber Suspension Bridges
    OVERWORLD_BRIDGES.forEach((bridge) => {
      overworldGroup.add(createSuspensionBridge({ bridge, textures }));
    });

    // Build the 5 Staggered Floating Sky Islands + Cliff Waterfalls + Fences + Paths
    OVERWORLD_ISLANDS.forEach((isl, iIdx) => {
      const theme = ISLAND_THEMES[iIdx];
      const baseY = isl.y;
      const w = isl.halfW * 2;
      const d = isl.halfD * 2;

      // Local coordinates of any bridge endpoints attached to this island
      const bridgeAnchorsLocal: Array<{ x: number; z: number }> = [];
      OVERWORLD_BRIDGES.forEach((b) => {
        if (b.bridgeIndex === iIdx) {
          bridgeAnchorsLocal.push({ x: b.start.x - isl.cx, z: b.start.z - isl.cz });
        }
        if (b.bridgeIndex + 1 === iIdx) {
          bridgeAnchorsLocal.push({ x: b.end.x - isl.cx, z: b.end.z - isl.cz });
        }
      });

      const islandBase = createFloatingIslandBase({
        width: w,
        depth: d,
        baseY,
        undersideDepth: 12.5 + iIdx * 1.2,
        grassHex: theme.grassHex,
        cliffHex: theme.cliffHex,
        earthHex: theme.earthHex,
        textures,
        seed: 350 + iIdx * 83,
        bridgeAnchorsLocal,
        addPerimeterTerraces: true,
        addFloatingDebris: true,
      });
      islandBase.group.position.x = isl.cx;
      islandBase.group.position.z = isl.cz;
      swayParts.push(...islandBase.swayParts);
      overworldGroup.add(islandBase.group);

      // Natural non-symmetrical shrubs, wildflowers & rocks along outer margins
      const fRand = createSeededRandom(910 + iIdx * 137);
      const portalPos = PORTAL_POSITIONS[iIdx];
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2 + fRand() * 0.35;
        const fx = isl.cx + Math.cos(ang) * (isl.halfW - 1.6 - fRand() * 2.2);
        const fz = isl.cz + Math.sin(ang) * (isl.halfD - 1.6 - fRand() * 2.2);
        if (Math.hypot(fx - portalPos.x, fz - portalPos.z) < 4.5) continue;
        if (k % 2 === 0) {
          const bush = createBushAndFlowerCluster(700 + iIdx * 31 + k, theme.grassHex);
          bush.position.set(fx, baseY, fz);
          overworldGroup.add(bush);
        } else {
          const rock = createBoulderCluster(textures, 800 + iIdx * 23 + k, 0.75 + fRand() * 0.45);
          rock.position.set(fx, baseY, fz);
          overworldGroup.add(rock);
        }
      }
    });

    // Helper for island fences + dirt/stone paths matching the reference image
    const y0 = ISLAND_ELEVATIONS[0];
    const y1 = ISLAND_ELEVATIONS[1];
    const y2 = ISLAND_ELEVATIONS[2];
    const y3 = ISLAND_ELEVATIONS[3];
    const y4 = ISLAND_ELEVATIONS[4];

    // PULAU 1 (Foreground Terrace): Compass Signpost, Crates, Barrel, Wooden Fence, Winding Path & Waterfall
    const fgProps = createCompassSignpostAndCrates(textures);
    fgProps.position.set(-7.6, y0, 11.2);
    fgProps.rotation.y = 0.32;
    overworldGroup.add(fgProps);

    overworldGroup.add(
      createTimberFenceLine(
        [
          new THREE.Vector3(-11.4, y0, 14.8),
          new THREE.Vector3(-11.4, y0, 0.5),
          new THREE.Vector3(-3.0, y0, -1.6),
        ],
        textures
      ),
      createTimberFenceLine(
        [
          new THREE.Vector3(4.5, y0, -1.6),
          new THREE.Vector3(7.6, y0, 0.8),
          new THREE.Vector3(7.6, y0, 15.8),
        ],
        textures
      ),
      createWindingFootpath(
        [
          new THREE.Vector3(-2.8, y0, 15.5),
          new THREE.Vector3(-3.6, y0, 10.5),
          new THREE.Vector3(PORTAL_POSITIONS[0].x, y0, PORTAL_POSITIONS[0].z),
          new THREE.Vector3(1.5, y0, -1.4),
        ],
        1.4,
        textures,
        101
      )
    );
    const p1Trees: Array<[number, number, number, number, number, 'oak' | 'pine' | 'blossom']> = [
      [-9.8, y0, 4.5, 1.15, 0x56b938, 'oak'],
      [5.8, y0, 12.2, 1.05, 0x4ca934, 'oak'],
      [-8.5, y0, -0.5, 0.92, 0x3b9a43, 'pine'],
    ];
    p1Trees.forEach(([tx, ty, tz, sc, tint, style], idx) => {
      const t = createStylizedFantasyTree({ scale: sc, leafTint: tint, style, textures, seed: 100 + idx });
      t.group.position.set(tx, ty, tz);
      overworldGroup.add(t.group);
      swayParts.push({ obj: t.canopyPivot, phase: idx * 1.1, speed: 1.55, amp: 0.045 });
    });

    // PULAU 2 (Mid-Right Courtyard): Blue Crystal Altar Pedestal, Twin Waterfalls, Fences & Lantern Pillars
    const blueAltar = createBlueCrystalPedestal(textures);
    blueAltar.position.set(22.2, y1, -20.5);
    overworldGroup.add(blueAltar);

    const wf2A = createCliffWaterfall({
      x: 11.2,
      y: y1,
      z: -13.6,
      rotY: 0.15,
      width: 2.3,
      dropHeight: 15.5,
      textures,
    });
    const wf2B = createCliffWaterfall({
      x: 25.4,
      y: y1,
      z: -14.2,
      rotY: 0.28,
      width: 2.6,
      dropHeight: 16.5,
      textures,
    });
    overworldGroup.add(wf2A.group, wf2B.group);
    waterfallFoams.push(...wf2A.foamRings, ...wf2B.foamRings);

    overworldGroup.add(
      createTimberFenceLine(
        [
          new THREE.Vector3(6.6, y1, -18.5),
          new THREE.Vector3(6.6, y1, -14.4),
          new THREE.Vector3(8.5, y1, -14.4),
        ],
        textures
      ),
      createTimberFenceLine(
        [
          new THREE.Vector3(14.5, y1, -33.4),
          new THREE.Vector3(25.4, y1, -33.4),
          new THREE.Vector3(25.4, y1, -24.5),
        ],
        textures
      ),
      createWindingFootpath(
        [
          new THREE.Vector3(11.0, y1, -14.6),
          new THREE.Vector3(16.0, y1, -20.5),
          new THREE.Vector3(PORTAL_POSITIONS[1].x, y1, PORTAL_POSITIONS[1].z),
          new THREE.Vector3(6.6, y1, -24.5),
        ],
        1.4,
        textures,
        202
      )
    );
    const p2Trees: Array<[number, number, number, number, number, 'oak' | 'pine' | 'blossom']> = [
      [9.4, y1, -29.8, 1.15, 0x5bc03a, 'oak'],
      [23.5, y1, -30.5, 1.0, 0x3b9a43, 'pine'],
      [18.8, y1, -16.8, 0.92, 0x62c63d, 'oak'],
    ];
    p2Trees.forEach(([tx, ty, tz, sc, tint, style], idx) => {
      const t = createStylizedFantasyTree({ scale: sc, leafTint: tint, style, textures, seed: 200 + idx });
      t.group.position.set(tx, ty, tz);
      overworldGroup.add(t.group);
      swayParts.push({ obj: t.canopyPivot, phase: idx * 1.4, speed: 1.6, amp: 0.045 });
    });

    // PULAU 3 (Mid-Left Village): Terracotta Cottage + Chimney Smoke, Rotating Windmill, Fences & Waterfall
    const owP3Cottage = createFantasyCottageGroup(0xe05a33, textures);
    owP3Cottage.position.set(-25.6, y2, -26.5);
    owP3Cottage.rotation.y = 0.65;
    overworldGroup.add(owP3Cottage);

    const owMillHub = new THREE.Group();
    const millBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.72, 5.6, 8),
      new THREE.MeshStandardMaterial({ color: 0xf7efe0, map: textures.stoneMap, roughness: 0.78 })
    );
    millBase.position.set(-25.8, y2 + 2.8, -35.2);
    millBase.castShadow = true;
    const millRoof = new THREE.Mesh(
      new THREE.ConeGeometry(1.48, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe05a33, roughness: 0.56 })
    );
    millRoof.position.set(-25.8, y2 + 6.4, -35.2);
    millRoof.castShadow = true;
    owMillHub.position.set(-25.8, y2 + 4.8, -33.7);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      map: textures.woodMap,
      roughness: 0.65,
    });
    for (let b = 0; b < 4; b++) {
      const piv = new THREE.Group();
      piv.rotation.z = (b * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), fenceWoodMat);
      spar.position.y = 1.3;
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.0, 0.05), bladeMat);
      sail.position.set(0.25, 1.4, 0);
      piv.add(spar, sail);
      owMillHub.add(piv);
    }
    overworldGroup.add(millBase, millRoof, owMillHub);

    const wf3 = createCliffWaterfall({
      x: -17.0,
      y: y2,
      z: -19.2,
      rotY: 0.12,
      width: 2.3,
      dropHeight: 17.5,
      textures,
    });
    overworldGroup.add(wf3.group);
    waterfallFoams.push(...wf3.foamRings);

    overworldGroup.add(
      createTimberFenceLine(
        [
          new THREE.Vector3(-30.5, y2, -21.0),
          new THREE.Vector3(-19.5, y2, -20.5),
          new THREE.Vector3(-10.0, y2, -23.5),
        ],
        textures
      ),
      createWindingFootpath(
        [
          new THREE.Vector3(-9.6, y2, -28.0),
          new THREE.Vector3(-16.5, y2, -28.5),
          new THREE.Vector3(PORTAL_POSITIONS[2].x, y2, PORTAL_POSITIONS[2].z),
          new THREE.Vector3(-16.0, y2, -39.4),
        ],
        1.4,
        textures,
        303
      )
    );
    const p3Trees: Array<[number, number, number, number, number, 'oak' | 'pine' | 'blossom']> = [
      [-29.2, y2, -22.2, 1.25, 0x56b938, 'oak'],
      [-28.5, y2, -31.0, 1.05, 0x3b9a43, 'pine'],
      [-12.2, y2, -36.5, 0.98, 0x4ca934, 'pine'],
    ];
    p3Trees.forEach(([tx, ty, tz, sc, tint, style], idx) => {
      const t = createStylizedFantasyTree({ scale: sc, leafTint: tint, style, textures, seed: 300 + idx });
      t.group.position.set(tx, ty, tz);
      overworldGroup.add(t.group);
      swayParts.push({ obj: t.canopyPivot, phase: idx * 1.2, speed: 1.5, amp: 0.04 });
    });

    // PULAU 4 (Center-Back Elevated Island): Stone Ruin Arch + Purple Crystals + Giant Central Waterfall!
    const archShrine = createCrystalArchShrine(textures);
    archShrine.position.set(-4.0, y3, -72.8);
    overworldGroup.add(archShrine);

    const wf4 = createCliffWaterfall({
      x: -4.0,
      y: y3,
      z: -55.2,
      rotY: 0,
      width: 3.1,
      dropHeight: 21.5,
      textures,
    });
    overworldGroup.add(wf4.group);
    waterfallFoams.push(...wf4.foamRings);

    overworldGroup.add(
      createWindingFootpath(
        [
          new THREE.Vector3(-8.2, y3, -56.6),
          new THREE.Vector3(-5.5, y3, -61.5),
          new THREE.Vector3(PORTAL_POSITIONS[3].x, y3, PORTAL_POSITIONS[3].z),
          new THREE.Vector3(6.4, y3, -64.0),
        ],
        1.4,
        textures,
        404
      )
    );
    const p4Trees: Array<[number, number, number, number, number, 'oak' | 'pine' | 'blossom']> = [
      [-13.2, y3, -71.5, 1.12, 0x3b9a43, 'pine'],
      [4.5, y3, -72.0, 1.15, 0x358f3d, 'pine'],
      [-12.8, y3, -60.5, 1.0, 0x56b938, 'pine'],
      [3.8, y3, -59.5, 0.95, 0x4ca934, 'oak'],
    ];
    p4Trees.forEach(([tx, ty, tz, sc, tint, style], idx) => {
      const t = createStylizedFantasyTree({ scale: sc, leafTint: tint, style, textures, seed: 400 + idx });
      t.group.position.set(tx, ty, tz);
      overworldGroup.add(t.group);
      swayParts.push({ obj: t.canopyPivot, phase: idx * 1.6, speed: 1.5, amp: 0.045 });
    });

    // PULAU 5 (Right-Back Towering Citadel): Grand Royal-Blue-Spired Fantasy Castle on Wide Stone Stairs!
    const { group: grandCastle, flags: castleFlags } = createFantasyCastleGroup(textures);
    grandCastle.position.set(30.5, y4, -66.8);
    grandCastle.rotation.y = -0.18;
    overworldGroup.add(grandCastle);

    const castleLight = new THREE.PointLight(0xffbe55, 2.4, 30, 1.4);
    castleLight.position.set(29.5, y4 + 5.2, -61.0);
    overworldGroup.add(castleLight);

    const wf5 = createCliffWaterfall({
      x: 34.5,
      y: y4,
      z: -45.2,
      rotY: 0.14,
      width: 3.0,
      dropHeight: 22.0,
      textures,
    });
    overworldGroup.add(wf5.group);
    waterfallFoams.push(...wf5.foamRings);

    overworldGroup.add(
      createWindingFootpath(
        [
          new THREE.Vector3(17.6, y4, -61.0),
          new THREE.Vector3(23.0, y4, -58.0),
          new THREE.Vector3(PORTAL_POSITIONS[4].x, y4, PORTAL_POSITIONS[4].z),
          new THREE.Vector3(29.5, y4, -61.5),
        ],
        1.4,
        textures,
        505
      )
    );
    const p5Trees: Array<[number, number, number, number, number, 'oak' | 'pine' | 'blossom']> = [
      [19.2, y4, -50.2, 1.15, 0x56b938, 'oak'],
      [40.4, y4, -53.0, 1.05, 0x3b9a43, 'pine'],
      [19.6, y4, -71.0, 1.08, 0xf9a8d4, 'blossom'],
      [40.8, y4, -70.0, 1.08, 0x3b9a43, 'pine'],
    ];
    p5Trees.forEach(([tx, ty, tz, sc, tint, style], idx) => {
      const t = createStylizedFantasyTree({ scale: sc, leafTint: tint, style, textures, seed: 500 + idx });
      t.group.position.set(tx, ty, tz);
      overworldGroup.add(t.group);
      swayParts.push({ obj: t.canopyPivot, phase: idx * 1.1, speed: 1.4, amp: 0.04 });
    });

    // Mid-Sky Charming Mini Cottage+Waterfall Island & Orbiting Decorative Islets (matches reference background!)
    const midMini = createFloatingIslandBase({
      width: 8.5,
      depth: 8.5,
      baseY: -3.4,
      undersideDepth: 8.0,
      grassHex: 0x6ec534,
      cliffHex: 0x6f748d,
      earthHex: 0x875f3c,
      textures,
      seed: 2150,
      addPerimeterTerraces: false,
    });
    midMini.group.position.set(-4.5, -3.4, -44);
    swayParts.push(...midMini.swayParts);
    overworldGroup.add(midMini.group);
    const midMiniCottage = createFantasyCottageGroup(0xe05a33, textures);
    midMiniCottage.scale.setScalar(0.75);
    midMiniCottage.position.set(-4.5, -3.4, -44.8);
    const midMiniWf = createCliffWaterfall({
      x: -2.5,
      y: -3.4,
      z: -39.2,
      rotY: 0,
      width: 1.6,
      dropHeight: 11.5,
      textures,
    });
    overworldGroup.add(midMiniCottage, midMiniWf.group);
    waterfallFoams.push(...midMiniWf.foamRings);

    const miniIslandSpots = [
      { x: -24, y: 1.2, z: 2, w: 6.2, d: 6.2, theme: 0, tree: 'oak' as const },
      { x: 25, y: -1.8, z: -2, w: 5.5, d: 5.8, theme: 1, tree: 'pine' as const },
      { x: -37, y: 4.5, z: -48, w: 6.8, d: 6.4, theme: 2, tree: 'oak' as const },
      { x: 46, y: 6.5, z: -40, w: 6.2, d: 6.0, theme: 4, tree: 'pine' as const },
      { x: -18, y: 7.2, z: -84, w: 6.6, d: 6.5, theme: 3, tree: 'blossom' as const },
    ];
    miniIslandSpots.forEach((mi, idx) => {
      const th = ISLAND_THEMES[mi.theme];
      const base = createFloatingIslandBase({
        width: mi.w,
        depth: mi.d,
        baseY: mi.y,
        undersideDepth: 6.8,
        grassHex: th.grassHex,
        cliffHex: th.cliffHex,
        earthHex: th.earthHex,
        textures,
        seed: 2200 + idx * 43,
        addPerimeterTerraces: false,
      });
      base.group.position.x = mi.x;
      base.group.position.z = mi.z;
      swayParts.push(...base.swayParts);
      overworldGroup.add(base.group);

      const mt = createStylizedFantasyTree({
        scale: 0.85,
        leafTint: 0x52b738,
        style: mi.tree,
        textures,
        seed: 2500 + idx,
      });
      mt.group.position.set(mi.x, mi.y, mi.z);
      overworldGroup.add(mt.group);
      swayParts.push({ obj: mt.canopyPivot, phase: idx * 0.8, speed: 1.5, amp: 0.045 });
    });

    // 5 Overworld Portal Archways (positioned at each island's center PORTAL_POSITIONS)
    interface OverworldPortalVisual {
      group: THREE.Group;
      ringMat: THREE.MeshStandardMaterial;
      swirlMat: THREE.MeshBasicMaterial;
      beam: THREE.Mesh;
      bannerCanvas: HTMLCanvasElement;
      bannerTexture: THREE.CanvasTexture;
      lastState: string;
    }
    const overworldPortals: OverworldPortalVisual[] = [];

    PORTAL_POSITIONS.forEach((pt, idx) => {
      const theme = ISLAND_THEMES[idx];
      const pg = new THREE.Group();
      pg.position.set(pt.x, pt.y, pt.z);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.55, 2.85, 0.22, 20),
        new THREE.MeshStandardMaterial({ color: 0x334155, map: textures.stoneMap, roughness: 0.55 })
      );
      pad.position.y = 0.11;
      pg.add(pad);

      const ringMat = new THREE.MeshStandardMaterial({
        color: theme.accentHex,
        emissive: theme.accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      });
      const portalArch = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.22, 10, 28), ringMat);
      portalArch.position.y = 2.2;
      pg.add(portalArch);

      const swirlMat = new THREE.MeshBasicMaterial({
        color: theme.accentHex,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.95, 24), swirlMat);
      swirl.position.y = 2.2;
      pg.add(swirl);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.5, 13, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        })
      );
      beam.position.y = 6.6;
      beam.visible = false;
      pg.add(beam);

      const { sprite, texture, canvas } = createBannerSprite(
        `GERBANG PULAU ${idx + 1}`,
        `${theme.short} · ${theme.range}`,
        '#ffd166'
      );
      pg.add(sprite);

      overworldGroup.add(pg);
      overworldPortals.push({
        group: pg,
        ringMat,
        swirlMat,
        beam,
        bannerCanvas: canvas,
        bannerTexture: texture,
        lastState: 'idle',
      });
    });

    // Animated Overworld Animals roaming safely on the 5 staggered sky islands
    const owAnimals: AnimatedAnimal[] = [];
    [
      [-5.5, 12.0, 2.0, 0.45, 0],
      [13.5, -28.0, 2.2, 0.42, 1.7],
    ].forEach(([ox, oz, rad, spd, ph]) => {
      const m = createSheepMesh();
      overworldGroup.add(m);
      owAnimals.push({ kind: 'sheep', group: m, originX: ox, originZ: oz, radius: rad, speed: spd, phase: ph });
    });
    [
      [-15.5, -31.5, 2.0, 0.9, 0.5],
      [23.5, -51.5, 2.0, 0.85, 2.3],
    ].forEach(([ox, oz, rad, spd, ph]) => {
      const m = createBunnyMesh();
      overworldGroup.add(m);
      owAnimals.push({ kind: 'bunny', group: m, originX: ox, originZ: oz, radius: rad, speed: spd, phase: ph });
    });

    // =========================================================================
    // WORLD 2: DIMENSION ARENA (Floating Sanctuary Island + 4 Pos Towers!)
    // =========================================================================
    const dimensionGroup = new THREE.Group();
    dimensionGroup.visible = false;
    scene.add(dimensionGroup);

    const dimIslandBase = createFloatingIslandBase({
      width: 48,
      depth: 48,
      baseY: 0,
      undersideDepth: 20,
      grassHex: ISLAND_THEMES[0].grassHex,
      cliffHex: ISLAND_THEMES[0].cliffHex,
      earthHex: ISLAND_THEMES[0].earthHex,
      textures,
      seed: 1990,
      addPerimeterTerraces: true,
    });
    swayParts.push(...dimIslandBase.swayParts);
    dimensionGroup.add(dimIslandBase.group);

    // Decorative floating satellite islets orbiting outside Dimension Sanctuary
    [
      { x: -33, y: 3.5, z: -20, s: 7.0, tree: 'oak' as const },
      { x: 34, y: 2.0, z: -18, s: 6.5, tree: 'pine' as const },
      { x: -34, y: -1.5, z: 16, s: 6.2, tree: 'blossom' as const },
      { x: 33, y: 4.5, z: 18, s: 7.4, tree: 'oak' as const },
    ].forEach((si, idx) => {
      const sat = createFloatingIslandBase({
        width: si.s,
        depth: si.s,
        baseY: si.y,
        undersideDepth: 7.2,
        grassHex: ISLAND_THEMES[idx].grassHex,
        cliffHex: ISLAND_THEMES[idx].cliffHex,
        earthHex: ISLAND_THEMES[idx].earthHex,
        textures,
        seed: 3100 + idx * 31,
        addPerimeterTerraces: false,
      });
      sat.group.position.x = si.x;
      sat.group.position.z = si.z;
      swayParts.push(...sat.swayParts);
      dimensionGroup.add(sat.group);

      const st = createStylizedFantasyTree({
        scale: 0.9,
        leafTint: ISLAND_THEMES[idx].accentHex,
        style: si.tree,
        textures,
        seed: 3300 + idx,
      });
      st.group.position.set(si.x, si.y, si.z);
      dimensionGroup.add(st.group);
      swayParts.push({ obj: st.canopyPivot, phase: idx * 0.9, speed: 1.5, amp: 0.04 });
    });

    // Timber Perimeter Fence + Lantern Posts around Dimension (zero falling!)
    const dimFenceLines: Array<[number, number, number, number]> = [
      [-23, -23, 23, -23],
      [-23, 23, 23, 23],
      [-23, -23, -23, 23],
      [23, -23, 23, 23],
    ];
    dimFenceLines.forEach(([x1, z1, x2, z2]) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(x2 - x1, z2 - z1);
      const midX = (x1 + x2) / 2;
      const midZ = (z1 + z2) / 2;
      [0.36, 0.74].forEach((ry) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, len), railMat);
        rail.position.set(midX, ry, midZ);
        rail.rotation.y = ang;
        dimensionGroup.add(rail);
      });
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.05, 7), fenceWoodMat);
        post.position.set(px, 0.52, pz);
        dimensionGroup.add(post);
        if (k % 2 === 0) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), lanternMat);
          lamp.position.set(px, 1.15, pz);
          dimensionGroup.add(lamp);
        }
      }
    });

    // Winding Cobblestone Footpaths linking Exit Portal -> Central Plaza -> 4 Pos Towers
    dimensionGroup.add(
      createWindingFootpath(
        [
          new THREE.Vector3(DIM_EXIT_PORTAL.x, 0, DIM_EXIT_PORTAL.z - 1.5),
          new THREE.Vector3(1.2, 0, 10),
          new THREE.Vector3(0, 0, 0),
        ],
        1.45,
        textures,
        71
      )
    );
    DIM_TOWER_SLOTS.forEach((slot, sIdx) => {
      const bendX = slot.x * 0.48 + (sIdx % 2 === 0 ? -1.8 : 1.8);
      const bendZ = slot.z * 0.48 + (sIdx < 2 ? 1.5 : -1.5);
      dimensionGroup.add(
        createWindingFootpath(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(bendX, 0, bendZ),
            new THREE.Vector3(slot.x, 0, slot.z),
          ],
          1.45,
          textures,
          80 + sIdx
        )
      );
    });

    // Natural perimeter shrubs, wildflowers & rocks inside Dimension (away from central paths)
    const dimRand = createSeededRandom(5512);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + dimRand() * 0.2;
      const rad = 16.5 + dimRand() * 4.5;
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      if (Math.hypot(px - DIM_EXIT_PORTAL.x, pz - DIM_EXIT_PORTAL.z) < 4.0) continue;
      if (i % 2 === 0) {
        const b = createBushAndFlowerCluster(4100 + i, 0x45b864);
        b.position.set(px, 0, pz);
        dimensionGroup.add(b);
      } else {
        const r = createBoulderCluster(textures, 4200 + i, 0.8 + dimRand() * 0.5);
        r.position.set(px, 0, pz);
        dimensionGroup.add(r);
      }
    }

    const goldPillarMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.26,
      metalness: 0.78,
    });
    const owCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.16,
      metalness: 0.25,
    });

    // Cascading cliff waterfalls around the Dimension Sanctuary Island
    const dimWfLeft = createCliffWaterfall({
      x: -24.5,
      y: 0,
      z: 6,
      rotY: -Math.PI / 2,
      width: 3.2,
      dropHeight: 22,
      textures,
    });
    const dimWfRight = createCliffWaterfall({
      x: 24.5,
      y: 0,
      z: -6,
      rotY: Math.PI / 2,
      width: 3.2,
      dropHeight: 22,
      textures,
    });
    dimensionGroup.add(dimWfLeft.group, dimWfRight.group);
    waterfallFoams.push(...dimWfLeft.foamRings, ...dimWfRight.foamRings);

    // Theme-specific decor sub-groups inside Dimension
    const dimThemeDecorGroups: THREE.Group[] = ISLAND_THEMES.map((theme, tIdx) => {
      const tg = new THREE.Group();
      tg.visible = tIdx === 0;
      if (tIdx === 0) {
        const dim1Trees: Array<[number, number, number, 'oak' | 'pine' | 'blossom']> = [
          [-18.8, -18.2, 1.2, 'pine'],
          [18.8, -18.0, 1.15, 'oak'],
          [-18.5, 15.8, 1.1, 'oak'],
          [18.5, 15.5, 1.05, 'pine'],
          [0, -19.2, 1.25, 'blossom'],
        ];
        dim1Trees.forEach(([tx, tz, sc, style], idx) => {
          const tree = createStylizedFantasyTree({
            scale: sc,
            leafTint: 0x52b738,
            style,
            textures,
            seed: 6100 + idx,
          });
          tree.group.position.set(tx, 0, tz);
          tg.add(tree.group);
          swayParts.push({ obj: tree.canopyPivot, phase: idx * 1.1, speed: 1.5, amp: 0.04 });
        });
        const signProp = createCompassSignpostAndCrates(textures);
        signProp.position.set(-4.5, 0, 16.5);
        tg.add(signProp);
      } else if (tIdx === 1) {
        const altar = createBlueCrystalPedestal(textures);
        altar.position.set(0, 0, -18.5);
        const cot = createFantasyCottageGroup(0xe05a33, textures);
        cot.position.set(17.5, 0, -17.5);
        cot.rotation.y = -Math.PI / 4;
        tg.add(altar, cot);
      } else if (tIdx === 2) {
        const mill = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.6, 5.8, 8),
          new THREE.MeshStandardMaterial({ color: 0xf7efe0, map: textures.stoneMap, roughness: 0.75 })
        );
        mill.position.set(0, 2.9, -18.5);
        mill.castShadow = true;
        const mRoof = new THREE.Mesh(
          new THREE.ConeGeometry(1.4, 1.75, 8),
          new THREE.MeshStandardMaterial({ color: 0xe05a33, roughness: 0.56 })
        );
        mRoof.position.set(0, 6.6, -18.5);
        const cot = createFantasyCottageGroup(0xe05a33, textures);
        cot.position.set(-17.5, 0, -17.5);
        cot.rotation.y = Math.PI / 4;
        tg.add(mill, mRoof, cot);
      } else if (tIdx === 3) {
        const shrine = createCrystalArchShrine(textures);
        shrine.position.set(0, 0, -18.8);
        tg.add(shrine);
        [
          [-18.5, -18, 1.15],
          [18.5, -18, 1.15],
          [-18.5, 15, 1.0],
          [18.5, 15, 1.0],
        ].forEach(([cx, cz, sc]) => {
          const cry = new THREE.Mesh(new THREE.OctahedronGeometry(sc, 0), owCrystalMat);
          cry.scale.set(0.85, 2.4, 0.85);
          cry.position.set(cx, 1.8, cz);
          tg.add(cry);
        });
      } else {
        const { group: dimCastle } = createFantasyCastleGroup(textures);
        dimCastle.scale.setScalar(0.82);
        dimCastle.position.set(0, 0, -18.5);
        tg.add(dimCastle);
        const altar = createBlueCrystalPedestal(textures);
        altar.scale.setScalar(0.8);
        altar.position.set(17, 0, 14);
        tg.add(altar);
        [
          [-18, -18],
          [18, -18],
          [-18, 16],
        ].forEach(([px, pz]) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 5.2, 10), goldPillarMat);
          col.position.set(px, 2.6, pz);
          const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), lanternMat);
          fl.position.set(px, 5.6, pz);
          tg.add(col, fl);
        });
      }
      dimensionGroup.add(tg);
      return tg;
    });

    // Animated Animals roaming inside Dimension
    const dimAnimals: AnimatedAnimal[] = [];
    [
      [-3, -5, 3.0, 0.45, 0],
      [4, 7, 2.8, 0.4, 2.4],
    ].forEach(([ox, oz, rad, spd, ph]) => {
      const m = createSheepMesh();
      dimensionGroup.add(m);
      dimAnimals.push({ kind: 'sheep', group: m, originX: ox, originZ: oz, radius: rad, speed: spd, phase: ph });
    });
    [
      [-15, 13, 2.2, 0.9, 0.4],
      [15, 12, 2.2, 0.85, 2.0],
    ].forEach(([ox, oz, rad, spd, ph]) => {
      const m = createBunnyMesh();
      dimensionGroup.add(m);
      dimAnimals.push({ kind: 'bunny', group: m, originX: ox, originZ: oz, radius: rad, speed: spd, phase: ph });
    });
    const dimDeer = createDeerMesh();
    dimensionGroup.add(dimDeer);
    dimAnimals.push({ kind: 'deer', group: dimDeer, originX: 0, originZ: -14, radius: 3.2, speed: 0.34, phase: 1.1 });
    [
      [-6, 4, 2.4, 1.3, 0.3, 0xffd166],
      [6, -4, 2.4, 1.25, 1.8, 0x72e5f2],
      [0, 9, 2.5, 1.35, 3.2, 0xf472b6],
    ].forEach(([ox, oz, rad, spd, ph, hex]) => {
      const { group, wingL, wingR } = createButterflyMesh(hex);
      dimensionGroup.add(group);
      dimAnimals.push({ kind: 'butterfly', group, originX: ox, originZ: oz, radius: rad, speed: spd, phase: ph, wingL, wingR });
    });

    // 4 Numbered Menara Pos Towers inside the Dimension!
    interface DimTowerVisual {
      group: THREE.Group;
      ringMat: THREE.MeshStandardMaterial;
      roofMat: THREE.MeshStandardMaterial;
      diamond: THREE.Mesh;
      diamondMat: THREE.MeshStandardMaterial;
      beam: THREE.Mesh;
      beamMat: THREE.MeshBasicMaterial;
      signCanvas: HTMLCanvasElement;
      signTexture: THREE.CanvasTexture;
      lastKey: string;
    }
    const dimTowers: DimTowerVisual[] = [];

    const towerStoneMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: textures.stoneMap,
      roughness: 0.72,
    });
    const towerPillarMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: textures.stoneMap,
      roughness: 0.55,
    });
    const towerDeckMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      map: textures.woodMap,
      roughness: 0.65,
    });

    const baseGeo = new THREE.CylinderGeometry(2.15, 2.45, 0.24, 8);
    const padGeo = new THREE.CylinderGeometry(1.45, 1.55, 0.08, 16);
    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 3.25, 8);
    const deckGeo = new THREE.CylinderGeometry(1.95, 1.75, 0.34, 8);
    const roofGeo = new THREE.ConeGeometry(2.05, 1.55, 8);
    const ringGeo = new THREE.TorusGeometry(1.55, 0.12, 8, 28);
    const diamondGeo = new THREE.OctahedronGeometry(0.48, 0);
    const beamGeo = new THREE.CylinderGeometry(0.95, 1.25, 14.0, 16, 1, true);

    DIM_TOWER_SLOTS.forEach((slot, sIdx) => {
      const tg = new THREE.Group();
      tg.position.set(slot.x, 0, slot.z);

      const ped = new THREE.Mesh(baseGeo, towerStoneMat);
      ped.position.y = 0.12;
      ped.receiveShadow = true;
      tg.add(ped);

      const pad = new THREE.Mesh(padGeo, towerDeckMat);
      pad.position.y = 0.25;
      tg.add(pad);

      const ringMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.32;
      tg.add(ring);

      [
        [-1.35, -1.35],
        [1.35, -1.35],
        [-1.35, 1.35],
        [1.35, 1.35],
      ].forEach(([px, pz]) => {
        const pillar = new THREE.Mesh(pillarGeo, towerPillarMat);
        pillar.position.set(px, 1.82, pz);
        pillar.castShadow = true;
        const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.22), lanternMat);
        sconce.position.set(px * 0.88, 2.2, pz * 0.88);
        tg.add(pillar, sconce);
      });

      const upperDeck = new THREE.Mesh(deckGeo, towerDeckMat);
      upperDeck.position.y = 3.55;
      upperDeck.castShadow = true;
      tg.add(upperDeck);

      const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 });
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = 4.48;
      roof.castShadow = true;
      tg.add(roof);

      const diamondMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x1e3a8a,
        roughness: 0.2,
        metalness: 0.55,
      });
      const diamond = new THREE.Mesh(diamondGeo, diamondMat);
      diamond.position.y = 5.65;
      tg.add(diamond);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 7.1;
      beam.visible = false;
      tg.add(beam);

      const { sprite, texture, canvas } = createPosSignSprite(sIdx + 1, 'upcoming');
      tg.add(sprite);

      dimensionGroup.add(tg);
      dimTowers.push({
        group: tg,
        ringMat,
        roofMat,
        diamond,
        diamondMat,
        beam,
        beamMat,
        signCanvas: canvas,
        signTexture: texture,
        lastKey: '',
      });
    });

    // Exit Portal inside Dimension back to 5-Island Overworld
    const exitPortalGroup = new THREE.Group();
    exitPortalGroup.position.set(DIM_EXIT_PORTAL.x, 0, DIM_EXIT_PORTAL.z);
    const exitPad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.3, 0.18, 18),
      towerStoneMat
    );
    exitPad.position.y = 0.09;
    const exitArch = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.18, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x72e5f2, emissive: 0x0e7490, emissiveIntensity: 0.5 })
    );
    exitArch.position.y = 1.9;
    const exitSwirl = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 20),
      new THREE.MeshBasicMaterial({
        color: 0x72e5f2,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    exitSwirl.position.y = 1.9;
    const exitBanner = createBannerSprite(
      'KELUAR GERBANG',
      'Kembali ke Dunia 5 Pulau',
      '#72e5f2'
    );
    exitBanner.sprite.position.y = 4.3;
    exitBanner.sprite.scale.set(3.8, 1.1, 1);
    exitPortalGroup.add(exitPad, exitArch, exitSwirl, exitBanner.sprite);
    dimensionGroup.add(exitPortalGroup);

    // =========================================================================
    // COLLECTIBLE COINS (Shared in scene, placed at exact groundHeight!)
    // =========================================================================
    interface CoinItem {
      mesh: THREE.Mesh;
      collected: boolean;
      pos: THREE.Vector3;
      realm: 'overworld' | 'dimension';
    }
    const coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0x9a6700,
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.85,
    });
    const coins: CoinItem[] = [
      // Overworld bridge & island coins (seated cleanly above the 4 angled suspension bridges!)
      ...OVERWORLD_BRIDGES.map((b) => {
        const midX = (b.start.x + b.end.x) * 0.5;
        const midZ = (b.start.z + b.end.z) * 0.5;
        return {
          pos: new THREE.Vector3(midX, groundHeightAtOverworld(midX, midZ) + 0.88, midZ),
          realm: 'overworld' as const,
        };
      }),
      { pos: new THREE.Vector3(21.5, groundHeightAtOverworld(21.5, -24.5) + 0.88, -24.5), realm: 'overworld' as const },
      { pos: new THREE.Vector3(-23.5, groundHeightAtOverworld(-23.5, -31) + 0.88, -31), realm: 'overworld' as const },
      // Dimension coins
      { pos: new THREE.Vector3(-11, 0.88, -2), realm: 'dimension' as const },
      { pos: new THREE.Vector3(11, 0.88, -3), realm: 'dimension' as const },
      { pos: new THREE.Vector3(0, 0.88, -13), realm: 'dimension' as const },
      { pos: new THREE.Vector3(0, 0.88, 6), realm: 'dimension' as const },
    ].map((item) => {
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.copy(item.pos);
      if (item.realm === 'overworld') overworldGroup.add(mesh);
      else dimensionGroup.add(mesh);
      return { ...item, mesh, collected: false };
    });

    // =========================================================================
    // PLAYER AVATAR, GUIDE ARROW, PEER AVATARS & REALM STATE
    // =========================================================================
    let activeZone: 'overworld' | `island-${number}` = 'overworld';
    let dimIslandIdx = 0; // 0..4 when inside a dimension
    let lastObservedGameIsland = Math.floor(Math.max(0, currentQRef.current) / 4);
    let wasPlayingMode = modeRef.current === 'playing';
    let portalCooldownUntil = 0;

    let myAvatar = createAmongExplorerAvatar(
      myOutfitRef.current.color,
      myOutfitRef.current.hat,
      myOutfitRef.current.name,
      true
    );
    const startIsland = Math.floor(Math.max(0, currentQRef.current) / 4);
    const startPortal = PORTAL_POSITIONS[startIsland] || PORTAL_POSITIONS[0];
    myAvatar.group.position.set(startPortal.x, startPortal.y, startPortal.z + 9.2);
    scene.add(myAvatar.group);

    const guideArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.78, 4),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xb45309,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      })
    );
    guideArrow.rotation.x = Math.PI / 2;
    scene.add(guideArrow);

    const peerAvatars = new Map<string, AvatarParts>();
    const peerColorHexFallbacks = ['#56d6a5', '#f43f5e', '#a78bfa', '#fbbf24', '#60a5fa', '#fb923c'];

    function enterDimension(islandIdx: number, nowSec: number) {
      dimIslandIdx = THREE.MathUtils.clamp(islandIdx, 0, 4);
      activeZone = `island-${dimIslandIdx + 1}`;
      overworldGroup.visible = false;
      dimensionGroup.visible = true;

      const theme = ISLAND_THEMES[dimIslandIdx];
      dimIslandBase.grassMat.color.setHex(theme.grassHex);
      dimIslandBase.cliffMat.color.setHex(theme.cliffHex);
      dimIslandBase.earthMat.color.setHex(theme.earthHex);

      skyDome.uniforms.uTopColor.value.setHex(theme.skyTopHex);
      skyDome.uniforms.uBottomColor.value.setHex(theme.skyHorizonHex);
      skyDome.uniforms.uMidColor.value
        .copy(skyDome.uniforms.uTopColor.value)
        .lerp(skyDome.uniforms.uBottomColor.value, 0.55);
      skyColor.setHex(theme.fogHex);
      sceneFog.color.setHex(theme.fogHex);

      dimThemeDecorGroups.forEach((tg, i) => {
        tg.visible = i === dimIslandIdx;
      });

      myAvatar.group.position.set(0, 0, 14);
      myAvatar.group.rotation.y = 0;
      portalCooldownUntil = nowSec + 1.6;
      setCurrentZoneUi(activeZone);
      setPortalFlashText(`Memasuki Dimensi ${theme.name} (${theme.range})!`);
    }

    function exitToOverworld(islandIdx: number, nowSec: number, reasonBanner?: string) {
      const clampedIsland = THREE.MathUtils.clamp(islandIdx, 0, 4);
      activeZone = 'overworld';
      overworldGroup.visible = true;
      dimensionGroup.visible = false;

      const theme = ISLAND_THEMES[clampedIsland];
      skyDome.uniforms.uTopColor.value.setHex(theme.skyTopHex);
      skyDome.uniforms.uBottomColor.value.setHex(theme.skyHorizonHex);
      skyDome.uniforms.uMidColor.value
        .copy(skyDome.uniforms.uTopColor.value)
        .lerp(skyDome.uniforms.uBottomColor.value, 0.55);
      skyColor.setHex(theme.fogHex);
      sceneFog.color.setHex(theme.fogHex);

      const portal = PORTAL_POSITIONS[clampedIsland];
      myAvatar.group.position.set(portal.x, portal.y, portal.z + 6.5);
      portalCooldownUntil = nowSec + 1.8;
      setCurrentZoneUi('overworld');
      if (reasonBanner) setPortalFlashText(reasonBanner);
    }

    let velY = 0;
    let isGrounded = true;
    let walkPhase = 0;
    let camYaw = 0;
    let camPitch = 0.42;
    let lastPosSyncAt = 0;
    let lastHudUpdateAt = 0;

    let isDraggingCam = false;
    let lastDragX = 0;
    let lastDragY = 0;

    const onPointerDownCanvas = (e: PointerEvent) => {
      isDraggingCam = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };
    const onPointerMoveCanvas = (e: PointerEvent) => {
      if (!isDraggingCam) return;
      const physDx = e.clientX - lastDragX;
      const physDy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      const dx = cssRotated90Ref.current ? physDy : physDx;
      const dy = cssRotated90Ref.current ? -physDx : physDy;
      camYaw -= dx * 0.0065;
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, 0.18, 1.05);
    };
    const onPointerUpCanvas = () => {
      isDraggingCam = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDownCanvas);
    window.addEventListener('pointermove', onPointerMoveCanvas);
    window.addEventListener('pointerup', onPointerUpCanvas);

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Space' && !isChallengeOpenRef.current) {
        e.preventDefault();
        jumpRequestRef.current = true;
      }
      if (
        e.code === 'KeyE' &&
        !isChallengeOpenRef.current &&
        modeRef.current === 'playing' &&
        hasArrivedRef.current
      ) {
        callbacksRef.current.onOpenChallenge();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => onResize())
        : null;
    resizeObserver?.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      const isPlayingMode = modeRef.current === 'playing';
      const activeIdx = Math.max(0, Math.min(19, currentQRef.current));
      const activeIslandIdx = Math.floor(activeIdx / 4);
      const activeSlotIdx = activeIdx % 4;

      if (isPlayingMode && !wasPlayingMode) {
        wasPlayingMode = true;
        lastObservedGameIsland = activeIslandIdx;
        if (activeZone !== 'overworld' && activeZone !== `island-${activeIslandIdx + 1}`) {
          exitToOverworld(
            activeIslandIdx,
            elapsed,
            `Permainan dimulai! Masuk Gerbang Pulau ${activeIslandIdx + 1} untuk Pos Soal!`
          );
        }
      } else if (!isPlayingMode) {
        wasPlayingMode = false;
      }

      // If room advances to a new Island (e.g., Q4 -> Q5), guide student back out to Overworld bridge
      if (isPlayingMode && activeIslandIdx !== lastObservedGameIsland) {
        const prevIsl = lastObservedGameIsland;
        lastObservedGameIsland = activeIslandIdx;
        if (activeZone !== 'overworld' && activeZone !== `island-${activeIslandIdx + 1}`) {
          exitToOverworld(
            prevIsl,
            elapsed,
            `Pulau ${prevIsl + 1} selesai! Seberangi jembatan menuju Gerbang Pulau ${activeIslandIdx + 1}!`
          );
          // Place right near north side of prevIsl facing bridge to next island
          const prevPortal = PORTAL_POSITIONS[prevIsl];
          myAvatar.group.position.set(prevPortal.x, prevPortal.y, prevPortal.z - 4.2);
        }
      }

      // Handle manual UI dimension toggle buttons
      if (manualToggleDimensionRef.current === 'enter_active') {
        manualToggleDimensionRef.current = null;
        enterDimension(activeIslandIdx, elapsed);
      } else if (manualToggleDimensionRef.current === 'exit_overworld') {
        manualToggleDimensionRef.current = null;
        exitToOverworld(dimIslandIdx, elapsed);
      }

      // Rebuild local avatar if outfit swapped in waiting lobby
      const desiredOutfitKey = `${myOutfitRef.current.color}|${myOutfitRef.current.hat}|${myOutfitRef.current.name}`;
      if (myAvatar.outfitKey !== desiredOutfitKey) {
        const oldPos = myAvatar.group.position.clone();
        const oldRotY = myAvatar.group.rotation.y;
        scene.remove(myAvatar.group);
        disposeGroupResources(myAvatar.group);
        myAvatar = createAmongExplorerAvatar(
          myOutfitRef.current.color,
          myOutfitRef.current.hat,
          myOutfitRef.current.name,
          true
        );
        myAvatar.group.position.copy(oldPos);
        myAvatar.group.rotation.y = oldRotY;
        scene.add(myAvatar.group);
      }

      if (resetToIslandStartRef.current) {
        resetToIslandStartRef.current = false;
        if (activeZone === 'overworld') {
          const p = PORTAL_POSITIONS[activeIslandIdx];
          myAvatar.group.position.set(p.x, p.y, p.z + 6.8);
        } else {
          myAvatar.group.position.set(0, 0, 14);
        }
        velY = 0;
      }

      // Movement input
      let moveX = 0;
      let moveZ = 0;
      if (!isChallengeOpenRef.current) {
        const k = keysRef.current;
        if (k['KeyW'] || k['ArrowUp']) moveZ -= 1;
        if (k['KeyS'] || k['ArrowDown']) moveZ += 1;
        if (k['KeyA'] || k['ArrowLeft']) moveX -= 1;
        if (k['KeyD'] || k['ArrowRight']) moveX += 1;

        moveX += joyVecRef.current.x;
        moveZ += joyVecRef.current.y;
      }

      const inputLen = Math.hypot(moveX, moveZ);
      if (inputLen > 0.05) {
        const clamped = Math.min(1, inputLen);
        const nx = moveX / inputLen;
        const nz = moveZ / inputLen;

        _forward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
        _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));

        _moveDir
          .set(0, 0, 0)
          .addScaledVector(_forward, -nz)
          .addScaledVector(_right, nx)
          .normalize();

        const speed = 11.2 * clamped;
        const nextX = myAvatar.group.position.x + _moveDir.x * speed * dt;
        const nextZ = myAvatar.group.position.z + _moveDir.z * speed * dt;

        if (activeZone === 'overworld') {
          const safe = clampOverworldMove(
            nextX,
            nextZ,
            myAvatar.group.position.x,
            myAvatar.group.position.z
          );
          myAvatar.group.position.x = safe.x;
          myAvatar.group.position.z = safe.z;
        } else {
          myAvatar.group.position.x = THREE.MathUtils.clamp(
            nextX,
            -DIM_HALF_BOUND,
            DIM_HALF_BOUND
          );
          myAvatar.group.position.z = THREE.MathUtils.clamp(
            nextZ,
            -DIM_HALF_BOUND,
            DIM_HALF_BOUND
          );
        }

        const desiredRot = Math.atan2(-_moveDir.x, -_moveDir.z);
        let diff = desiredRot - myAvatar.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        myAvatar.group.rotation.y += diff * (1 - Math.exp(-14 * dt));

        walkPhase += dt * 13.5 * clamped;
        const swing = Math.sin(walkPhase) * 0.65;
        myAvatar.leftLeg.rotation.x = swing;
        myAvatar.rightLeg.rotation.x = -swing;
        myAvatar.leftArm.rotation.x = -swing * 0.85;
        myAvatar.rightArm.rotation.x = swing * 0.85;
      } else {
        myAvatar.leftLeg.rotation.x = THREE.MathUtils.damp(myAvatar.leftLeg.rotation.x, 0, 12, dt);
        myAvatar.rightLeg.rotation.x = THREE.MathUtils.damp(myAvatar.rightLeg.rotation.x, 0, 12, dt);
        myAvatar.leftArm.rotation.x = THREE.MathUtils.damp(myAvatar.leftArm.rotation.x, 0, 12, dt);
        myAvatar.rightArm.rotation.x = THREE.MathUtils.damp(myAvatar.rightArm.rotation.x, 0, 12, dt);
      }

      // Jump & Gravity on multi-level floating islands + arched suspension bridges
      const groundY =
        activeZone === 'overworld'
          ? groundHeightAtOverworld(
              myAvatar.group.position.x,
              myAvatar.group.position.z
            )
          : 0;
      const wasGrounded = isGrounded;
      if (jumpRequestRef.current && isGrounded) {
        velY = 10.2;
        isGrounded = false;
      }
      jumpRequestRef.current = false;

      velY -= 26 * dt;
      myAvatar.group.position.y += velY * dt;
      if (myAvatar.group.position.y <= groundY) {
        myAvatar.group.position.y = groundY;
        velY = 0;
        isGrounded = true;
      } else if (
        wasGrounded &&
        velY <= 0 &&
        myAvatar.group.position.y - groundY < 0.35
      ) {
        // Stay smoothly planted when walking downhill along curved bridges
        myAvatar.group.position.y = groundY;
        velY = 0;
        isGrounded = true;
      } else if (myAvatar.group.position.y > groundY + 0.08) {
        isGrounded = false;
      }

      // Sync player position + current zone to Firebase RTDB (~450ms)
      const nowMs = performance.now();
      if (nowMs - lastPosSyncAt > 450) {
        lastPosSyncAt = nowMs;
        callbacksRef.current.onSyncPosition?.({
          x: Number(myAvatar.group.position.x.toFixed(2)),
          y: Number(myAvatar.group.position.y.toFixed(2)),
          z: Number(myAvatar.group.position.z.toFixed(2)),
          ry: Number(myAvatar.group.rotation.y.toFixed(2)),
          zone: activeZone,
        });
      }

      // Animate swaying treetops, hanging vines, scrolling waterfalls, drifting sky clouds & sparkling fireflies
      textures.waterMap.offset.y += dt * 1.4;
      for (let i = 0; i < waterfallFoams.length; i++) {
        const s = 0.85 + Math.sin(elapsed * 5.2 + i * 1.3) * 0.22;
        waterfallFoams[i].scale.setScalar(s);
      }
      for (let i = 0; i < swayParts.length; i++) {
        const sp = swayParts[i];
        sp.obj.rotation.z = Math.sin(elapsed * sp.speed + sp.phase) * sp.amp;
        sp.obj.rotation.x = Math.cos(elapsed * sp.speed * 0.8 + sp.phase) * (sp.amp * 0.65);
      }
      for (let i = 0; i < floatingClouds.length; i++) {
        const fc = floatingClouds[i];
        fc.group.position.x = fc.baseX + Math.sin(elapsed * fc.speed + fc.phase) * 2.2;
        fc.group.position.y = fc.baseY + Math.cos(elapsed * fc.speed * 0.7 + fc.phase) * 0.45;
      }
      const pAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        const bx = particleBase[i * 3];
        const by = particleBase[i * 3 + 1];
        const bz = particleBase[i * 3 + 2];
        pAttr.setXYZ(
          i,
          bx + Math.sin(elapsed * 0.7 + i) * 0.85,
          by + Math.cos(elapsed * 1.1 + i * 0.5) * 0.65,
          activeZone === 'overworld' ? bz : ((bz + 165) % 44) - 22
        );
      }
      pAttr.needsUpdate = true;

      // Animate Overworld or Dimension Animals, Castle Flags & Portals
      if (activeZone === 'overworld') {
        owMillHub.rotation.z = -elapsed * 1.1;
        for (let f = 0; f < castleFlags.length; f++) {
          castleFlags[f].rotation.y = Math.sin(elapsed * 4.5 + f) * 0.28;
        }

        // Smoothly blend sky & fog palette based on 2D distance to nearest floating island!
        let nearestIsl = 0;
        let bestDist = Infinity;
        for (let k = 0; k < PORTAL_POSITIONS.length; k++) {
          const d = Math.hypot(
            myAvatar.group.position.x - PORTAL_POSITIONS[k].x,
            myAvatar.group.position.z - PORTAL_POSITIONS[k].z
          );
          if (d < bestDist) {
            bestDist = d;
            nearestIsl = k;
          }
        }
        const nTheme = ISLAND_THEMES[nearestIsl];
        _tmpSkyTop.setHex(nTheme.skyTopHex);
        _tmpSkyHoriz.setHex(nTheme.skyHorizonHex);
        _tmpFogCol.setHex(nTheme.fogHex);
        const lerpAlpha = 1 - Math.exp(-2.2 * dt);
        skyDome.uniforms.uTopColor.value.lerp(_tmpSkyTop, lerpAlpha);
        skyDome.uniforms.uBottomColor.value.lerp(_tmpSkyHoriz, lerpAlpha);
        skyDome.uniforms.uMidColor.value
          .copy(skyDome.uniforms.uTopColor.value)
          .lerp(skyDome.uniforms.uBottomColor.value, 0.55);
        skyColor.lerp(_tmpFogCol, lerpAlpha);
        sceneFog.color.copy(skyColor);

        for (let i = 0; i < owAnimals.length; i++) {
          const a = owAnimals[i];
          const t = elapsed * a.speed + a.phase;
          const ax = a.originX + Math.cos(t) * a.radius;
          const az = a.originZ + Math.sin(t) * a.radius;
          const vx = -Math.sin(t) * a.radius * a.speed;
          const vz = Math.cos(t) * a.radius * a.speed;
          const baseGround = groundHeightAtOverworld(ax, az);
          const ay =
            baseGround +
            (a.kind === 'duck'
              ? 0.04 + Math.sin(elapsed * 2.5 + a.phase) * 0.03
              : a.kind === 'bunny'
              ? Math.abs(Math.sin(elapsed * 4.5 + a.phase)) * 0.35
              : Math.abs(Math.sin(elapsed * 3.0 + a.phase)) * 0.09);
          a.group.position.set(ax, ay, az);
          a.group.rotation.y = Math.atan2(-vx, -vz);
        }

        // Update 5 Overworld Portals + Check Auto-Entry into Dimension!
        for (let pIdx = 0; pIdx < overworldPortals.length; pIdx++) {
          const op = overworldPortals[pIdx];
          const isTargetPortal = isPlayingMode && pIdx === activeIslandIdx;
          op.beam.visible = isTargetPortal;
          op.swirlMat.opacity = isTargetPortal
            ? 0.45 + Math.sin(elapsed * 4) * 0.14
            : 0.28;

          const portalPos = PORTAL_POSITIONS[pIdx];
          const distP = Math.hypot(
            myAvatar.group.position.x - portalPos.x,
            myAvatar.group.position.z - portalPos.z
          );
          if (elapsed > portalCooldownUntil && distP < 3.1) {
            enterDimension(pIdx, elapsed);
            break;
          }
        }

        // Guide arrow in Overworld points to Active Island Portal
        const targetPortal = PORTAL_POSITIONS[activeIslandIdx];
        guideArrow.visible = isPlayingMode;
        if (isPlayingMode) {
          guideArrow.position.set(
            myAvatar.group.position.x,
            myAvatar.group.position.y + 3.25 + Math.sin(elapsed * 4) * 0.08,
            myAvatar.group.position.z
          );
          _arrowTarget.set(targetPortal.x, targetPortal.y + 3.25, targetPortal.z);
          guideArrow.lookAt(_arrowTarget);
          guideArrow.rotateX(Math.PI / 2);
        }

        const distPortal = Math.hypot(
          myAvatar.group.position.x - targetPortal.x,
          myAvatar.group.position.z - targetPortal.z
        );
        if (nowMs - lastHudUpdateAt > 120) {
          lastHudUpdateAt = nowMs;
          setDistanceToTarget(Math.round(distPortal));
          setNearActiveTarget(false);
        }
      } else {
        // INSIDE DIMENSION (dimIslandIdx = 0..4)

        for (let i = 0; i < dimAnimals.length; i++) {
          const a = dimAnimals[i];
          const t = elapsed * a.speed + a.phase;
          if (a.kind === 'butterfly') {
            const bx = a.originX + Math.sin(t) * a.radius;
            const bz = a.originZ + Math.sin(t * 2) * (a.radius * 0.55);
            const dx = Math.cos(t) * a.radius * a.speed;
            const dz = Math.cos(t * 2) * 2 * (a.radius * 0.55) * a.speed;
            a.group.position.set(bx, 1.35 + Math.sin(elapsed * 3.5 + a.phase) * 0.35, bz);
            a.group.rotation.y = Math.atan2(-dx, -dz);
            const flap = Math.sin(elapsed * 16 + a.phase) * 0.65;
            if (a.wingL && a.wingR) {
              a.wingL.rotation.y = flap;
              a.wingR.rotation.y = -flap;
            }
          } else {
            const ax = a.originX + Math.cos(t) * a.radius;
            const az = a.originZ + Math.sin(t) * a.radius;
            const vx = -Math.sin(t) * a.radius * a.speed;
            const vz = Math.cos(t) * a.radius * a.speed;
            const ay =
              a.kind === 'bunny'
                ? Math.abs(Math.sin(elapsed * 4.5 + a.phase)) * 0.36
                : Math.abs(Math.sin(elapsed * 3.0 + a.phase)) * 0.09;
            a.group.position.set(ax, ay, az);
            a.group.rotation.y = Math.atan2(-vx, -vz);
          }
        }

        // Update 4 Pos Towers for current Dimension (POS (dimIslandIdx*4 + 1..4))
        for (let s = 0; s < dimTowers.length; s++) {
          const tw = dimTowers[s];
          const globalPosNum = dimIslandIdx * 4 + s + 1;
          const globalQIdx = dimIslandIdx * 4 + s;
          tw.diamond.rotation.y = elapsed * 2.2 + s * 0.4;
          tw.diamond.position.y = 5.65 + Math.sin(elapsed * 2.8 + s) * 0.18;

          let signState: 'waiting' | 'active' | 'done' | 'upcoming' | 'solved_active' =
            'upcoming';

          if (!isPlayingMode) {
            signState = 'waiting';
            tw.ringMat.color.setHex(0x72e5f2);
            tw.ringMat.emissive.setHex(0x0e7490);
            tw.roofMat.color.setHex(0x0e7490);
            tw.diamondMat.color.setHex(0x72e5f2);
            tw.diamondMat.emissive.setHex(0x0e7490);
            tw.beam.visible = false;
          } else if (globalQIdx === activeIdx) {
            const solved = isCurrentAnsweredRef.current;
            signState = solved ? 'solved_active' : 'active';
            tw.ringMat.color.setHex(solved ? 0x56d6a5 : 0xffd166);
            tw.ringMat.emissive.setHex(solved ? 0x10b981 : 0xd97706);
            tw.roofMat.color.setHex(solved ? 0x10b981 : 0xf59e0b);
            tw.diamondMat.color.setHex(solved ? 0x56d6a5 : 0xffd166);
            tw.diamondMat.emissive.setHex(solved ? 0x059669 : 0xb45309);
            tw.beam.visible = true;
            tw.beamMat.color.setHex(solved ? 0x56d6a5 : 0xffd166);
          } else if (globalQIdx < activeIdx) {
            signState = 'done';
            tw.ringMat.color.setHex(0x56d6a5);
            tw.ringMat.emissive.setHex(0x064e3b);
            tw.roofMat.color.setHex(0x059669);
            tw.diamondMat.color.setHex(0x56d6a5);
            tw.diamondMat.emissive.setHex(0x064e3b);
            tw.beam.visible = false;
          } else {
            signState = 'upcoming';
            tw.ringMat.color.setHex(0x64748b);
            tw.ringMat.emissive.setHex(0x000000);
            tw.roofMat.color.setHex(0x3b82f6);
            tw.diamondMat.color.setHex(0x93c5fd);
            tw.diamondMat.emissive.setHex(0x1e3a8a);
            tw.beam.visible = false;
          }

          const signKey = `${globalPosNum}:${signState}`;
          if (tw.lastKey !== signKey) {
            tw.lastKey = signKey;
            drawPosSignCanvas(tw.signCanvas, globalPosNum, signState);
            tw.signTexture.needsUpdate = true;
          }
        }

        // Check Exit Portal back to Overworld
        const distExit = Math.hypot(
          myAvatar.group.position.x - DIM_EXIT_PORTAL.x,
          myAvatar.group.position.z - DIM_EXIT_PORTAL.z
        );
        if (elapsed > portalCooldownUntil && distExit < 2.2) {
          exitToOverworld(dimIslandIdx, elapsed, 'Kembali ke Dunia 5 Pulau');
        }

        // Guide arrow inside Dimension points to active Pos Tower (if this is active island)
        const targetTowerSlot =
          dimIslandIdx === activeIslandIdx ? DIM_TOWER_SLOTS[activeSlotIdx] : DIM_EXIT_PORTAL;
        guideArrow.visible = isPlayingMode;
        if (isPlayingMode) {
          guideArrow.position.set(
            myAvatar.group.position.x,
            myAvatar.group.position.y + 3.25 + Math.sin(elapsed * 4) * 0.08,
            myAvatar.group.position.z
          );
          _arrowTarget.set(
            targetTowerSlot.x,
            myAvatar.group.position.y + 3.25,
            targetTowerSlot.z
          );
          guideArrow.lookAt(_arrowTarget);
          guideArrow.rotateX(Math.PI / 2);
        }

        const distBeacon = Math.hypot(
          myAvatar.group.position.x - targetTowerSlot.x,
          myAvatar.group.position.z - targetTowerSlot.z
        );
        if (nowMs - lastHudUpdateAt > 120) {
          lastHudUpdateAt = nowMs;
          setDistanceToTarget(Math.round(distBeacon));
          setNearActiveTarget(
            isPlayingMode && dimIslandIdx === activeIslandIdx && distBeacon < 2.6
          );
        }

        // Trigger Question Arrival ONLY if inside the active island's dimension and walking into active Pos Tower
        if (
          isPlayingMode &&
          dimIslandIdx === activeIslandIdx &&
          distBeacon < 2.35 &&
          !isCurrentAnsweredRef.current &&
          !isChallengeOpenRef.current &&
          !hasArrivedRef.current &&
          arrivalTriggeredForQRef.current !== activeIdx
        ) {
          arrivalTriggeredForQRef.current = activeIdx;
          callbacksRef.current.onReachStation?.(activeIdx);
        }
      }

      // Collectible Exploration Coins in current realm
      const myRealm = activeZone === 'overworld' ? 'overworld' : 'dimension';
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        if (c.collected || c.realm !== myRealm) continue;
        c.mesh.rotation.z = elapsed * 3 + i;
        c.mesh.position.y = c.pos.y + Math.sin(elapsed * 3 + i) * 0.16;
        const distSq =
          (myAvatar.group.position.x - c.pos.x) ** 2 +
          (myAvatar.group.position.z - c.pos.z) ** 2;
        if (distSq < 2.4 && Math.abs(myAvatar.group.position.y - c.pos.y) < 2.2) {
          c.collected = true;
          c.mesh.visible = false;
          setLocalCoinsCollected((v) => v + 1);
          callbacksRef.current.onCollectExploreCoin?.();
        }
      }

      // Update Peer Classmate Avatars (Filtered by matching zone: Overworld vs Dimensi Pulau X!)
      const activePeers = playersRef.current.filter(
        (p) =>
          p.id !== myUidRef.current &&
          (p.pos?.zone || 'overworld') === activeZone
      );
      const seenPeerIds = new Set<string>();
      activePeers.forEach((peer, pIdx) => {
        seenPeerIds.add(peer.id);
        const peerSuit =
          peer.avatarColor ||
          peerColorHexFallbacks[pIdx % peerColorHexFallbacks.length];
        const peerHat = peer.avatarHat || 'none';
        const peerName = peer.name || 'Siswa';
        const expectedKey = `${peerSuit}|${peerHat}|${peerName}`;

        let pAvatar = peerAvatars.get(peer.id);
        if (!pAvatar || pAvatar.outfitKey !== expectedKey) {
          const oldX = pAvatar ? pAvatar.group.position.x : null;
          const oldY = pAvatar ? pAvatar.group.position.y : null;
          const oldZ = pAvatar ? pAvatar.group.position.z : null;
          const oldRy = pAvatar ? pAvatar.group.rotation.y : 0;
          if (pAvatar) {
            scene.remove(pAvatar.group);
            disposeGroupResources(pAvatar.group);
          }

          pAvatar = createAmongExplorerAvatar(peerSuit, peerHat, peerName, false);
          const initX = oldX ?? peer.pos?.x ?? (PORTAL_POSITIONS[0].x + ((pIdx % 4) - 1.5) * 1.6);
          const initZ = oldZ ?? peer.pos?.z ?? (activeZone === 'overworld' ? PORTAL_POSITIONS[0].z + 8.0 : 13);
          const initY =
            oldY ??
            peer.pos?.y ??
            (activeZone === 'overworld' ? groundHeightAtOverworld(initX, initZ) : 0);
          pAvatar.group.position.set(initX, initY, initZ);
          pAvatar.group.rotation.y = oldRy;
          pAvatar.prevX = initX;
          pAvatar.prevZ = initZ;
          scene.add(pAvatar.group);
          peerAvatars.set(peer.id, pAvatar);
        }

        const tx = peer.pos?.x ?? (PORTAL_POSITIONS[0].x + ((pIdx % 4) - 1.5) * 1.6);
        const tz = peer.pos?.z ?? (activeZone === 'overworld' ? PORTAL_POSITIONS[0].z + 8.0 : 13);
        const ty =
          peer.pos?.y ??
          (activeZone === 'overworld' ? groundHeightAtOverworld(tx, tz) : 0);

        pAvatar.group.position.x = THREE.MathUtils.damp(pAvatar.group.position.x, tx, 8, dt);
        pAvatar.group.position.y = THREE.MathUtils.damp(pAvatar.group.position.y, ty, 8, dt);
        pAvatar.group.position.z = THREE.MathUtils.damp(pAvatar.group.position.z, tz, 8, dt);
        if (peer.pos?.ry !== undefined) {
          pAvatar.group.rotation.y = THREE.MathUtils.damp(
            pAvatar.group.rotation.y,
            peer.pos.ry,
            9,
            dt
          );
        }

        const movedDist = Math.hypot(
          pAvatar.group.position.x - pAvatar.prevX,
          pAvatar.group.position.z - pAvatar.prevZ
        );
        pAvatar.prevX = pAvatar.group.position.x;
        pAvatar.prevZ = pAvatar.group.position.z;

        if (movedDist > 0.015) {
          pAvatar.walkPhase += dt * 13;
          const swing = Math.sin(pAvatar.walkPhase) * 0.6;
          pAvatar.leftLeg.rotation.x = swing;
          pAvatar.rightLeg.rotation.x = -swing;
          pAvatar.leftArm.rotation.x = -swing * 0.7;
          pAvatar.rightArm.rotation.x = swing * 0.7;
        } else {
          pAvatar.leftLeg.rotation.x = THREE.MathUtils.damp(pAvatar.leftLeg.rotation.x, 0, 10, dt);
          pAvatar.rightLeg.rotation.x = THREE.MathUtils.damp(pAvatar.rightLeg.rotation.x, 0, 10, dt);
          pAvatar.leftArm.rotation.x = THREE.MathUtils.damp(pAvatar.leftArm.rotation.x, 0, 10, dt);
          pAvatar.rightArm.rotation.x = THREE.MathUtils.damp(pAvatar.rightArm.rotation.x, 0, 10, dt);
        }
      });

      peerAvatars.forEach((parts, id) => {
        if (!seenPeerIds.has(id)) {
          scene.remove(parts.group);
          disposeGroupResources(parts.group);
          peerAvatars.delete(id);
        }
      });

      // Smooth 3rd-person Chase Camera (panoramic floating-world framing)
      const camDist = 11.2;
      const horizDist = camDist * Math.cos(camPitch);
      const vertDist = camDist * Math.sin(camPitch) + 2.1;
      _camDesired.set(
        myAvatar.group.position.x + Math.sin(camYaw) * horizDist,
        myAvatar.group.position.y + vertDist,
        myAvatar.group.position.z + Math.cos(camYaw) * horizDist
      );
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 9, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 9, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 9, dt);
      _camTarget.set(
        myAvatar.group.position.x,
        myAvatar.group.position.y + 1.65,
        myAvatar.group.position.z
      );
      camera.lookAt(_camTarget);
      skyDome.mesh.position.copy(camera.position);

      keyLight.position.set(
        myAvatar.group.position.x + 22,
        myAvatar.group.position.y + 34,
        myAvatar.group.position.z + 18
      );
      keyLight.target.position.copy(myAvatar.group.position);

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('pointerdown', onPointerDownCanvas);
      window.removeEventListener('pointermove', onPointerMoveCanvas);
      window.removeEventListener('pointerup', onPointerUpCanvas);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();

      textures.disposeAll();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  function handleJoystickPointer(e: React.PointerEvent<HTMLDivElement>) {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(18, (landscapeFit ? 84 : rect.width) / 2 - 14);
    const physDx = e.clientX - cx;
    const physDy = e.clientY - cy;
    const dx = cssRotated90Ref.current ? physDy : physDx;
    const dy = cssRotated90Ref.current ? -physDx : physDy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoyKnob({ x: kx, y: ky });
    joyVecRef.current = {
      x: maxR > 0 ? kx / maxR : 0,
      y: maxR > 0 ? ky / maxR : 0,
    };
  }

  function resetJoystick() {
    setJoyKnob({ x: 0, y: 0 });
    joyVecRef.current = { x: 0, y: 0 };
  }

  const activeIslandNum = Math.floor(Math.max(0, currentQuestionIndex) / 4) + 1;
  const inDimension = currentZoneUi !== 'overworld';

  if (webglError) {
    return (
      <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#0d193b] p-6 text-center space-y-3">
        <p className="text-sm text-[#dbe6ff]">
          Perangkat tidak mendukung WebGL 3D. Klik tombol di bawah untuk langsung tiba di Menara Pos {currentQuestionIndex + 1} dan mulai waktumu.
        </p>
        <button
          type="button"
          onClick={() => {
            if (hasArrivedAtCurrent) {
              onOpenChallenge();
            } else {
              onReachStation?.(currentQuestionIndex);
            }
          }}
          className="px-5 py-2.5 rounded-xl bg-[#ffd166] text-[#102044] font-bold text-sm"
        >
          {hasArrivedAtCurrent
            ? `Buka Soal Pos ${currentQuestionIndex + 1}`
            : `Tiba di Pos ${currentQuestionIndex + 1} & Mulai Soal`}
        </button>
      </div>
    );
  }

  return (
    <div
      className={
        landscapeFit
          ? 'relative w-full h-full overflow-hidden bg-[#0e1c42] select-none'
          : 'relative w-full h-[470px] sm:h-[560px] rounded-2xl overflow-hidden border border-[#9fc2ff]/25 bg-[#0e1c42] select-none'
      }
    >
      {/* Isolated WebGL Mount */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Portal Transition Flash Banner */}
      {portalFlashText && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-5 py-2.5 rounded-xl bg-[#0b1430]/95 border-2 border-[#ffd166] text-[#ffd166] text-xs sm:text-sm font-extrabold shadow-2xl text-center">
          {portalFlashText}
        </div>
      )}

      {/* Top Left HUD (solid translucent surface, no backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 z-10 pointer-events-none flex flex-col gap-1.5 max-w-[68%]">
        <div className="px-3.5 py-2 rounded-xl bg-[#0b1430]/92 border border-white/15 text-xs text-white flex items-center gap-2">
          {mode === 'waiting' ? (
            <Users className="w-4 h-4 text-[#72e5f2] shrink-0" />
          ) : (
            <Compass className="w-4 h-4 text-[#ffd166] shrink-0" />
          )}
          <span>
            {mode === 'waiting'
              ? inDimension
                ? `Pratinjau Dimensi ${currentZoneUi.replace('island-', 'Pulau ')} · Menunggu Guru Memulai`
                : `Dunia 5 Pulau · ${players.length} Penjelajah Online · Masuk Gerbang untuk lihat Dimensi`
              : !inDimension
              ? `Dunia 5 Pulau: Berjalanlah ke Gerbang Pulau ${activeIslandNum} (${distanceToTarget}m) untuk masuk Dimensi Pos!`
              : isCurrentAnswered
              ? `Pos ${currentQuestionIndex + 1} selesai! Jelajahi Dimensi Pulau ${activeIslandNum} sambil menunggu teman.`
              : hasArrivedAtCurrent || nearActiveTarget
              ? `Kamu sudah tiba di Menara Pos ${currentQuestionIndex + 1}! Waktu pribadimu berjalan.`
              : `Dimensi Pulau ${activeIslandNum}: Menuju Menara Pos ${currentQuestionIndex + 1} (${distanceToTarget}m)`}
          </span>
        </div>
        <div className="px-3 py-1 rounded-lg bg-[#0b1430]/88 border border-white/10 text-[11px] text-[#b9c8e9] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 w-fit">
          <span className="font-bold text-[#72e5f2]">
            {inDimension ? `Dimensi ${currentZoneUi.replace('island-', 'Pulau ')}` : 'Dunia 5 Pulau'}
          </span>
          <span>·</span>
          <span>WASD / Joystick: Jalan</span>
          <span>·</span>
          <span>Koin: {localCoinsCollected}</span>
          {mode === 'playing' && (
            <>
              <span>·</span>
              <span>Terjawab: {answeredCount}/20</span>
            </>
          )}
        </div>
      </div>

      {/* Top Right Quick Action Buttons */}
      <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center justify-end gap-2">
        {mode === 'waiting' && onOpenCharacterPicker && (
          <button
            type="button"
            onClick={onOpenCharacterPicker}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ffd166] hover:brightness-105 text-[#102044] text-xs font-extrabold shadow-lg transition-all"
          >
            <Palette className="w-3.5 h-3.5" />
            Ganti Karakter
          </button>
        )}

        {inDimension ? (
          <button
            type="button"
            onClick={() => {
              manualToggleDimensionRef.current = 'exit_overworld';
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b1430]/92 hover:bg-[#14254d] border border-white/20 text-xs font-semibold text-[#72e5f2] transition-colors"
          >
            <DoorOpen className="w-3.5 h-3.5" />
            Ke Dunia 5 Pulau
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              resetToIslandStartRef.current = true;
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b1430]/92 hover:bg-[#14254d] border border-white/20 text-xs font-semibold text-[#72e5f2] transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            Ke Awal Pulau {activeIslandNum}
          </button>
        )}

        {mode === 'playing' && (hasArrivedAtCurrent || isCurrentAnswered) && (
          <button
            type="button"
            onClick={onOpenChallenge}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ffd166] hover:brightness-105 text-[#102044] text-xs font-extrabold shadow-lg transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isCurrentAnswered
              ? `Lihat Soal Pos ${currentQuestionIndex + 1}`
              : `Buka Soal Pos ${currentQuestionIndex + 1}`}
          </button>
        )}
      </div>

      {/* Mobile / Touch Controls */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-3">
        <div
          ref={joystickRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handleJoystickPointer(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') {
              handleJoystickPointer(e);
            }
          }}
          onPointerUp={resetJoystick}
          onPointerCancel={resetJoystick}
          className="w-24 h-24 rounded-full bg-[#0b1430]/75 border-2 border-[#72e5f2]/45 relative touch-none flex items-center justify-center"
          aria-label="Joystick gerak karakter"
        >
          <div
            className="w-10 h-10 rounded-full bg-[#72e5f2] border-2 border-white shadow-md pointer-events-none"
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
            }}
          />
        </div>
      </div>

      <div className="absolute bottom-5 right-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onPointerDown={() => {
            jumpRequestRef.current = true;
          }}
          onClick={() => {
            jumpRequestRef.current = true;
          }}
          className="w-16 h-16 rounded-full bg-[#ffd166] active:scale-95 text-[#102044] font-extrabold text-xs shadow-lg border-2 border-white/80 flex flex-col items-center justify-center gap-0.5"
        >
          <ArrowUp className="w-5 h-5" />
          Lompat
        </button>
      </div>
    </div>
  );
}
