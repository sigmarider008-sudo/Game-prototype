import {
  ARENA_BOTTOM,
  ARENA_CX,
  ARENA_CY,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  ATMOSPHERES,
  CENSER_CATALOG,
  PALETTE,
  WORLD_H,
  WORLD_W,
} from './constants';
import { createSeededRandom } from './math';
import type { ParticlePool } from './particles';
import { CLOISTER_POOL, KILN_PIT, SANCTUM_DAIS, SHRINE_ALTAR } from './rooms';
import {
  computePillarFogShadow,
  computeVolumetricFogProfile,
  type VolumetricFogProfile,
} from './rules';
import archerRocketUrl from '../assets/images/archer_rocket_sprite_1798388974108.jpg';
import mapCourtyardTileUrl from '../assets/images/map_courtyard_tile_1798478567830.jpg';
import mapBrazierUrl from '../assets/images/map_brazier_1798478566080.jpg';
import mapStonePillarUrl from '../assets/images/map_stone_pillar_1798478567713.jpg';
import mapGreatBellUrl from '../assets/images/map_great_bell_1798478569598.jpg';
import mapShrineAltarUrl from '../assets/images/map_shrine_altar_1798478568301.jpg';
import mapStoneLanternUrl from '../assets/images/map_stone_lantern_1798478567506.jpg';
import lampFlameStripUrl from '../assets/images/lamp_flame_strip_1798479495050.jpg';
import lampSmokeStripUrl from '../assets/images/lamp_smoke_strip_1798479495130.jpg';
import type {
  Brazier,
  CenserId,
  CinderDrop,
  DifficultyId,
  Enemy,
  FloatingCallout,
  Leaf,
  Pillar,
  Player,
  Projectile,
  RoomGate,
  RoomId,
  ScorchDecal,
  Shockwave,
  SlashCut,
} from './types';

export interface RenderState {
  time: number;
  isTitle: boolean;
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  player: Player;
  pillars: Pillar[];
  braziers: Brazier[];
  enemies: Enemy[];
  projectiles: Projectile[];
  shockwaves: Shockwave[];
  slashCuts?: SlashCut[];
  decals: ScorchDecal[];
  callouts: FloatingCallout[];
  leaves: Leaf[];
  particles: ParticlePool;
  litCount: number;
  lowHpPulse: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseAimActive: boolean;
  bossTension?: number;
  bossPhase2?: boolean;
  bossIntroActive?: boolean;
  roomId?: RoomId;
  openGates?: RoomGate[];
  kilnTelegraph?: number;
  kilnAuraActive?: boolean;
  shrineUsed?: boolean;
  sanctumShadow?: number;
  roomTransitionAlpha?: number;
  censerId?: CenserId;
  dashCooldownMax?: number;
  parryCooldownMax?: number;
  cinderDrops?: CinderDrop[];
}

type SpriteKey =
  | 'keeper'
  | 'keeperIdle'
  | 'keeperSprint'
  | 'keeperDiagUp'
  | 'keeperDiagDown'
  | 'wisp'
  | 'archer'
  | 'ram'
  | 'snuffer'
  | 'warden'
  | 'wardenDiagUp'
  | 'wardenDiagDown'
  | 'wardenP2'
  | 'wardenP2DiagUp'
  | 'wardenP2DiagDown';

const SPRITE_META: Record<
  SpriteKey,
  { url: string; nativeFacing: 1 | -1; frameCount: number; frameSize: number }
> = {
  keeper: { url: '/src/assets/images/keeper_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 256 },
  keeperIdle: { url: '/src/assets/images/keeper_idle_strip.png', nativeFacing: 1, frameCount: 10, frameSize: 256 },
  keeperSprint: { url: '/src/assets/images/keeper_sprint_strip.png', nativeFacing: 1, frameCount: 8, frameSize: 256 },
  keeperDiagUp: { url: '/src/assets/images/keeper_diag_up_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 256 },
  keeperDiagDown: { url: '/src/assets/images/keeper_diag_down_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 256 },
  wisp: { url: '/src/assets/images/wisp_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 256 },
  archer: { url: '/src/assets/images/archer_strip.png', nativeFacing: -1, frameCount: 4, frameSize: 256 },
  ram: { url: '/src/assets/images/ram_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 256 },
  snuffer: { url: '/src/assets/images/snuffer_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 256 },
  warden: { url: '/src/assets/images/warden_strip.png', nativeFacing: 1, frameCount: 8, frameSize: 384 },
  wardenDiagUp: { url: '/src/assets/images/warden_diag_up_strip.png', nativeFacing: 1, frameCount: 2, frameSize: 384 },
  wardenDiagDown: { url: '/src/assets/images/warden_diag_down_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 384 },
  wardenP2: { url: '/src/assets/images/warden_p2_strip.png', nativeFacing: 1, frameCount: 8, frameSize: 384 },
  wardenP2DiagUp: { url: '/src/assets/images/warden_p2_diag_up_strip.png', nativeFacing: 1, frameCount: 2, frameSize: 384 },
  wardenP2DiagDown: { url: '/src/assets/images/warden_p2_diag_down_strip.png', nativeFacing: 1, frameCount: 4, frameSize: 384 },
};

export class CourtyardRenderer {
  private readonly bgCanvas: HTMLCanvasElement;
  private readonly prevBgCanvas: HTMLCanvasElement;
  private readonly glowSprite: HTMLCanvasElement;
  private readonly redGlowSprite: HTMLCanvasElement;
  private readonly fogW = 320;
  private readonly fogH = 180;
  private readonly fogCanvas: HTMLCanvasElement;
  private readonly fogCtx: CanvasRenderingContext2D | null;
  private readonly fogNoiseA: HTMLCanvasElement;
  private readonly fogNoiseB: HTMLCanvasElement;
  private readonly carveSprite: HTMLCanvasElement;
  private readonly beamMaskCanvas: HTMLCanvasElement;
  private readonly beamTintCanvas: HTMLCanvasElement;
  private readonly warmScatterMask: HTMLCanvasElement;
  private readonly warmScatterTint: HTMLCanvasElement;
  private readonly pillarShadowSprite: HTMLCanvasElement;
  private cachedBeamRgb = '';
  private cachedScatterRgb = '';
  private readonly grainPattern: CanvasPattern | null;
  private readonly sprites: Partial<Record<SpriteKey, HTMLImageElement>> = {};
  private readonly flashSprites: Partial<Record<SpriteKey, HTMLCanvasElement>> = {};
  private readonly tintSprites: Partial<Record<SpriteKey, HTMLCanvasElement>> = {};
  private archerRocketSprite: HTMLCanvasElement | null = null;
  private archerRocketGoldSprite: HTMLCanvasElement | null = null;
  private mapFloorTileCanvas: HTMLCanvasElement | null = null;
  private mapBrazierSprite: HTMLCanvasElement | null = null;
  private mapBrazierUnlitSprite: HTMLCanvasElement | null = null;
  private mapPillarSprite: HTMLCanvasElement | null = null;
  private mapPillarFlashSprite: HTMLCanvasElement | null = null;
  private mapBellSprite: HTMLCanvasElement | null = null;
  private mapBellDimSprite: HTMLCanvasElement | null = null;
  private mapShrineSprite: HTMLCanvasElement | null = null;
  private mapLanternSprite: HTMLCanvasElement | null = null;
  private lampFlameFrames: HTMLCanvasElement[] = [];
  private lampSmokeFrames: HTMLCanvasElement[] = [];
  private readonly fireballSprite: HTMLCanvasElement;
  private readonly fireballGoldSprite: HTMLCanvasElement;
  private backdropCanvas: HTMLCanvasElement | null = null;
  private backdropW = 0;
  private backdropH = 0;
  private difficulty: DifficultyId = 'standard';
  private roomId: RoomId = 'courtyard';
  private themeFadeStart = -10;
  private lastRenderTime = 0;
  private playerIdleTimer = 0;
  private playerSprintTimer = 0;
  private playerAnimLastTime = 0;
  private lastSprintStep = -1;
  private footDust: Array<{ x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }> = [];
  private lastWardenStep = -1;
  private wardenDust: Array<{ x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }> = [];

  constructor(onLoadProgress?: (loaded: number, total: number) => void) {
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = WORLD_W;
    this.bgCanvas.height = WORLD_H;
    this.prevBgCanvas = document.createElement('canvas');
    this.prevBgCanvas.width = WORLD_W;
    this.prevBgCanvas.height = WORLD_H;
    this.glowSprite = this.createGlowSprite(
      'rgba(255, 206, 110, 0.38)',
      'rgba(235, 134, 46, 0.16)',
      'rgba(235, 134, 46, 0)'
    );
    this.redGlowSprite = this.createGlowSprite(
      'rgba(242, 115, 91, 0.28)',
      'rgba(217, 78, 59, 0.10)',
      'rgba(217, 78, 59, 0)'
    );
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogW;
    this.fogCanvas.height = this.fogH;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogNoiseA = this.createFogNoiseSheet(4207, 24, 34, 68, 22, 42, 0.22);
    this.fogNoiseB = this.createFogNoiseSheet(9103, 38, 16, 40, 12, 26, 0.18);
    this.carveSprite = this.createCarveSprite();
    this.beamMaskCanvas = this.createBeamMask();
    this.beamTintCanvas = document.createElement('canvas');
    this.beamTintCanvas.width = this.beamMaskCanvas.width;
    this.beamTintCanvas.height = this.beamMaskCanvas.height;
    this.warmScatterMask = this.createWarmScatterMask();
    this.warmScatterTint = document.createElement('canvas');
    this.warmScatterTint.width = this.warmScatterMask.width;
    this.warmScatterTint.height = this.warmScatterMask.height;
    this.pillarShadowSprite = this.createPillarShadowSprite();
    this.fireballSprite = this.createFireballSprite(false);
    this.fireballGoldSprite = this.createFireballSprite(true);
    this.grainPattern = this.createGrainPattern();
    this.preloadSprites(onLoadProgress);
    this.bakeCourtyard();
  }

  private bakeTintedSprite(img: HTMLImageElement, fill: string): HTMLCanvasElement | null {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = fill;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  private bakeArcherRocketSprites(img: HTMLImageElement): void {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (srcW <= 0 || srcH <= 0) return;

    const raw = document.createElement('canvas');
    raw.width = srcW;
    raw.height = srcH;
    const rg = raw.getContext('2d', { willReadFrequently: true });
    if (!rg) return;
    rg.drawImage(img, 0, 0);

    const imgData = rg.getImageData(0, 0, srcW, srcH);
    const data = imgData.data;
    let minX = srcW;
    let minY = srcH;
    let maxX = 0;
    let maxY = 0;

    for (let y = 0; y < srcH; y++) {
      const rowOffset = y * srcW * 4;
      for (let x = 0; x < srcW; x++) {
        const i = rowOffset + x * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maxRB = r > b ? r : b;
        const greenExcess = g - maxRB;

        if (greenExcess > 56) {
          data[i + 3] = 0;
        } else if (greenExcess > 14) {
          const alpha = Math.round(255 * (1 - (greenExcess - 14) / 42));
          data[i + 3] = Math.min(data[i + 3], Math.max(0, alpha));
          data[i + 1] = Math.min(g, maxRB);
        } else if (greenExcess > 4) {
          data[i + 1] = Math.min(g, maxRB + 4);
        }

        if (data[i + 3] > 24) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return;
    rg.putImageData(imgData, 0, 0);

    const pad = 4;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(srcW - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(srcH - cy, maxY - minY + 1 + pad * 2);

    const targetW = 256;
    const targetH = Math.max(1, Math.round((ch / cw) * targetW));

    const normal = document.createElement('canvas');
    normal.width = targetW;
    normal.height = targetH;
    const ng = normal.getContext('2d');
    if (!ng) return;
    ng.imageSmoothingEnabled = true;
    ng.imageSmoothingQuality = 'high';
    ng.drawImage(raw, cx, cy, cw, ch, 0, 0, targetW, targetH);
    this.archerRocketSprite = normal;

    const gold = document.createElement('canvas');
    gold.width = targetW;
    gold.height = targetH;
    const gg = gold.getContext('2d');
    if (!gg) return;
    gg.drawImage(normal, 0, 0);
    gg.globalCompositeOperation = 'source-atop';
    gg.fillStyle = 'rgba(255, 218, 120, 0.52)';
    gg.fillRect(0, 0, targetW, targetH);
    this.archerRocketGoldSprite = gold;
  }

  /** Flood-fill background cutout from all borders so dark ink outlines stay razor-sharp. */
  private bakePropSprite(
    img: HTMLImageElement,
    mode: 'dark' | 'light',
    targetMaxDim: number,
    punchInteriorWhite = false
  ): HTMLCanvasElement | null {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (srcW <= 0 || srcH <= 0) return null;

    const raw = document.createElement('canvas');
    raw.width = srcW;
    raw.height = srcH;
    const rg = raw.getContext('2d', { willReadFrequently: true });
    if (!rg) return null;
    rg.drawImage(img, 0, 0);

    const imgData = rg.getImageData(0, 0, srcW, srcH);
    const data = imgData.data;
    const totalPx = srcW * srcH;
    const bgMask = new Uint8Array(totalPx);
    const queue = new Int32Array(totalPx);
    let head = 0;
    let tail = 0;

    const isBgCandidate = (idx: number, strictInterior = false): boolean => {
      const i = idx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (mode === 'dark') {
        const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
        return mx <= 24 && r + g + b <= 46;
      }
      const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
      const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
      if (strictInterior) {
        return r >= 238 && g >= 238 && b >= 238 && mx - mn <= 16;
      }
      return r >= 224 && g >= 224 && b >= 224 && mx - mn <= 24;
    };

    const enqueue = (idx: number) => {
      if (bgMask[idx] === 1) return;
      if (!isBgCandidate(idx)) return;
      bgMask[idx] = 1;
      queue[tail++] = idx;
    };

    for (let x = 0; x < srcW; x++) {
      enqueue(x);
      enqueue((srcH - 1) * srcW + x);
    }
    for (let y = 1; y < srcH - 1; y++) {
      enqueue(y * srcW);
      enqueue(y * srcW + (srcW - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % srcW;
      const y = (idx - x) / srcW;
      if (x > 0) enqueue(idx - 1);
      if (x < srcW - 1) enqueue(idx + 1);
      if (y > 0) enqueue(idx - srcW);
      if (y < srcH - 1) enqueue(idx + srcW);
    }

    // Punch enclosed pure-white gaps (e.g. between crimson timber legs of the great bell frame)
    if (punchInteriorWhite && mode === 'light') {
      for (let idx = 0; idx < totalPx; idx++) {
        if (bgMask[idx] === 1) continue;
        if (isBgCandidate(idx, true)) {
          bgMask[idx] = 1;
        }
      }
    }

    let minX = srcW;
    let minY = srcH;
    let maxX = 0;
    let maxY = 0;

    for (let y = 0; y < srcH; y++) {
      const row = y * srcW;
      for (let x = 0; x < srcW; x++) {
        const idx = row + x;
        const i = idx * 4;
        if (bgMask[idx] === 1) {
          data[i + 3] = 0;
          continue;
        }
        // Soften 1px fringe pixels directly touching the cutout background
        const touchesBg =
          (x > 0 && bgMask[idx - 1] === 1) ||
          (x < srcW - 1 && bgMask[idx + 1] === 1) ||
          (y > 0 && bgMask[idx - srcW] === 1) ||
          (y < srcH - 1 && bgMask[idx + srcW] === 1);
        if (touchesBg) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (mode === 'light') {
            const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
            const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
            if (r > 186 && g > 186 && b > 186 && mx - mn < 30) {
              data[i + 3] = Math.round(((255 - (r + g + b) / 3) / 70) * 200);
            }
          } else {
            const sum = r + g + b;
            if (sum < 42) {
              data[i + 3] = Math.round(Math.max(0, (sum - 10) / 32) * 235);
            }
          }
        }
        if (data[i + 3] > 24) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return null;
    rg.putImageData(imgData, 0, 0);

    const pad = 2;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(srcW - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(srcH - cy, maxY - minY + 1 + pad * 2);
    const scale = targetMaxDim / Math.max(cw, ch);
    const outW = Math.max(1, Math.round(cw * scale));
    const outH = Math.max(1, Math.round(ch * scale));

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const og = out.getContext('2d');
    if (!og) return null;
    og.imageSmoothingEnabled = true;
    og.imageSmoothingQuality = 'high';
    og.drawImage(raw, cx, cy, cw, ch, 0, 0, outW, outH);
    return out;
  }

  private bakeOverlayVariant(
    src: HTMLCanvasElement,
    overlayStyle: string,
    op: GlobalCompositeOperation = 'source-atop'
  ): HTMLCanvasElement | null {
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const og = out.getContext('2d');
    if (!og) return null;
    og.drawImage(src, 0, 0);
    og.globalCompositeOperation = op;
    og.fillStyle = overlayStyle;
    og.fillRect(0, 0, out.width, out.height);
    return out;
  }

  private bakeTiledFloorCanvas(img: HTMLImageElement, tileSize: number): HTMLCanvasElement | null {
    const out = document.createElement('canvas');
    out.width = tileSize;
    out.height = tileSize;
    const og = out.getContext('2d');
    if (!og) return null;
    og.imageSmoothingEnabled = true;
    og.imageSmoothingQuality = 'high';
    og.drawImage(img, 0, 0, tileSize, tileSize);
    return out;
  }

  /** Slice a horizontal strip of sprites on pure black into base-centered frames with clean alpha. */
  private bakeAnimatedStripFrames(
    img: HTMLImageElement,
    expectedCount: number,
    outW: number,
    outH: number,
    softMode: 'flame' | 'smoke'
  ): HTMLCanvasElement[] {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (srcW <= 0 || srcH <= 0) return [];

    const raw = document.createElement('canvas');
    raw.width = srcW;
    raw.height = srcH;
    const rg = raw.getContext('2d', { willReadFrequently: true });
    if (!rg) return [];
    rg.drawImage(img, 0, 0);

    const imgData = rg.getImageData(0, 0, srcW, srcH);
    const data = imgData.data;

    // 1. Detect horizontal frame islands via column energy so slight leans never get clipped
    const colEnergy = new Float32Array(srcW);
    for (let x = 0; x < srcW; x++) {
      let sum = 0;
      for (let y = 0; y < srcH; y++) {
        const i = (y * srcW + x) * 4;
        const mx = Math.max(data[i], data[i + 1], data[i + 2]);
        if (mx > 18) sum += mx;
      }
      colEnergy[x] = sum;
    }

    const islands: Array<[number, number]> = [];
    const activeThresh = srcH * 4.5;
    let inIsland = false;
    let start = 0;
    for (let x = 0; x < srcW; x++) {
      const active = colEnergy[x] > activeThresh;
      if (active && !inIsland) {
        inIsland = true;
        start = x;
      } else if (!active && inIsland) {
        inIsland = false;
        if (x - start > Math.max(24, srcW * 0.04)) {
          islands.push([start, x - 1]);
        }
      }
    }
    if (inIsland && srcW - start > Math.max(24, srcW * 0.04)) {
      islands.push([start, srcW - 1]);
    }

    const ranges: Array<[number, number]> =
      islands.length === expectedCount
        ? islands
        : Array.from({ length: expectedCount }, (_, k) => [
            Math.floor((k * srcW) / expectedCount),
            Math.floor(((k + 1) * srcW) / expectedCount) - 1,
          ]);

    // 2. Convert pure black background into clean un-premultiplied alpha with zero dark box
    const lowCut = softMode === 'flame' ? 12 : 10;
    const rampSpan = softMode === 'flame' ? 92 : 108;
    for (let idx = 0; idx < srcW * srcH; idx++) {
      const i = idx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const mx = Math.max(r, g, b);
      if (mx <= lowCut) {
        data[i + 3] = 0;
        continue;
      }
      if (mx < lowCut + rampSpan) {
        const t = (mx - lowCut) / rampSpan;
        const a = Math.pow(t, softMode === 'flame' ? 0.85 : 1.05);
        data[i + 3] = Math.min(255, Math.round(a * 255));
        // Un-premultiply slightly against black so warm orange/cool grey edges stay luminous
        const boost = 1 / Math.max(0.32, a);
        data[i] = Math.min(255, Math.round(r * boost));
        data[i + 1] = Math.min(255, Math.round(g * boost));
        data[i + 2] = Math.min(255, Math.round(b * boost));
      } else {
        data[i + 3] = 255;
      }
    }
    rg.putImageData(imgData, 0, 0);

    // 3. Tightly crop each frame and align its bottom-center base onto a uniform output canvas
    const outFrames: HTMLCanvasElement[] = [];
    for (const [rx0, rx1] of ranges) {
      const x0 = Math.max(0, rx0 - 6);
      const x1 = Math.min(srcW - 1, rx1 + 6);
      let minX = x1;
      let maxX = x0;
      let minY = srcH;
      let maxY = 0;

      for (let y = 0; y < srcH; y++) {
        for (let x = x0; x <= x1; x++) {
          const a = data[(y * srcW + x) * 4 + 3];
          if (a > 36) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) continue;

      const ch = maxY - minY + 1;
      // Weighted X centroid across the lower 18% of pixels so flame/smoke bases never wobble sideways
      const baseTop = Math.max(minY, Math.floor(maxY - ch * 0.18));
      let sumWX = 0;
      let sumW = 0;
      for (let y = baseTop; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const a = data[(y * srcW + x) * 4 + 3];
          if (a > 64) {
            sumWX += x * a;
            sumW += a;
          }
        }
      }
      const anchorX = sumW > 0 ? sumWX / sumW : (minX + maxX) * 0.5;
      const anchorY = maxY;

      // Fit frame cleanly with side breathing room inside uniform canvas
      const halfSpanX = Math.max(anchorX - minX, maxX - anchorX) + 4;
      const scale = Math.min((outW * 0.46) / Math.max(1, halfSpanX), (outH * 0.92) / Math.max(1, ch));
      const dw = (x1 - x0 + 1) * scale;
      const dh = ch * scale;
      const destX = outW * 0.5 - (anchorX - x0) * scale;
      const destY = outH - 6 - (anchorY - minY) * scale;

      const frame = document.createElement('canvas');
      frame.width = outW;
      frame.height = outH;
      const fg = frame.getContext('2d');
      if (!fg) continue;
      fg.imageSmoothingEnabled = true;
      fg.imageSmoothingQuality = 'high';
      fg.drawImage(raw, x0, minY, x1 - x0 + 1, ch, destX, destY, dw, dh);
      outFrames.push(frame);
    }

    return outFrames;
  }

  /** Crossfade seamlessly between consecutive animated strip frames anchored at bottom-center (0, 0). */
  private drawAnimatedStrip(
    ctx: CanvasRenderingContext2D,
    frames: HTMLCanvasElement[],
    drawW: number,
    drawH: number,
    time: number,
    fps: number,
    phaseOffset: number,
    alpha: number,
    flipX = false,
    additiveGlow = false
  ): void {
    const count = frames.length;
    if (count === 0) return;
    const rawPhase = ((time * fps + phaseOffset) % count + count) % count;
    const idxA = Math.floor(rawPhase);
    const idxB = (idxA + 1) % count;
    const t = rawPhase - idxA;
    // Smoothstep crossfade removes frame-stepping jitter while keeping lively hand-drawn silhouettes
    const blend = t * t * (3 - 2 * t);

    ctx.save();
    if (flipX) ctx.scale(-1, 1);
    const x = -drawW * 0.5;
    const y = -drawH;

    if (additiveGlow) {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.globalAlpha = alpha * (1 - blend * 0.65);
    ctx.drawImage(frames[idxA], x, y, drawW, drawH);
    ctx.globalAlpha = alpha * (blend * 0.92);
    ctx.drawImage(frames[idxB], x, y, drawW, drawH);
    ctx.restore();
  }

  private preloadSprites(onLoadProgress?: (loaded: number, total: number) => void): void {
    const keys = Object.keys(SPRITE_META) as SpriteKey[];
    const total = keys.length + 9;
    let loaded = 0;
    const tick = () => {
      loaded += 1;
      onLoadProgress?.(loaded, total);
    };
    onLoadProgress?.(0, total);
    keys.forEach((key) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.sprites[key] = img;
        const flash = this.bakeTintedSprite(img, '#FFFFFF');
        if (flash) this.flashSprites[key] = flash;
        const tintColor =
          key === 'keeper' ||
          key === 'keeperIdle' ||
          key === 'keeperSprint' ||
          key === 'keeperDiagUp' ||
          key === 'keeperDiagDown'
            ? PALETTE.brassBright
            : key === 'snuffer'
              ? PALETTE.jadeBright
              : PALETTE.cinnabarBright;
        const tint = this.bakeTintedSprite(img, tintColor);
        if (tint) this.tintSprites[key] = tint;
        tick();
      };
      img.onerror = () => {
        tick();
      };
      img.src = SPRITE_META[key].url;
    });

    const rocketImg = new Image();
    rocketImg.decoding = 'async';
    rocketImg.onload = () => {
      this.bakeArcherRocketSprites(rocketImg);
      tick();
    };
    rocketImg.onerror = () => {
      tick();
    };
    rocketImg.src = archerRocketUrl;

    const loadMapAsset = (url: string, onReady: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        onReady(img);
        tick();
      };
      img.onerror = () => {
        tick();
      };
      img.src = url;
    };

    loadMapAsset(mapCourtyardTileUrl, (img) => {
      this.mapFloorTileCanvas = this.bakeTiledFloorCanvas(img, 180);
      this.bakeCourtyard();
    });

    loadMapAsset(mapBrazierUrl, (img) => {
      const normal = this.bakePropSprite(img, 'dark', 192, false);
      if (normal) {
        this.mapBrazierSprite = normal;
        this.mapBrazierUnlitSprite = this.bakeOverlayVariant(normal, 'rgba(34, 46, 68, 0.56)');
      }
    });

    loadMapAsset(mapStonePillarUrl, (img) => {
      const normal = this.bakePropSprite(img, 'dark', 224, false);
      if (normal) {
        this.mapPillarSprite = normal;
        this.mapPillarFlashSprite = this.bakeOverlayVariant(normal, 'rgba(255, 248, 228, 0.72)');
      }
    });

    loadMapAsset(mapGreatBellUrl, (img) => {
      const normal = this.bakePropSprite(img, 'light', 256, true);
      if (normal) {
        this.mapBellSprite = normal;
        this.mapBellDimSprite = this.bakeOverlayVariant(normal, 'rgba(42, 48, 66, 0.44)');
      }
    });

    loadMapAsset(mapShrineAltarUrl, (img) => {
      const normal = this.bakePropSprite(img, 'dark', 256, false);
      if (normal) this.mapShrineSprite = normal;
    });

    loadMapAsset(mapStoneLanternUrl, (img) => {
      const normal = this.bakePropSprite(img, 'light', 160, false);
      if (normal) {
        this.mapLanternSprite = normal;
        this.bakeCourtyard();
      }
    });

    loadMapAsset(lampFlameStripUrl, (img) => {
      const frames = this.bakeAnimatedStripFrames(img, 4, 144, 192, 'flame');
      if (frames.length > 0) this.lampFlameFrames = frames;
    });

    loadMapAsset(lampSmokeStripUrl, (img) => {
      const frames = this.bakeAnimatedStripFrames(img, 4, 128, 192, 'smoke');
      if (frames.length > 0) this.lampSmokeFrames = frames;
    });
  }

  private hasSprite(key: SpriteKey): boolean {
    const img = this.sprites[key];
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  private drawSprite(
    ctx: CanvasRenderingContext2D,
    key: SpriteKey,
    drawSize: number,
    bottomY: number,
    facingX: 1 | -1,
    frameIndex = 0,
    variant: 'normal' | 'flash' | 'tint' = 'normal'
  ): boolean {
    const img =
      variant === 'flash'
        ? this.flashSprites[key] ?? this.sprites[key]
        : variant === 'tint'
          ? this.tintSprites[key] ?? this.flashSprites[key] ?? this.sprites[key]
          : this.sprites[key];
    if (!img) return false;
    const meta = SPRITE_META[key];
    const fi = Math.max(0, Math.min(meta.frameCount - 1, frameIndex | 0));
    const sx = fi * meta.frameSize;
    const flip = facingX !== meta.nativeFacing;
    ctx.save();
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      sx,
      0,
      meta.frameSize,
      meta.frameSize,
      -drawSize * 0.5,
      bottomY - drawSize,
      drawSize,
      drawSize
    );
    ctx.restore();
    return true;
  }

  /** Switch the active sky/moon/lighting atmosphere with an optional smooth visual crossfade */
  setDifficulty(diff: DifficultyId, crossfade = true): void {
    if (this.difficulty === diff && !crossfade) return;
    if (crossfade) {
      const pctx = this.prevBgCanvas.getContext('2d');
      if (pctx) {
        pctx.clearRect(0, 0, WORLD_W, WORLD_H);
        pctx.drawImage(this.bgCanvas, 0, 0);
      }
      this.themeFadeStart = this.lastRenderTime;
    } else {
      this.themeFadeStart = -10;
    }
    this.difficulty = diff;
    this.backdropCanvas = null; // Rebuild full-bleed sky backdrop for new mood
    this.bakeCourtyard();
  }

  /** Switch the active room architecture and rebake the hand-painted floor canvas */
  setRoom(room: RoomId): void {
    if (this.roomId === room) return;
    this.roomId = room;
    this.themeFadeStart = -10;
    this.bakeCourtyard();
  }

  private createGlowSprite(c0: string, c1: string, c2: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128);
      grad.addColorStop(0, c0);
      grad.addColorStop(0.45, c1);
      grad.addColorStop(1, c2);
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
    }
    return c;
  }

  private createFogNoiseSheet(
    seed: number,
    puffCount: number,
    minRx: number,
    maxRx: number,
    minRy: number,
    maxRy: number,
    baseAlpha: number
  ): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.fogW;
    c.height = this.fogH;
    const g = c.getContext('2d');
    if (!g) return c;
    const rng = createSeededRandom(seed);
    g.fillStyle = 'rgba(255, 255, 255, 0.015)';
    g.fillRect(0, 0, this.fogW, this.fogH);
    for (let i = 0; i < puffCount; i++) {
      const px = rng() * this.fogW;
      const py = rng() * this.fogH;
      const rx = minRx + rng() * (maxRx - minRx);
      const ry = minRy + rng() * (maxRy - minRy);
      const alpha = baseAlpha * (0.55 + rng() * 0.65);
      // 4 toroidal wraps ensure seamless scrolling with zero tile seams
      for (const ox of [-this.fogW, 0, this.fogW]) {
        for (const oy of [-this.fogH, 0, this.fogH]) {
          const cx = px + ox;
          const cy = py + oy;
          if (cx + rx < 0 || cx - rx > this.fogW || cy + ry < 0 || cy - ry > this.fogH) continue;
          g.save();
          g.translate(cx, cy);
          g.scale(1, ry / rx);
          const grad = g.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.5, `rgba(255, 255, 255, ${(alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          g.fillStyle = grad;
          g.beginPath();
          g.arc(0, 0, rx, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
    }
    return c;
  }

  private createCarveSprite(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
      grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.66)');
      grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.2)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    return c;
  }

  private createBeamMask(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 360;
    const g = c.getContext('2d');
    if (g) {
      const horiz = g.createLinearGradient(0, 0, 96, 0);
      horiz.addColorStop(0, 'rgba(255, 255, 255, 0)');
      horiz.addColorStop(0.26, 'rgba(255, 255, 255, 0.48)');
      horiz.addColorStop(0.5, 'rgba(255, 255, 255, 0.90)');
      horiz.addColorStop(0.74, 'rgba(255, 255, 255, 0.48)');
      horiz.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = horiz;
      g.fillRect(0, 0, 96, 360);

      g.globalCompositeOperation = 'destination-in';
      const vert = g.createLinearGradient(0, 0, 0, 360);
      vert.addColorStop(0, 'rgba(255, 255, 255, 0)');
      vert.addColorStop(0.32, 'rgba(255, 255, 255, 0.85)');
      vert.addColorStop(0.72, 'rgba(255, 255, 255, 0.42)');
      vert.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = vert;
      g.fillRect(0, 0, 96, 360);
    }
    return c;
  }

  private createPillarShadowSprite(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.save();
      g.translate(42, 32);
      g.scale(2.15, 0.9);
      const grad = g.createRadialGradient(0, 0, 2, 0, 0, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.48)');
      grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.14)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, 32, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    return c;
  }

  private createWarmScatterMask(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 192;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(96, 96, 18, 96, 96, 96);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.34)');
      grad.addColorStop(0.74, 'rgba(255, 255, 255, 0.14)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 192, 192);
    }
    return c;
  }

  private createFireballSprite(gold: boolean): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 112;
    c.height = 64;
    const g = c.getContext('2d');
    if (!g) return c;

    // Head centered near (82, 32), wavy flame tongues trailing toward (6, 32)
    const traceFlame = (pad: number) => {
      g.beginPath();
      g.moveTo(98 + pad, 32);
      g.bezierCurveTo(96 + pad, 14 - pad, 76, 8 - pad, 56, 14 - pad * 0.6);
      g.quadraticCurveTo(36, 18 - pad * 0.4, 14 - pad, 15);
      g.quadraticCurveTo(30, 24, 8 - pad, 32);
      g.quadraticCurveTo(30, 40, 14 - pad, 49);
      g.quadraticCurveTo(36, 46 + pad * 0.4, 56, 50 + pad * 0.6);
      g.bezierCurveTo(76, 56 + pad, 96 + pad, 50 + pad, 98 + pad, 32);
      g.closePath();
    };

    // Dark crisp silhouette border for readable pop over twilight flagstones & fog
    traceFlame(2.4);
    g.fillStyle = gold ? 'rgba(42, 26, 8, 0.92)' : 'rgba(34, 10, 14, 0.92)';
    g.fill();

    // Outer blazing flame envelope
    traceFlame(0);
    const bodyGrad = g.createLinearGradient(8, 32, 98, 32);
    if (gold) {
      bodyGrad.addColorStop(0, 'rgba(184, 114, 20, 0.15)');
      bodyGrad.addColorStop(0.38, '#E59B28');
      bodyGrad.addColorStop(0.75, '#FFE07D');
      bodyGrad.addColorStop(1, '#FFF9DC');
    } else {
      bodyGrad.addColorStop(0, 'rgba(180, 32, 24, 0.15)');
      bodyGrad.addColorStop(0.35, '#D93B26');
      bodyGrad.addColorStop(0.72, '#FF7B38');
      bodyGrad.addColorStop(1, '#FFD978');
    }
    g.fillStyle = bodyGrad;
    g.fill();

    // Inner bright flame tongue
    g.beginPath();
    g.moveTo(93, 32);
    g.bezierCurveTo(91, 20, 74, 16, 56, 22);
    g.quadraticCurveTo(38, 27, 24, 32);
    g.quadraticCurveTo(38, 37, 56, 42);
    g.bezierCurveTo(74, 48, 91, 44, 93, 32);
    g.closePath();
    g.fillStyle = gold ? '#FFF3BD' : '#FFC45C';
    g.fill();

    // Incandescent solar plasma core
    const coreGrad = g.createRadialGradient(80, 32, 2, 80, 32, 16);
    coreGrad.addColorStop(0, '#FFFFFF');
    coreGrad.addColorStop(0.55, gold ? '#FFF7CE' : '#FFE89E');
    coreGrad.addColorStop(1, 'rgba(255, 220, 120, 0)');
    g.fillStyle = coreGrad;
    g.beginPath();
    g.arc(80, 32, 16, 0, Math.PI * 2);
    g.fill();

    return c;
  }

  private ensureFogTints(profile: VolumetricFogProfile): void {
    if (this.cachedBeamRgb !== profile.beamRgb) {
      this.cachedBeamRgb = profile.beamRgb;
      const g = this.beamTintCanvas.getContext('2d');
      if (g) {
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, this.beamTintCanvas.width, this.beamTintCanvas.height);
        g.drawImage(this.beamMaskCanvas, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = `rgb(${profile.beamRgb})`;
        g.fillRect(0, 0, this.beamTintCanvas.width, this.beamTintCanvas.height);
      }
    }
    if (this.cachedScatterRgb !== profile.warmScatterRgb) {
      this.cachedScatterRgb = profile.warmScatterRgb;
      const g = this.warmScatterTint.getContext('2d');
      if (g) {
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, this.warmScatterTint.width, this.warmScatterTint.height);
        g.drawImage(this.warmScatterMask, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = `rgb(${profile.warmScatterRgb})`;
        g.fillRect(0, 0, this.warmScatterTint.width, this.warmScatterTint.height);
      }
    }
  }

  private createGrainPattern(): CanvasPattern | null {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    if (!g) return null;
    const rng = createSeededRandom(1337);
    const img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rng() > 0.5 ? 255 : 22;
      img.data[i] = v;
      img.data[i + 1] = v - 8;
      img.data[i + 2] = v - 18;
      img.data[i + 3] = Math.floor(rng() * 16);
    }
    g.putImageData(img, 0, 0);
    return g.createPattern(c, 'repeat');
  }

  private bakeCourtyard(): void {
    const ctx = this.bgCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);
    const rng = createSeededRandom(20261225);
    const theme = ATMOSPHERES[this.difficulty];

    // 1. Rich atmosphere-driven sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    skyGrad.addColorStop(0, theme.skyStops[0]);
    skyGrad.addColorStop(0.32, theme.skyStops[1]);
    skyGrad.addColorStop(0.58, theme.skyStops[2]);
    skyGrad.addColorStop(0.84, theme.skyStops[3]);
    skyGrad.addColorStop(1, theme.skyStops[4]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Warm sunset / blood-eclipse horizon glow rising behind the eastern cliff ridge
    const sunGlow = ctx.createRadialGradient(WORLD_W * 0.86, 86, 12, WORLD_W * 0.86, 86, 390);
    sunGlow.addColorStop(0, theme.horizonGlow[0]);
    sunGlow.addColorStop(0.45, theme.horizonGlow[1]);
    sunGlow.addColorStop(1, theme.horizonGlow[2]);
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Celestial body shifts dramatically per difficulty (Lantern Full / Waxing Harvest / Blood Eclipse)
    ctx.save();
    const mx = WORLD_W - 122;
    const my = 42;
    const corona = ctx.createRadialGradient(mx, my, 12, mx, my, theme.moonKind === 'eclipse' ? 68 : 48);
    corona.addColorStop(0, theme.moonCorona);
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(mx, my, theme.moonKind === 'eclipse' ? 68 : 48, 0, Math.PI * 2);
    ctx.fill();

    if (theme.moonKind === 'lantern') {
      ctx.fillStyle = theme.moonFill;
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.moonShadow;
      ctx.beginPath();
      ctx.arc(mx - 4, my - 3, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme.moonKind === 'waxing') {
      ctx.fillStyle = theme.moonFill;
      ctx.beginPath();
      ctx.arc(mx, my, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.moonShadow;
      ctx.beginPath();
      ctx.arc(mx - 8, my - 4, 16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dramatic Blood-Moon Totality Ring
      ctx.strokeStyle = 'rgba(255, 92, 74, 0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = theme.moonFill;
      ctx.beginPath();
      ctx.arc(mx, my, 18, 0, Math.PI * 2);
      ctx.fill();
      // Inner molten crimson diamond flare on eclipse rim
      ctx.fillStyle = '#FFE0CC';
      ctx.beginPath();
      ctx.arc(mx + 14, my - 13, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Distant layered mountain ridges & tiny pagoda silhouette
    ctx.fillStyle = theme.ridgeColor;
    ctx.beginPath();
    ctx.moveTo(0, 140);
    for (let x = 0; x <= WORLD_W; x += 36) {
      const h = 42 + Math.sin(x * 0.007 + 0.8) * 24 + Math.cos(x * 0.019) * 14;
      ctx.lineTo(x, h);
    }
    ctx.lineTo(WORLD_W, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Delicate distant temple pagoda silhouette on upper-right crest
    this.drawDistantPagoda(ctx, WORLD_W - 220, 56);

    // Subtle twinkling stars tinted to match the atmosphere
    for (let i = 0; i < (theme.moonKind === 'eclipse' ? 54 : 42); i++) {
      const sx = rng() * WORLD_W;
      const sy = rng() * 68;
      ctx.fillStyle = `${theme.starColor}${(0.22 + rng() * 0.48).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.8 + rng() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Elevated mountain terrace drop-shadow beneath courtyard walls
    ctx.fillStyle = 'rgba(8, 10, 16, 0.65)';
    this.roundRect(
      ctx,
      ARENA_LEFT - 26,
      ARENA_TOP - 14,
      ARENA_RIGHT - ARENA_LEFT + 52,
      ARENA_BOTTOM - ARENA_TOP + 54,
      16
    );
    ctx.fill();

    // 3. Outer parapet stone wall rim with stepped stone foundation
    const wallPad = 24;
    ctx.fillStyle = '#1E2434';
    this.roundRect(
      ctx,
      ARENA_LEFT - wallPad,
      ARENA_TOP - wallPad,
      ARENA_RIGHT - ARENA_LEFT + wallPad * 2,
      ARENA_BOTTOM - ARENA_TOP + wallPad * 2 + 16,
      13
    );
    ctx.fill();

    ctx.fillStyle = '#363E52';
    this.roundRect(
      ctx,
      ARENA_LEFT - wallPad,
      ARENA_TOP - wallPad,
      ARENA_RIGHT - ARENA_LEFT + wallPad * 2,
      ARENA_BOTTOM - ARENA_TOP + wallPad * 2,
      12
    );
    ctx.fill();

    // Subtle stone texture over the outer parapet rim matching the painted flagstones
    if (this.mapFloorTileCanvas) {
      ctx.save();
      this.roundRect(
        ctx,
        ARENA_LEFT - wallPad,
        ARENA_TOP - wallPad,
        ARENA_RIGHT - ARENA_LEFT + wallPad * 2,
        ARENA_BOTTOM - ARENA_TOP + wallPad * 2,
        12
      );
      ctx.clip();
      const rimPat = ctx.createPattern(this.mapFloorTileCanvas, 'repeat');
      if (rimPat) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = rimPat;
        ctx.fillRect(
          ARENA_LEFT - wallPad,
          ARENA_TOP - wallPad,
          ARENA_RIGHT - ARENA_LEFT + wallPad * 2,
          ARENA_BOTTOM - ARENA_TOP + wallPad * 2
        );
      }
      ctx.restore();
    }

    // Warm rim highlight along upper parapet edge
    ctx.strokeStyle = 'rgba(248, 212, 122, 0.28)';
    ctx.lineWidth = 2;
    this.roundRect(
      ctx,
      ARENA_LEFT - wallPad + 2,
      ARENA_TOP - wallPad + 2,
      ARENA_RIGHT - ARENA_LEFT + wallPad * 2 - 4,
      ARENA_BOTTOM - ARENA_TOP + wallPad * 2 - 4,
      10
    );
    ctx.stroke();

    // Inner parapet beveled stone lip framing the playable courtyard
    ctx.strokeStyle = 'rgba(12, 16, 26, 0.85)';
    ctx.lineWidth = 3;
    this.roundRect(
      ctx,
      ARENA_LEFT - 1,
      ARENA_TOP - 1,
      ARENA_RIGHT - ARENA_LEFT + 2,
      ARENA_BOTTOM - ARENA_TOP + 2,
      7
    );
    ctx.stroke();

    // Parapet masonry coping joints + subtle sunlit top bevels & moss tufts
    for (let x = ARENA_LEFT - 12; x < ARENA_RIGHT + 12; x += 64) {
      ctx.strokeStyle = 'rgba(14, 17, 25, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, ARENA_TOP - wallPad);
      ctx.lineTo(x, ARENA_TOP);
      ctx.moveTo(x, ARENA_BOTTOM);
      ctx.lineTo(x, ARENA_BOTTOM + wallPad);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 232, 180, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 2, ARENA_TOP - wallPad);
      ctx.lineTo(x + 2, ARENA_TOP);
      ctx.moveTo(x + 2, ARENA_BOTTOM);
      ctx.lineTo(x + 2, ARENA_BOTTOM + wallPad);
      ctx.stroke();

      if (rng() < 0.34) {
        ctx.fillStyle = 'rgba(72, 114, 80, 0.5)';
        ctx.beginPath();
        ctx.ellipse(x + 4, ARENA_TOP - wallPad + 5, 8 + rng() * 6, 3.2, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let y = ARENA_TOP - 12; y < ARENA_BOTTOM + 12; y += 60) {
      ctx.strokeStyle = 'rgba(14, 17, 25, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT - wallPad, y);
      ctx.lineTo(ARENA_LEFT, y);
      ctx.moveTo(ARENA_RIGHT, y);
      ctx.lineTo(ARENA_RIGHT + wallPad, y);
      ctx.stroke();

      if (rng() < 0.28) {
        ctx.fillStyle = 'rgba(68, 108, 76, 0.45)';
        ctx.beginPath();
        ctx.ellipse(ARENA_LEFT - wallPad + 6, y + 3, 3.5, 7 + rng() * 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Small antique-brass parapet studs along cardinal edges
    ctx.fillStyle = 'rgba(229, 169, 60, 0.42)';
    for (let x = ARENA_LEFT + 60; x < ARENA_RIGHT - 40; x += 128) {
      if (Math.abs(x - ARENA_CX) < 105) continue;
      ctx.beginPath();
      ctx.arc(x, ARENA_TOP - wallPad / 2, 2.2, 0, Math.PI * 2);
      ctx.arc(x, ARENA_BOTTOM + wallPad / 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Courtyard interior flagstone floor
    ctx.save();
    this.roundRect(
      ctx,
      ARENA_LEFT,
      ARENA_TOP,
      ARENA_RIGHT - ARENA_LEFT,
      ARENA_BOTTOM - ARENA_TOP,
      6
    );
    ctx.clip();

    const floorGrad = ctx.createRadialGradient(
      ARENA_CX + 120,
      ARENA_CY - 80,
      80,
      ARENA_CX,
      ARENA_CY,
      660
    );
    floorGrad.addColorStop(0, '#45485A');
    floorGrad.addColorStop(0.5, '#313749');
    floorGrad.addColorStop(1, '#222837');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

    if (this.mapFloorTileCanvas) {
      // Hand-painted seamless slate flagstone tile with subtle room-keyed warm/cool atmosphere lighting
      const pat = ctx.createPattern(this.mapFloorTileCanvas, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);
      }

      // Layer warm keylight and twilight edge falloff gently so stone detail stays crisp
      ctx.save();
      const lightWash = ctx.createRadialGradient(
        ARENA_CX + 40,
        ARENA_CY - 12,
        90,
        ARENA_CX,
        ARENA_CY,
        690
      );
      lightWash.addColorStop(0, 'rgba(255, 224, 178, 0.11)');
      lightWash.addColorStop(0.55, 'rgba(34, 42, 62, 0.14)');
      lightWash.addColorStop(1, 'rgba(14, 18, 28, 0.50)');
      ctx.fillStyle = lightWash;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

      // Subtle stone shade variations across macro patches to eliminate tile repetition
      for (let i = 0; i < 18; i++) {
        const px = ARENA_LEFT + rng() * (ARENA_RIGHT - ARENA_LEFT);
        const py = ARENA_TOP + rng() * (ARENA_BOTTOM - ARENA_TOP);
        const rad = 60 + rng() * 110;
        const patch = ctx.createRadialGradient(px, py, 8, px, py, rad);
        const pick = rng();
        if (pick < 0.35) {
          patch.addColorStop(0, 'rgba(68, 98, 72, 0.14)');
        } else if (pick < 0.7) {
          patch.addColorStop(0, 'rgba(18, 22, 34, 0.18)');
        } else {
          patch.addColorStop(0, 'rgba(220, 172, 118, 0.08)');
        }
        patch.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = patch;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Fallback vector flagstone mosaic before image decode finishes
      const tileW = 72;
      const tileH = 56;
      for (let row = 0; row < 12; row++) {
        const y = ARENA_TOP + row * tileH;
        const offset = row % 2 === 0 ? 0 : -tileW / 2;
        for (let col = -1; col < 17; col++) {
          const x = ARENA_LEFT + col * tileW + offset;
          const shade = (rng() - 0.5) * 20;
          const warm = rng() < 0.28 ? 8 : 0;
          const r = Math.round(52 + shade + warm);
          const g = Math.round(56 + shade + warm * 0.55);
          const b = Math.round(72 + shade - warm * 0.35);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          this.roundRect(ctx, x + 2, y + 2, tileW - 4, tileH - 4, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 240, 212, 0.08)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 3.5);
          ctx.lineTo(x + tileW - 8, y + 3.5);
          ctx.stroke();
        }
      }
    }

    // Incised terracotta & antique-brass walkway carpet border
    ctx.fillStyle = 'rgba(176, 86, 62, 0.085)';
    ctx.fillRect(ARENA_CX - 48, ARENA_TOP, 96, ARENA_BOTTOM - ARENA_TOP);
    ctx.fillRect(ARENA_LEFT, ARENA_CY - 44, ARENA_RIGHT - ARENA_LEFT, 88);

    ctx.strokeStyle = 'rgba(229, 169, 60, 0.20)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(ARENA_CX - 48, ARENA_TOP + 2, 96, ARENA_BOTTOM - ARENA_TOP - 4);
    ctx.strokeRect(ARENA_LEFT + 2, ARENA_CY - 44, ARENA_RIGHT - ARENA_LEFT - 4, 88);

    // Subtle brass fretwork stepping marks along the cardinal walkways
    ctx.strokeStyle = 'rgba(248, 212, 122, 0.16)';
    ctx.lineWidth = 1.2;
    for (let y = ARENA_TOP + 36; y < ARENA_BOTTOM - 32; y += 52) {
      if (Math.abs(y - ARENA_CY) < 168) continue;
      ctx.beginPath();
      ctx.moveTo(ARENA_CX - 40, y);
      ctx.lineTo(ARENA_CX + 40, y);
      ctx.stroke();
    }
    for (let x = ARENA_LEFT + 44; x < ARENA_RIGHT - 40; x += 64) {
      if (Math.abs(x - ARENA_CX) < 168) continue;
      ctx.beginPath();
      ctx.moveTo(x, ARENA_CY - 36);
      ctx.lineTo(x, ARENA_CY + 36);
      ctx.stroke();
    }

    // Ornate carved corner border frame inside courtyard
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ARENA_LEFT + 14, ARENA_TOP + 14, ARENA_RIGHT - ARENA_LEFT - 28, ARENA_BOTTOM - ARENA_TOP - 28);

    // 5. Grand Central Engraved Brass Sundial & Lotus Medallion (skipped under Cloister pool & Sanctum dais)
    if (this.roomId !== 'cloister' && this.roomId !== 'sanctum') {
      ctx.save();
      ctx.translate(ARENA_CX, ARENA_CY);

      // Outer recessed circular slate ring
      ctx.fillStyle = 'rgba(20, 24, 36, 0.52)';
      ctx.beginPath();
      ctx.arc(0, 0, 158, 0, Math.PI * 2);
      ctx.fill();

      // Double brass compass rims
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.36)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 152, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(217, 78, 59, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 134, 0, Math.PI * 2);
      ctx.stroke();

      // 16 subtle lotus petals ringing the sundial
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(229, 169, 60, 0.14)' : 'rgba(217, 78, 59, 0.10)';
        ctx.beginPath();
        ctx.moveTo(0, -134);
        ctx.quadraticCurveTo(14, -108, 0, -86);
        ctx.quadraticCurveTo(-14, -108, 0, -134);
        ctx.fill();
        ctx.restore();
      }

      // 12 compass rays
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const major = i % 3 === 0;
        ctx.strokeStyle = major ? 'rgba(248, 212, 122, 0.45)' : 'rgba(243, 235, 220, 0.15)';
        ctx.lineWidth = major ? 2.6 : 1.3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
        ctx.lineTo(Math.cos(a) * (major ? 148 : 130), Math.sin(a) * (major ? 148 : 130));
        ctx.stroke();
      }

      // Central cinnabar & brass crest seal
      ctx.fillStyle = 'rgba(229, 169, 60, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(248, 212, 122, 0.46)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(217, 78, 59, 0.2)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? 38 : 16;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 5b. Room-specific hand-painted floor architecture matching the twilight temple palette
    this.bakeRoomFloorFeatures(ctx);

    // Soft slanted amber twilight sun shafts across the flagstones
    ctx.save();
    ctx.translate(ARENA_CX + 180, ARENA_TOP - 40);
    ctx.rotate(0.48);
    const shaftA = ctx.createLinearGradient(0, 0, 0, 620);
    shaftA.addColorStop(0, 'rgba(255, 210, 130, 0.10)');
    shaftA.addColorStop(1, 'rgba(255, 210, 130, 0)');
    ctx.fillStyle = shaftA;
    ctx.fillRect(-70, 0, 120, 620);
    ctx.fillRect(110, 0, 65, 580);
    ctx.restore();

    // Perimeter ambient occlusion shadows
    const edgeShadeTop = ctx.createLinearGradient(0, ARENA_TOP, 0, ARENA_TOP + 38);
    edgeShadeTop.addColorStop(0, 'rgba(10, 12, 18, 0.56)');
    edgeShadeTop.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = edgeShadeTop;
    ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, 38);

    const edgeShadeBot = ctx.createLinearGradient(0, ARENA_BOTTOM - 28, 0, ARENA_BOTTOM);
    edgeShadeBot.addColorStop(0, 'rgba(10, 12, 18, 0)');
    edgeShadeBot.addColorStop(1, 'rgba(10, 12, 18, 0.44)');
    ctx.fillStyle = edgeShadeBot;
    ctx.fillRect(ARENA_LEFT, ARENA_BOTTOM - 28, ARENA_RIGHT - ARENA_LEFT, 28);

    // Grounded autumn fallen petals (mix of golden ginkgo + scarlet maple)
    for (let i = 0; i < 95; i++) {
      const px = ARENA_LEFT + 18 + rng() * (ARENA_RIGHT - ARENA_LEFT - 36);
      const py = ARENA_TOP + 18 + rng() * (ARENA_BOTTOM - ARENA_TOP - 36);
      const edgeDist = Math.min(
        px - ARENA_LEFT,
        ARENA_RIGHT - px,
        py - ARENA_TOP,
        ARENA_BOTTOM - py
      );
      if (edgeDist > 135 && rng() < 0.72) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rng() * Math.PI * 2);
      const palettePick = rng();
      ctx.fillStyle =
        palettePick < 0.52
          ? 'rgba(232, 178, 68, 0.42)'
          : palettePick < 0.8
            ? 'rgba(212, 92, 58, 0.36)'
            : 'rgba(202, 128, 52, 0.34)';
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.quadraticCurveTo(6.5, -1, 4.5, 4.5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4.5, 4.5);
      ctx.quadraticCurveTo(-6.5, -1, 0, -4.5);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    // 6. Ornate Cinnabar Torii Gate Roofs on all 4 cardinal walls
    this.drawGateBeam(ctx, ARENA_CX, ARENA_TOP - 12, 168, 26, true);
    this.drawGateBeam(ctx, ARENA_CX, ARENA_BOTTOM + 12, 168, 26, true);
    this.drawGateBeam(ctx, ARENA_LEFT - 12, ARENA_CY, 26, 152, false);
    this.drawGateBeam(ctx, ARENA_RIGHT + 12, ARENA_CY, 26, 152, false);

    // 7. Hand-painted carved stone corner toro lanterns
    const corners: Array<[number, number]> = [
      [ARENA_LEFT - 12, ARENA_TOP - 12],
      [ARENA_RIGHT + 12, ARENA_TOP - 12],
      [ARENA_LEFT - 12, ARENA_BOTTOM + 12],
      [ARENA_RIGHT + 12, ARENA_BOTTOM + 12],
    ];
    for (const [cx, cy] of corners) {
      // Carved stone plinth base
      ctx.fillStyle = 'rgba(8, 10, 16, 0.58)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 12, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#323A4C';
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 2;
      this.roundRect(ctx, cx - 15, cy - 12, 30, 26, 5);
      ctx.fill();
      ctx.stroke();

      if (this.mapLanternSprite) {
        const lh = 54;
        const lw = lh * (this.mapLanternSprite.width / this.mapLanternSprite.height);
        ctx.drawImage(this.mapLanternSprite, cx - lw / 2, cy + 14 - lh, lw, lh);
      } else {
        ctx.strokeStyle = PALETTE.brassDeep;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 9, cy - 9, 18, 18);
        ctx.fillStyle = 'rgba(255, 224, 138, 0.8)';
        ctx.fillRect(cx - 5.5, cy - 5.5, 11, 11);
      }
    }

    // 8. Decorative autumn maple & pine branch silhouettes peeking over outer right corners
    this.drawOverhangingBough(ctx, ARENA_RIGHT + 36, ARENA_TOP - 28, -1, 1);
    this.drawOverhangingBough(ctx, ARENA_RIGHT + 32, ARENA_BOTTOM + 24, -1, -1);

    // 9. Fine hand-pressed paper/woodblock grain
    if (this.grainPattern) {
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 10. Soft outer edge feather so the 16:9 courtyard melts seamlessly into the full-bleed dusk sky
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    const edgeH = ctx.createLinearGradient(0, 0, WORLD_W, 0);
    edgeH.addColorStop(0, 'rgba(0,0,0,0)');
    edgeH.addColorStop(0.032, 'rgba(0,0,0,1)');
    edgeH.addColorStop(0.968, 'rgba(0,0,0,1)');
    edgeH.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edgeH;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const edgeV = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    edgeV.addColorStop(0, 'rgba(0,0,0,0)');
    edgeV.addColorStop(0.035, 'rgba(0,0,0,1)');
    edgeV.addColorStop(0.965, 'rgba(0,0,0,1)');
    edgeV.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edgeV;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();
  }

  /** Continuous autumn-dusk vista drawn across the full viewport (cached on resize) so there are never dead letterbox bars */
  renderFullBleedBackdrop(
    ctx: CanvasRenderingContext2D,
    viewportW: number,
    viewportH: number
  ): void {
    if (
      !this.backdropCanvas ||
      this.backdropW !== viewportW ||
      this.backdropH !== viewportH
    ) {
      const off = document.createElement('canvas');
      off.width = Math.max(1, viewportW);
      off.height = Math.max(1, viewportH);
      const bctx = off.getContext('2d');
      if (bctx) {
        const theme = ATMOSPHERES[this.difficulty];
        const skyGrad = bctx.createLinearGradient(0, 0, 0, viewportH);
        skyGrad.addColorStop(0, theme.skyStops[0]);
        skyGrad.addColorStop(0.32, theme.skyStops[1]);
        skyGrad.addColorStop(0.58, theme.skyStops[2]);
        skyGrad.addColorStop(0.84, theme.skyStops[3]);
        skyGrad.addColorStop(1, theme.skyStops[4]);
        bctx.fillStyle = skyGrad;
        bctx.fillRect(0, 0, viewportW, viewportH);

        // Distant twilight mountain silhouette band spanning full viewport width
        bctx.fillStyle = theme.ridgeColor;
        bctx.beginPath();
        bctx.moveTo(0, viewportH * 0.24);
        const step = Math.max(40, Math.round(viewportW / 24));
        for (let x = 0; x <= viewportW + step; x += step) {
          const h =
            viewportH * 0.14 +
            Math.sin(x * 0.0042 + 0.6) * (viewportH * 0.04) +
            Math.cos(x * 0.011) * (viewportH * 0.02);
          bctx.lineTo(x, h);
        }
        bctx.lineTo(viewportW, viewportH);
        bctx.lineTo(0, viewportH);
        bctx.closePath();
        bctx.fill();

        // Subtle lower horizon cliff grounding beneath the courtyard
        const lowRidge = bctx.createLinearGradient(0, viewportH * 0.65, 0, viewportH);
        lowRidge.addColorStop(0, 'rgba(18, 20, 30, 0)');
        lowRidge.addColorStop(1, theme.vignetteTint);
        bctx.fillStyle = lowRidge;
        bctx.fillRect(0, viewportH * 0.65, viewportW, viewportH * 0.35);

        // Soft eastern bloom bridging seamlessly behind wide screens
        const glow = bctx.createRadialGradient(
          viewportW * 0.88,
          viewportH * 0.14,
          10,
          viewportW * 0.88,
          viewportH * 0.14,
          Math.max(viewportW, viewportH) * 0.36
        );
        glow.addColorStop(0, theme.horizonGlow[0]);
        glow.addColorStop(0.45, theme.horizonGlow[1]);
        glow.addColorStop(1, theme.horizonGlow[2]);
        bctx.fillStyle = glow;
        bctx.fillRect(0, 0, viewportW, viewportH);
      }
      this.backdropCanvas = off;
      this.backdropW = viewportW;
      this.backdropH = viewportH;
    }

    ctx.drawImage(this.backdropCanvas, 0, 0);
  }

  private drawDistantPagoda(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(18, 18, 30, 0.75)';
    for (let i = 0; i < 3; i++) {
      const w = 34 - i * 8;
      const ty = -i * 12;
      ctx.fillRect(-w * 0.36, ty - 8, w * 0.72, 10);
      ctx.beginPath();
      ctx.moveTo(-w * 0.75, ty);
      ctx.lineTo(w * 0.75, ty);
      ctx.lineTo(w * 0.48, ty - 5);
      ctx.lineTo(-w * 0.48, ty - 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(-1.5, -42, 3, 14);
    ctx.restore();
  }

  private drawOverhangingBough(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    sx: number,
    sy: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.strokeStyle = 'rgba(20, 16, 22, 0.72)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(42, 24, 96, 36);
    ctx.stroke();

    const clusters: Array<[number, number, number, string]> = [
      [28, 14, 15, 'rgba(188, 62, 46, 0.65)'],
      [54, 24, 18, 'rgba(218, 102, 48, 0.58)'],
      [78, 32, 14, 'rgba(232, 156, 56, 0.6)'],
      [42, 36, 12, 'rgba(164, 48, 42, 0.55)'],
    ];
    for (const [cx, cy, r, col] of clusters) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawGateBeam(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    horiz: boolean
  ): void {
    ctx.save();
    // Deep roof overhang shadow
    ctx.fillStyle = 'rgba(8, 10, 16, 0.58)';
    this.roundRect(ctx, cx - w / 2 - 6, cy - h / 2 + 7, w + 12, h, 5);
    ctx.fill();

    // Lacquered dark base eave with ink outline
    ctx.fillStyle = PALETTE.cinnabarDeep;
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 2.2;
    this.roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Highlighted cinnabar roof crest
    ctx.fillStyle = PALETTE.cinnabar;
    this.roundRect(
      ctx,
      cx - w / 2 + 3,
      cy - h / 2 + 2,
      w - 6,
      horiz ? h - 8 : h - 4,
      3
    );
    ctx.fill();

    // Subtle carved roof tile ribs along length
    ctx.strokeStyle = 'rgba(42, 12, 12, 0.42)';
    ctx.lineWidth = 1.4;
    if (horiz) {
      for (let x = cx - w / 2 + 26; x < cx + w / 2 - 22; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, cy - h / 2 + 2);
        ctx.lineTo(x, cy + h / 2 - 4);
        ctx.stroke();
      }
    } else {
      for (let y = cy - h / 2 + 26; y < cy + h / 2 - 22; y += 14) {
        ctx.beginPath();
        ctx.moveTo(cx - w / 2 + 2, y);
        ctx.lineTo(cx + w / 2 - 2, y);
        ctx.stroke();
      }
    }

    // Upturned end-cap brackets & central brass ridge crest
    ctx.fillStyle = PALETTE.brassBright;
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 1.4;
    if (horiz) {
      // Brass end collars
      ctx.fillRect(cx - w / 2 - 4, cy - h / 2 - 1, 14, h + 2);
      ctx.strokeRect(cx - w / 2 - 4, cy - h / 2 - 1, 14, h + 2);
      ctx.fillRect(cx + w / 2 - 10, cy - h / 2 - 1, 14, h + 2);
      ctx.strokeRect(cx + w / 2 - 10, cy - h / 2 - 1, 14, h + 2);
      // Inner band & center plaque
      ctx.fillRect(cx - w / 2 + 20, cy - h / 2, 7, h);
      ctx.fillRect(cx + w / 2 - 27, cy - h / 2, 7, h);
      ctx.fillRect(cx - 26, cy - 3, 52, 6);
      ctx.strokeRect(cx - 26, cy - 3, 52, 6);
      // Brass rivets
      ctx.fillStyle = '#FFE8B0';
      ctx.beginPath();
      ctx.arc(cx - 18, cy, 2, 0, Math.PI * 2);
      ctx.arc(cx + 18, cy, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(cx - w / 2 - 1, cy - h / 2 - 4, w + 2, 14);
      ctx.strokeRect(cx - w / 2 - 1, cy - h / 2 - 4, w + 2, 14);
      ctx.fillRect(cx - w / 2 - 1, cy + h / 2 - 10, w + 2, 14);
      ctx.strokeRect(cx - w / 2 - 1, cy + h / 2 - 10, w + 2, 14);
      ctx.fillRect(cx - w / 2, cy - h / 2 + 20, w, 7);
      ctx.fillRect(cx - w / 2, cy + h / 2 - 27, w, 7);
      ctx.fillRect(cx - 3, cy - 24, 6, 48);
      ctx.strokeRect(cx - 3, cy - 24, 6, 48);
    }
    ctx.restore();
  }

  render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    this.lastRenderTime = state.time;
    const theme = ATMOSPHERES[this.difficulty];
    ctx.save();
    ctx.translate(-state.cameraX + state.shakeX, -state.cameraY + state.shakeY);

    // 1. Pre-baked dusk mountain & temple courtyard with smooth atmosphere crossfade
    const fadeElapsed = state.time - this.themeFadeStart;
    if (fadeElapsed >= 0 && fadeElapsed < 0.45) {
      const t = Math.min(1, fadeElapsed / 0.45);
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(this.prevBgCanvas, 0, 0);
      ctx.globalAlpha = t;
      ctx.drawImage(this.bgCanvas, 0, 0);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(this.bgCanvas, 0, 0);
    }

    // 1b. Subtle dynamic floor atmosphere wash (warm hearth glow on Kindled, brooding crimson on Eclipse)
    if (theme.floorTint !== 'rgba(0, 0, 0, 0)') {
      ctx.fillStyle = theme.floorTint;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);
    }

    const tension = state.isTitle ? 0 : Math.max(0, Math.min(1, state.bossTension ?? 0));
    const phase2 = Boolean(state.bossPhase2);

    // 1c. Live sky Blood-Eclipse corona flare over the temple moon when boss tension rises
    if (tension > 0.02) {
      const mx = WORLD_W - 122;
      const my = 42;
      const flare = 0.5 + 0.5 * Math.sin(state.time * (phase2 ? 4.2 : 2.2));
      ctx.save();
      const eg = ctx.createRadialGradient(mx, my, 10, mx, my, 92 + flare * 20);
      eg.addColorStop(0, `rgba(255, 92, 68, ${(tension * (phase2 ? 0.55 : 0.36)).toFixed(3)})`);
      eg.addColorStop(0.45, `rgba(148, 28, 34, ${(tension * 0.24).toFixed(3)})`);
      eg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(mx, my, 92 + flare * 20, 0, Math.PI * 2);
      ctx.fill();

      // Eclipse totality rim darkening moon face
      ctx.fillStyle = `rgba(12, 8, 18, ${(tension * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 112, 78, ${(tension * (0.7 + flare * 0.3)).toFixed(3)})`;
      ctx.lineWidth = phase2 ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.arc(mx, my, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const activeRoom = state.roomId ?? this.roomId;
    const fogProfile = computeVolumetricFogProfile({
      difficulty: this.difficulty,
      roomId: activeRoom,
      litCount: state.litCount,
      braziersTotal: Math.max(1, state.braziers.length),
      bossTension: tension,
      bossPhase2: phase2,
      isTitle: state.isTitle,
    });
    this.ensureFogTints(fogProfile);

    // 3. Dynamic dusk darkness tint (shifts radiant amber as more braziers ignite, deepens with boss tension!)
    const darkness = state.isTitle ? 0.10 : Math.max(0.0, 0.25 - state.litCount * 0.068);
    if (darkness > 0.01) {
      ctx.fillStyle = `rgba(14, 16, 28, ${darkness.toFixed(3)})`;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);
    } else if (state.litCount === 4 && tension < 0.2) {
      // Radiant golden aura when all 4 braziers burn together!
      ctx.fillStyle = 'rgba(255, 198, 92, 0.045)';
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);
    }

    // 3b. Subtle tense storm-indigo & crimson-dusk courtyard grade when the Eclipse Warden appears
    if (tension > 0.01) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * (phase2 ? 4.4 : 2.1));
      const washAlpha = tension * (phase2 ? 0.21 + pulse * 0.04 : 0.16);
      ctx.fillStyle = phase2
        ? `rgba(48, 12, 22, ${washAlpha.toFixed(3)})`
        : `rgba(22, 12, 28, ${washAlpha.toFixed(3)})`;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

      // Subtle atmospheric ember horizon glow along northern parapet behind the Warden
      const ng = ctx.createLinearGradient(0, ARENA_TOP - 16, 0, ARENA_TOP + 185);
      ng.addColorStop(0, `rgba(195, 42, 34, ${(tension * (phase2 ? 0.22 : 0.14)).toFixed(3)})`);
      ng.addColorStop(1, 'rgba(195, 42, 34, 0)');
      ctx.fillStyle = ng;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, 190);
    }

    // 4. Cached warm light pools from lit braziers, player lantern, and gate lanterns
    for (const b of state.braziers) {
      if (!b.lit) continue;
      const flicker = 1 + Math.sin(state.time * 7.5 + b.id * 2.3) * 0.06;
      const fuelRatio = Math.max(0.3, b.fuel / 100);
      const rad = (195 + 70 * fuelRatio) * flicker + b.pulse * 85;
      ctx.globalAlpha = Math.min(1, 0.92 + b.pulse * 0.18);
      ctx.drawImage(this.glowSprite, b.x - rad, b.y - rad, rad * 2, rad * 2);
    }

    // Player lantern halo
    ctx.globalAlpha = 0.72;
    ctx.drawImage(this.glowSprite, state.player.x - 156, state.player.y - 156, 312, 312);

    // Live flickering warm amber glows & animated miniature flame cores inside stone toro lantern windows
    const lanternFlicker = 0.46 + 0.1 * Math.sin(state.time * 4.4);
    const lanternSpots: Array<[number, number, number]> = [
      [ARENA_LEFT - 12, ARENA_TOP - 27, 0.3],
      [ARENA_RIGHT + 12, ARENA_TOP - 27, 1.7],
      [ARENA_LEFT - 12, ARENA_BOTTOM - 3, 2.9],
      [ARENA_RIGHT + 12, ARENA_BOTTOM - 3, 4.1],
    ];
    for (let i = 0; i < lanternSpots.length; i++) {
      const [lx, ly, phase] = lanternSpots[i];
      ctx.globalAlpha = lanternFlicker + 0.06 * Math.sin(state.time * 6.8 + phase);
      ctx.drawImage(this.glowSprite, lx - 72, ly - 72, 144, 144);
      if (this.lampFlameFrames.length > 0) {
        ctx.save();
        ctx.translate(lx, ly + 8);
        this.drawAnimatedStrip(
          ctx,
          this.lampFlameFrames,
          15,
          20,
          state.time,
          9.0,
          phase,
          0.62,
          i % 2 === 1,
          true
        );
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    // 4b. Persistent combat scorch / crack decals (lived-in battle history)
    for (const d of state.decals) {
      const a = Math.max(0, (d.life / d.maxLife) * d.alpha);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = a;
      if (d.kind === 'scorch') {
        ctx.fillStyle = '#0D1018';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius, d.radius * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(229, 169, 60, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(12, 15, 22, 0.85)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + 0.3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * d.radius, Math.sin(ang) * d.radius * 0.75);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 4c. Subtle diegetic shimmer around unlit braziers when Keeper steps near
    if (!state.isTitle) {
      for (const b of state.braziers) {
        if (b.lit) continue;
        const dPlayer = Math.hypot(state.player.x - b.x, state.player.y - b.y);
        if (dPlayer < 175) {
          const prox = 1 - dPlayer / 175;
          const pulse = 0.5 + 0.5 * Math.sin(state.time * 6.5 + b.id);
          ctx.save();
          ctx.strokeStyle = `rgba(255, 214, 128, ${(0.28 + pulse * 0.38) * prox})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(b.x, b.y + 4, b.radius + 18 + pulse * 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4d. Dynamic room floors (water ripples, kiln pit/telegraph, shrine altar glow, open torii gates)
    if (activeRoom === 'cloister') {
      this.renderCloisterRipples(ctx, state.time);
    } else if (activeRoom === 'kiln') {
      this.renderKilnDynamic(ctx, state.time, state.kilnTelegraph ?? 0, Boolean(state.kilnAuraActive));
    } else if (activeRoom === 'shrine') {
      this.renderShrineAltar(ctx, state.time, Boolean(state.shrineUsed));
    }

    if (state.openGates && state.openGates.length > 0) {
      this.renderOpenGates(ctx, state.openGates, state.time);
    }

    // 4e. Pass 1 Volumetric Ground Fog (multi-layer drifting mist + pillar occlusion shadows + light carving)
    this.renderVolumetricGroundFog(ctx, state, fogProfile, activeRoom);

    // 5. Floor-level windup telegraphs
    this.renderTelegraphs(ctx, state);

    // 6. Shockwaves
    for (const s of state.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth;
      if (s.dashed) ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Crisp diegetic brass directional aim arc & foot gauges
    if (!state.isTitle) {
      this.renderPlayerFootGauge(
        ctx,
        state.player,
        state.time,
        state.dashCooldownMax,
        state.parryCooldownMax,
        Boolean(state.kilnAuraActive)
      );
    }

    // 8. Y-sorted actors & props
    const drawList: Array<{ y: number; draw: () => void }> = [];

    for (const p of state.pillars) {
      drawList.push({ y: p.y + 8, draw: () => this.drawPillar(ctx, p) });
    }
    for (const b of state.braziers) {
      drawList.push({ y: b.y + 6, draw: () => this.drawBrazier(ctx, b, state.time) });
    }
    if (state.cinderDrops && state.cinderDrops.length > 0) {
      for (const drop of state.cinderDrops) {
        drawList.push({ y: drop.y + 4, draw: () => this.drawCinderDrop(ctx, drop, state.time) });
      }
    }
    for (const e of state.enemies) {
      drawList.push({ y: e.y + 4, draw: () => this.drawEnemy(ctx, e, state.time) });
    }
    drawList.push({ y: state.player.y + 4, draw: () => this.drawPlayer(ctx, state.player, state.time) });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 9. Swaying hanging red paper chochin lanterns framing top gate
    this.drawHangingLantern(ctx, ARENA_CX - 62, ARENA_TOP - 2, state.time, 0);
    this.drawHangingLantern(ctx, ARENA_CX + 62, ARENA_TOP - 2, state.time, 1.4);

    // 10. Active player katana anticipation glint & full-blade slash arc
    if (state.player.swing.active) {
      this.drawSwingArc(ctx, state.player, state.time, state.censerId ?? 'pilgrim');
    }

    // 11. Projectiles
    for (const proj of state.projectiles) {
      this.drawProjectile(ctx, proj);
    }

    // 12. Pooled particle ring buffer
    state.particles.render(ctx);

    // 12b. Razor-sharp directional katana slice cut-flash lines across struck enemies
    if (state.slashCuts && state.slashCuts.length > 0) {
      this.renderSlashCuts(ctx, state.slashCuts);
    }

    // 13. Drifting autumn ginkgo & scarlet maple foliage + warm/tense ambient motes
    this.renderLeaves(ctx, state.leaves);
    this.renderAmbientMotes(ctx, state.time, tension, phase2);

    // 13b. Pass 2 Volumetric Canopy Wisps & Diagonal Twilight Light Shafts
    this.renderVolumetricAtmospherePass(ctx, state, fogProfile, activeRoom);

    // 14. Floating damage / parry / ignite callouts
    this.renderCallouts(ctx, state.callouts);

    // 15. Eclipse Sanctum creeping perimeter shadow when fewer than 3 braziers burn
    const sShadow = state.sanctumShadow ?? 0;
    if (sShadow > 0.02) {
      ctx.save();
      const sg = ctx.createRadialGradient(
        ARENA_CX,
        ARENA_CY,
        175 - sShadow * 55,
        ARENA_CX,
        ARENA_CY,
        580
      );
      sg.addColorStop(0, 'rgba(10, 6, 16, 0)');
      sg.addColorStop(0.6, `rgba(18, 8, 22, ${(sShadow * 0.42).toFixed(3)})`);
      sg.addColorStop(1, `rgba(8, 4, 14, ${(sShadow * 0.72).toFixed(3)})`);
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    // 16. Smooth twilight doorway transition fade between rooms
    const transA = state.roomTransitionAlpha ?? 0;
    if (transA > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(10, 13, 22, ${transA.toFixed(3)})`;
      ctx.fillRect(-100, -100, WORLD_W + 200, WORLD_H + 200);
      ctx.restore();
    }

    // 14b. Bespoke antique-brass diamond aim reticle during active mouse play
    if (!state.isTitle && state.mouseAimActive) {
      this.drawAimReticle(ctx, state.mouseWorldX, state.mouseWorldY, state.time);
    }

    ctx.restore();

    // 15a. Crisp tense peripheral eclipse vignette during boss encounters
    if (!state.isTitle && tension > 0.02) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * (phase2 ? 4.8 : 2.2));
      const vg = ctx.createRadialGradient(
        WORLD_W / 2,
        WORLD_H / 2,
        WORLD_H * (state.bossIntroActive ? 0.34 : 0.38),
        WORLD_W / 2,
        WORLD_H / 2,
        WORLD_W * 0.65
      );
      const edgeAlpha = tension * (phase2 ? 0.42 + pulse * 0.09 : state.bossIntroActive ? 0.44 : 0.32 + pulse * 0.04);
      vg.addColorStop(0, 'rgba(12, 8, 18, 0)');
      vg.addColorStop(0.7, phase2 ? `rgba(38, 10, 18, ${(edgeAlpha * 0.4).toFixed(3)})` : `rgba(18, 10, 24, ${(edgeAlpha * 0.35).toFixed(3)})`);
      vg.addColorStop(1, phase2 ? `rgba(74, 14, 20, ${edgeAlpha.toFixed(3)})` : `rgba(14, 8, 22, ${edgeAlpha.toFixed(3)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 15b. Subtle peripheral low-HP vignette
    if (!state.isTitle && state.lowHpPulse > 0.01) {
      const vg = ctx.createRadialGradient(
        WORLD_W / 2,
        WORLD_H / 2,
        WORLD_H * 0.28,
        WORLD_W / 2,
        WORLD_H / 2,
        WORLD_W * 0.62
      );
      vg.addColorStop(0, 'rgba(180, 42, 32, 0)');
      vg.addColorStop(1, `rgba(180, 42, 32, ${(state.lowHpPulse * 0.36).toFixed(3)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  }

  private renderAmbientMotes(
    ctx: CanvasRenderingContext2D,
    time: number,
    bossTension = 0,
    bossPhase2 = false
  ): void {
    const theme = ATMOSPHERES[this.difficulty];
    ctx.save();
    const count = theme.moonKind === 'eclipse' || bossTension > 0.3 ? 28 : 18;
    const speedMul = 1 + bossTension * (bossPhase2 ? 1.35 : 0.75);
    for (let i = 0; i < count; i++) {
      const baseX = ARENA_LEFT + ((i * 197) % (ARENA_RIGHT - ARENA_LEFT));
      const baseY = ARENA_TOP + ((i * 131) % (ARENA_BOTTOM - ARENA_TOP));
      const driftY =
        (time * (theme.moteSpeedY === 0 ? -16 : theme.moteSpeedY) * speedMul * (0.7 + (i % 3) * 0.25)) %
        (ARENA_BOTTOM - ARENA_TOP);
      let y = baseY + driftY + Math.cos(time * 0.45 + i * 2.1) * 14;
      if (y < ARENA_TOP) y += ARENA_BOTTOM - ARENA_TOP;
      if (y > ARENA_BOTTOM) y -= ARENA_BOTTOM - ARENA_TOP;
      const x = baseX + Math.sin(time * (bossTension > 0.3 || theme.moonKind === 'eclipse' ? 1.3 : 0.6) + i * 1.7) * 26;
      const a = 0.2 + 0.34 * (0.5 + 0.5 * Math.sin(time * (bossTension > 0.3 ? 3.5 : 1.9) + i * 1.3));
      ctx.globalAlpha = a;
      ctx.fillStyle =
        bossTension > 0.35 && i % 2 === 0
          ? bossPhase2
            ? '#FF6C50'
            : '#F28A62'
          : bossTension > 0.35 && i % 3 === 0
            ? '#C8BEB8'
            : theme.moteColor;
      ctx.beginPath();
      ctx.arc(x, y, theme.moonKind === 'lantern' ? 1.8 + (i % 2) * 1.1 : 1.4 + (i % 2) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTiledFogNoise(
    fctx: CanvasRenderingContext2D,
    sheet: HTMLCanvasElement,
    offsetX: number,
    offsetY: number,
    alpha: number
  ): void {
    const w = this.fogW;
    const h = this.fogH;
    const sx = ((offsetX % w) + w) % w;
    const sy = ((offsetY % h) + h) % h;
    fctx.globalAlpha = alpha;
    for (const dx of [sx - w, sx]) {
      for (const dy of [sy - h, sy]) {
        fctx.drawImage(sheet, dx, dy);
      }
    }
  }

  private carveFogPocket(
    fctx: CanvasRenderingContext2D,
    worldX: number,
    worldY: number,
    worldRadius: number,
    alpha: number
  ): void {
    const sx = worldX * (this.fogW / WORLD_W);
    const sy = worldY * (this.fogH / WORLD_H);
    const sr = Math.max(8, worldRadius * (this.fogW / WORLD_W));
    fctx.globalAlpha = alpha;
    fctx.drawImage(this.carveSprite, sx - sr, sy - sr, sr * 2, sr * 2);
  }

  private renderVolumetricGroundFog(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    profile: VolumetricFogProfile,
    activeRoom: RoomId
  ): void {
    const fctx = this.fogCtx;
    if (!fctx) return;

    const scaleX = this.fogW / WORLD_W;
    const scaleY = this.fogH / WORLD_H;

    fctx.save();
    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, this.fogW, this.fogH);

    // Gentle perimeter haze base so flagstones near walls hold heavier mist
    fctx.globalAlpha = activeRoom === 'cloister' ? 0.20 : 0.09;
    fctx.fillStyle = '#FFFFFF';
    fctx.fillRect(0, 0, this.fogW, this.fogH);

    // Two counter-drifting seamless procedural cloud layers
    const driftA_X = state.time * profile.driftSpeedX * scaleX;
    const driftA_Y = state.time * profile.driftSpeedY * scaleY;
    this.drawTiledFogNoise(fctx, this.fogNoiseA, driftA_X, driftA_Y, 0.84);

    const driftB_X = -state.time * profile.driftSpeedX * 0.58 * scaleX + 110;
    const driftB_Y = state.time * (profile.driftSpeedY * 1.35 + 2.2) * scaleY + 40;
    this.drawTiledFogNoise(fctx, this.fogNoiseB, driftB_X, driftB_Y, 0.68);

    // Extra soft feathered low ground vapor gathering over the Sunken Cloister shallow pool
    if (activeRoom === 'cloister') {
      const px = (CLOISTER_POOL.x + CLOISTER_POOL.w * 0.5) * scaleX;
      const py = (CLOISTER_POOL.y + CLOISTER_POOL.h * 0.5) * scaleY;
      const prx = CLOISTER_POOL.w * 0.56 * scaleX;
      const pry = CLOISTER_POOL.h * 0.54 * scaleY;
      fctx.save();
      fctx.translate(px, py);
      fctx.scale(1, pry / prx);
      const mistGrad = fctx.createRadialGradient(0, 0, prx * 0.1, 0, 0, prx);
      mistGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
      mistGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      fctx.globalAlpha = 1;
      fctx.fillStyle = mistGrad;
      fctx.beginPath();
      fctx.arc(0, 0, prx, 0, Math.PI * 2);
      fctx.fill();
      fctx.restore();
    }

    // Soft feathered pillar shadow plumes: mist thickens organically in the lee behind stone pillars
    for (const p of state.pillars) {
      let bestLx = state.player.x;
      let bestLy = state.player.y;
      let bestDist = Math.hypot(p.x - bestLx, p.y - bestLy);
      for (const b of state.braziers) {
        if (!b.lit) continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y) * 0.82;
        if (d < bestDist) {
          bestDist = d;
          bestLx = b.x;
          bestLy = b.y;
        }
      }
      const wedge = computePillarFogShadow(p.x, p.y, p.radius, bestLx, bestLy, 380);
      if (!wedge) continue;
      const px = p.x * scaleX;
      const py = p.y * scaleY;
      const len = wedge.length * scaleX * 1.25;
      const wid = Math.max(16, p.radius * 2.2 * scaleX + Math.sin(wedge.halfSpread) * len * 0.9);
      fctx.save();
      fctx.translate(px, py);
      fctx.rotate(wedge.angle);
      fctx.globalAlpha = wedge.alpha * 0.72;
      fctx.drawImage(this.pillarShadowSprite, -10, -wid * 0.5, len, wid);
      fctx.restore();
    }

    // Tint fog volume uniformly to room/difficulty/boss twilight hue
    fctx.globalCompositeOperation = 'source-in';
    fctx.globalAlpha = 1;
    fctx.fillStyle = `rgb(${profile.fogRgb})`;
    fctx.fillRect(0, 0, this.fogW, this.fogH);

    // Carve clean warm pockets around firelight, Keeper lantern, shockwaves & combat telegraphs
    fctx.globalCompositeOperation = 'destination-out';
    this.carveFogPocket(
      fctx,
      state.player.x,
      state.player.y,
      148 * profile.carveRadiusScale,
      0.86
    );
    for (const b of state.braziers) {
      if (!b.lit) continue;
      const flicker = 1 + Math.sin(state.time * 7.5 + b.id * 2.3) * 0.05;
      const fuelRatio = Math.max(0.35, b.fuel / 100);
      const carveR = ((168 + 68 * fuelRatio) * flicker + b.pulse * 64) * profile.carveRadiusScale;
      this.carveFogPocket(fctx, b.x, b.y, carveR, 0.94);
    }
    for (const s of state.shockwaves) {
      this.carveFogPocket(fctx, s.x, s.y, Math.max(54, s.radius * 1.12), Math.min(0.84, s.alpha * 0.9));
    }
    if (activeRoom === 'kiln') {
      this.carveFogPocket(fctx, KILN_PIT.x, KILN_PIT.y, 128, 0.72);
    } else if (activeRoom === 'shrine') {
      this.carveFogPocket(fctx, SHRINE_ALTAR.x, SHRINE_ALTAR.y, 160, 0.8);
    }
    for (const e of state.enemies) {
      if (e.state === 'windup' || e.state === 'attack' || e.kind === 'warden') {
        this.carveFogPocket(fctx, e.x, e.y, e.radius + 46, 0.56);
      }
    }
    fctx.restore();

    // Composite bilinear-smoothed volumetric ground mist cleanly inside courtyard walls
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      ARENA_LEFT - 8,
      ARENA_TOP - 8,
      ARENA_RIGHT - ARENA_LEFT + 16,
      ARENA_BOTTOM - ARENA_TOP + 16
    );
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = profile.groundDensity;
    ctx.drawImage(this.fogCanvas, 0, 0, WORLD_W, WORLD_H);

    // Forward-scattered warm halos where lantern & brazier light blooms through surrounding mist
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.13 + profile.beamAlpha * 0.35;
    const pRad = 138 * profile.carveRadiusScale;
    ctx.drawImage(this.warmScatterTint, state.player.x - pRad, state.player.y - pRad, pRad * 2, pRad * 2);
    for (const b of state.braziers) {
      if (!b.lit) continue;
      const fuelRatio = Math.max(0.35, b.fuel / 100);
      const bRad = (165 + 58 * fuelRatio + b.pulse * 55) * profile.carveRadiusScale;
      ctx.globalAlpha = 0.16 + b.pulse * 0.12;
      ctx.drawImage(this.warmScatterTint, b.x - bRad, b.y - bRad, bRad * 2, bRad * 2);
    }
    ctx.restore();
  }

  private renderVolumetricAtmospherePass(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    profile: VolumetricFogProfile,
    activeRoom: RoomId
  ): void {
    const fctx = this.fogCtx;
    if (fctx) {
      const scaleX = this.fogW / WORLD_W;
      const scaleY = this.fogH / WORLD_H;

      fctx.save();
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, this.fogW, this.fogH);

      // High-altitude fast-drifting wispy canopy mist
      this.drawTiledFogNoise(
        fctx,
        this.fogNoiseB,
        state.time * profile.driftSpeedX * 1.55 * scaleX + 64,
        state.time * profile.driftSpeedY * 1.45 * scaleY - 22,
        0.78
      );
      this.drawTiledFogNoise(
        fctx,
        this.fogNoiseA,
        -state.time * profile.driftSpeedX * 0.85 * scaleX + 200,
        state.time * 4.5 * scaleY + 90,
        0.44
      );

      fctx.globalCompositeOperation = 'source-in';
      fctx.globalAlpha = 1;
      fctx.fillStyle = `rgb(${profile.fogRgb})`;
      fctx.fillRect(0, 0, this.fogW, this.fogH);

      // Keep active combat space crisp by strongly clearing foreground canopy over actors
      fctx.globalCompositeOperation = 'destination-out';
      this.carveFogPocket(fctx, state.player.x, state.player.y, 215, 0.96);
      for (const b of state.braziers) {
        if (b.lit) {
          this.carveFogPocket(fctx, b.x, b.y, 210, 0.94);
        }
      }
      for (const e of state.enemies) {
        this.carveFogPocket(fctx, e.x, e.y, e.radius + 95, 0.88);
      }
      fctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(
        ARENA_LEFT - 6,
        ARENA_TOP - 6,
        ARENA_RIGHT - ARENA_LEFT + 12,
        ARENA_BOTTOM - ARENA_TOP + 12
      );
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = profile.canopyDensity;
      ctx.drawImage(this.fogCanvas, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    // Diagonal volumetric twilight light shafts slanting cleanly inside misted courtyard
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      ARENA_LEFT - 6,
      ARENA_TOP - 6,
      ARENA_RIGHT - ARENA_LEFT + 12,
      ARENA_BOTTOM - ARENA_TOP + 12
    );
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const shaftCount = activeRoom === 'shrine' ? 6 : 5;
    for (let i = 0; i < shaftCount; i++) {
      const baseX = ARENA_LEFT + 115 + i * 215;
      const sway = Math.sin(state.time * 0.38 + i * 1.9) * 14;
      const pulse = 0.72 + 0.28 * Math.sin(state.time * 0.85 + i * 1.45);
      const width = 104 + (i % 2) * 38;
      const height = 560 + (i % 3) * 45;
      ctx.save();
      ctx.translate(baseX + sway, ARENA_TOP - 110);
      ctx.rotate(-0.36);
      ctx.globalAlpha = profile.beamAlpha * pulse;
      ctx.drawImage(this.beamTintCanvas, -width * 0.5, 0, width, height);
      ctx.restore();
    }

    // Focused upward light shafts blooming off burning braziers into misty air
    for (const b of state.braziers) {
      if (!b.lit) continue;
      const pulse = 0.75 + 0.25 * Math.sin(state.time * 2.4 + b.id * 1.7);
      const fuelRatio = Math.max(0.35, b.fuel / 100);
      ctx.save();
      ctx.translate(b.x, b.y - 245);
      ctx.rotate(-0.22);
      ctx.globalAlpha = profile.beamAlpha * 0.72 * fuelRatio * pulse + b.pulse * 0.08;
      ctx.drawImage(this.beamTintCanvas, -46, 0, 92, 275);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawAimReticle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number
  ): void {
    const theme = ATMOSPHERES[this.difficulty];
    const breathe = 1 + Math.sin(time * 5) * 0.08;
    const r = 10 * breathe;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = 'rgba(18, 22, 32, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-r * 0.5, -r * 0.5, r, r);
    ctx.strokeStyle = theme.reticleStroke;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-r * 0.5, -r * 0.5, r, r);
    ctx.restore();
    ctx.fillStyle = theme.reticleDot;
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawHangingLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    phase: number
  ): void {
    const sway = Math.sin(time * 2.1 + phase) * 0.14;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);

    // Subtle warm paper glow
    ctx.globalAlpha = 0.62;
    ctx.drawImage(this.redGlowSprite, -38, -22, 76, 76);
    ctx.globalAlpha = 1;

    // Lantern cord
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 4);
    ctx.stroke();

    // Paper globe body
    ctx.fillStyle = '#E04D36';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 14, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing warm inner belly with subtle live animated flame shimmer
    ctx.fillStyle = '#FFE09B';
    ctx.beginPath();
    ctx.ellipse(0, 14, 4.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.lampFlameFrames.length > 0) {
      ctx.save();
      ctx.translate(0, 21);
      this.drawAnimatedStrip(ctx, this.lampFlameFrames, 12, 16, time, 8.2, phase * 1.3, 0.44, phase > 1, true);
      ctx.restore();
    }

    // Horizontal lacquer ribs
    ctx.strokeStyle = 'rgba(18, 22, 32, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(8, 10);
    ctx.moveTo(-8.5, 18);
    ctx.lineTo(8.5, 18);
    ctx.stroke();

    // Brass top & bottom caps + tiny gold tassel
    ctx.fillStyle = '#2B2F3D';
    ctx.fillRect(-5, 2, 10, 3.5);
    ctx.fillRect(-4.5, 23, 9, 3);
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(0, 32);
    ctx.stroke();

    ctx.restore();
  }

  private renderTelegraphs(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const t = state.time;
    for (const e of state.enemies) {
      if (e.state === 'ko') continue;

      if (e.kind === 'archer' && e.state === 'windup') {
        const pct = Math.min(1, 1 - e.stateTimer / Math.max(0.01, e.stateDuration));
        const len = 520;
        ctx.save();
        ctx.translate(e.x, e.y - 6);
        ctx.rotate(e.angle);
        ctx.strokeStyle = `rgba(236, 88, 64, ${(0.24 + pct * 0.5).toFixed(2)})`;
        ctx.lineWidth = 4.2 - pct * 2.2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = pct > 0.72 ? '#FFF2D6' : PALETTE.telegraphRed;
        ctx.lineWidth = pct > 0.72 ? 2.4 : 1.2;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(len * (0.4 + 0.6 * pct), 0);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'ram' && e.state === 'windup') {
        const pct = Math.min(1, 1 - e.stateTimer / Math.max(0.01, e.stateDuration));
        const len = 340;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.angle);
        ctx.fillStyle = `rgba(242, 184, 75, ${(0.14 + pct * 0.16).toFixed(2)})`;
        ctx.fillRect(0, -24, len, 48);
        ctx.fillStyle = `rgba(236, 88, 64, ${(0.22 + pct * 0.28).toFixed(2)})`;
        ctx.fillRect(0, -24, len * pct, 48);
        ctx.strokeStyle = PALETTE.telegraphOchre;
        ctx.lineWidth = 2.2;
        ctx.strokeRect(0, -24, len, 48);
        ctx.restore();
      } else if (e.kind === 'snuffer' && e.state === 'attack') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 18);
        ctx.save();
        ctx.strokeStyle = `rgba(124, 208, 186, ${(0.48 + pulse * 0.35).toFixed(2)})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 44 + pulse * 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'warden' && e.state === 'windup') {
        const pct = Math.min(1, 1 - e.stateTimer / Math.max(0.01, e.stateDuration));
        ctx.save();
        if (e.bossPattern === 0) {
          ctx.translate(e.x, e.y);
          ctx.rotate(e.angle);
          ctx.fillStyle = `rgba(236, 88, 64, ${(0.15 + pct * 0.22).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 148, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = PALETTE.telegraphRed;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        } else if (e.bossPattern === 2) {
          ctx.fillStyle = `rgba(236, 88, 64, ${(0.12 + pct * 0.18).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(e.targetX, e.targetY, 108, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = PALETTE.telegraphRed;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.targetX, e.targetY, 108 * (1 - pct * 0.65), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(e.targetX, e.targetY, 108, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(248, 212, 122, ${(0.38 + pct * 0.42).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 76 * (1 - pct * 0.35), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'wisp' && e.state === 'windup') {
        const pct = Math.min(1, 1 - e.stateTimer / Math.max(0.01, e.stateDuration));
        ctx.save();
        ctx.strokeStyle = `rgba(236, 88, 64, ${(0.28 + pct * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 6 + (1 - pct) * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderPlayerFootGauge(
    ctx: CanvasRenderingContext2D,
    player: Player,
    time: number,
    dashCooldownMax?: number,
    parryCooldownMax?: number,
    kilnAuraActive = false
  ): void {
    ctx.save();
    ctx.translate(player.x, player.y + 8);

    // Subtle glowing foot halo when Kiln Ember Aura or Pilgrim Empowered Riposte is active
    if (kilnAuraActive || player.empoweredStrikeTimer > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 8);
      ctx.strokeStyle =
        player.empoweredStrikeTimer > 0
          ? `rgba(255, 224, 142, ${(0.36 + pulse * 0.28).toFixed(2)})`
          : `rgba(245, 158, 45, ${(0.24 + pulse * 0.22).toFixed(2)})`;
      ctx.lineWidth = player.empoweredStrikeTimer > 0 ? 2.6 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 3, 27 + pulse * 2, 13 + pulse * 1, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle directional brass pointer chevron showing exact strike direction
    ctx.save();
    ctx.rotate(player.aimAngle);
    ctx.strokeStyle = 'rgba(248, 212, 122, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 29, -0.34, 0.34);
    ctx.stroke();
    ctx.fillStyle = '#FFE08E';
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(31, -3.5);
    ctx.lineTo(31, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const dashMax = Math.max(0.1, dashCooldownMax ?? 0.72);
    const parryMax = Math.max(0.1, parryCooldownMax ?? 1.05);
    if (player.dashCooldown > 0.02) {
      const pct = Math.max(0, Math.min(1, 1 - player.dashCooldown / dashMax));
      ctx.strokeStyle = 'rgba(243, 235, 220, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 25, Math.PI * 0.62, Math.PI * 0.92);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.ivory;
      ctx.beginPath();
      ctx.arc(0, 0, 25, Math.PI * 0.62, Math.PI * (0.62 + 0.3 * pct));
      ctx.stroke();
    }
    if (player.parryCooldown > 0.02) {
      const pct = Math.max(0, Math.min(1, 1 - player.parryCooldown / parryMax));
      ctx.strokeStyle = 'rgba(229, 169, 60, 0.2)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 25, Math.PI * 0.08, Math.PI * 0.38);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(0, 0, 25, Math.PI * 0.08, Math.PI * (0.08 + 0.3 * pct));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPillar(ctx: CanvasRenderingContext2D, p: Pillar): void {
    if (p.kind === 'bell') {
      this.drawGreatBell(ctx, p, this.lastRenderTime);
      return;
    }
    ctx.save();
    ctx.translate(p.x, p.y);

    // Grounded soft directional shadow tucked cleanly beneath the stepped plinth
    ctx.fillStyle = 'rgba(8, 10, 16, 0.54)';
    ctx.beginPath();
    ctx.ellipse(4, 7, p.radius + 5, p.radius * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.mapPillarSprite) {
      const sprite = p.hitFlash > 0 && this.mapPillarFlashSprite ? this.mapPillarFlashSprite : this.mapPillarSprite;
      const drawH = p.radius * 4.15;
      const drawW = drawH * (sprite.width / sprite.height);
      const drawY = -drawH * 0.85;
      ctx.drawImage(sprite, -drawW / 2, drawY, drawW, drawH);

      // Battle chips / cracks if Soot Ram slammed into the pillar
      if (p.chips > 0) {
        ctx.strokeStyle = 'rgba(12, 16, 24, 0.82)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-10, -drawH * 0.44);
        ctx.lineTo(-2, -drawH * 0.34);
        ctx.lineTo(7, -drawH * 0.39);
        if (p.chips >= 2) {
          ctx.moveTo(8, -drawH * 0.24);
          ctx.lineTo(-1, -drawH * 0.14);
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Fallback vector pillar while sprite decodes
    ctx.fillStyle = p.hitFlash > 0 ? '#E8DEC9' : '#3C4458';
    this.roundRect(ctx, -p.radius - 2, -p.radius + 2, p.radius * 2 + 4, p.radius * 1.95, 7);
    ctx.fill();
    ctx.strokeStyle = '#141824';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = p.hitFlash > 0 ? '#F3EBDC' : '#4E5972';
    this.roundRect(ctx, -p.radius + 5, -p.radius - 28, (p.radius - 5) * 2, 48, 5);
    ctx.fill();
    ctx.strokeStyle = '#141824';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#626E89';
    this.roundRect(ctx, -p.radius - 3, -p.radius - 34, (p.radius + 3) * 2, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(-p.radius + 5, -p.radius - 12, (p.radius - 5) * 2, 5.5);

    ctx.restore();
  }

  private bakeRoomFloorFeatures(ctx: CanvasRenderingContext2D): void {
    if (this.roomId === 'cloister') {
      const { x, y, w, h, bridgeHalfH } = CLOISTER_POOL;
      ctx.save();
      ctx.fillStyle = 'rgba(42, 92, 86, 0.14)';
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

      ctx.fillStyle = '#2A3442';
      this.roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 12);
      ctx.fill();
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const wg = ctx.createLinearGradient(x, y, x, y + h);
      wg.addColorStop(0, '#1D3E48');
      wg.addColorStop(0.5, '#25535C');
      wg.addColorStop(1, '#1A343E');
      ctx.fillStyle = wg;
      this.roundRect(ctx, x, y, w, h, 8);
      ctx.fill();

      ctx.strokeStyle = 'rgba(124, 208, 186, 0.25)';
      ctx.lineWidth = 2;
      this.roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 6);
      ctx.stroke();

      const pads: Array<[number, number, number, boolean]> = [
        [x + 62, y + 74, 18, true],
        [x + w - 58, y + 112, 15, false],
        [x + 88, y + h - 82, 20, true],
        [x + w - 76, y + h - 64, 16, false],
      ];
      for (const [lx, ly, lr, hasLotus] of pads) {
        ctx.fillStyle = 'rgba(68, 124, 96, 0.72)';
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0.35, Math.PI * 2 - 0.15);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 38, 34, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        if (hasLotus) {
          // Soft cream-blush lotus blossom resting on the lily pad
          for (let pet = 0; pet < 6; pet++) {
            const pa = (pet / 6) * Math.PI * 2;
            ctx.save();
            ctx.translate(lx - 2, ly - 2);
            ctx.rotate(pa);
            ctx.fillStyle = pet % 2 === 0 ? '#F4D9D2' : '#E6AEAC';
            ctx.beginPath();
            ctx.ellipse(4.5, 0, 5, 2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = '#F5C452';
          ctx.beginPath();
          ctx.arc(lx - 2, ly - 2, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const by = ARENA_CY - bridgeHalfH;
      const bh = bridgeHalfH * 2;
      ctx.fillStyle = 'rgba(8, 14, 20, 0.54)';
      ctx.fillRect(x - 10, by + 6, w + 20, bh);
      ctx.fillStyle = '#4B5266';
      ctx.fillRect(x - 10, by, w + 20, bh);
      // Blend painted stone pattern lightly onto the bridge deck
      if (this.mapFloorTileCanvas) {
        ctx.save();
        ctx.globalAlpha = 0.38;
        const bPat = ctx.createPattern(this.mapFloorTileCanvas, 'repeat');
        if (bPat) {
          ctx.fillStyle = bPat;
          ctx.fillRect(x - 10, by, w + 20, bh);
        }
        ctx.restore();
      }
      ctx.strokeStyle = '#141824';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 10, by, w + 20, bh);

      ctx.strokeStyle = 'rgba(20, 24, 34, 0.48)';
      ctx.lineWidth = 1.6;
      for (let sx = x + 28; sx < x + w; sx += 44) {
        ctx.beginPath();
        ctx.moveTo(sx, by);
        ctx.lineTo(sx, by + bh);
        ctx.stroke();
      }

      ctx.fillStyle = '#A8382B';
      ctx.fillRect(x - 10, by - 4, w + 20, 9);
      ctx.fillRect(x - 10, by + bh - 5, w + 20, 9);
      ctx.strokeStyle = '#E5A93C';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 8, by + 0.5);
      ctx.lineTo(x + w + 8, by + 0.5);
      ctx.moveTo(x - 8, by + bh - 0.5);
      ctx.lineTo(x + w + 8, by + bh - 0.5);
      ctx.stroke();
      // Carved bridge railing posts with brass giboshi finials
      for (const px of [x - 8, x + w * 0.33, x + w * 0.67, x + w + 8]) {
        for (const py of [by, by + bh]) {
          ctx.fillStyle = '#5D2420';
          ctx.strokeStyle = '#121620';
          ctx.lineWidth = 1.6;
          ctx.fillRect(px - 5, py - 6, 10, 12);
          ctx.strokeRect(px - 5, py - 6, 10, 12);
          ctx.fillStyle = '#F2C15A';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (this.roomId === 'belfries') {
      // Connecting brass acoustic strip linking twin belfries to the center sundial
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ARENA_CX - 208, ARENA_CY);
      ctx.lineTo(ARENA_CX + 208, ARENA_CY);
      ctx.stroke();
      ctx.restore();

      for (const bx of [ARENA_CX - 208, ARENA_CX + 208]) {
        ctx.save();
        ctx.translate(bx, ARENA_CY);
        ctx.fillStyle = 'rgba(18, 16, 26, 0.62)';
        ctx.beginPath();
        ctx.arc(0, 0, 96, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 212, 122, 0.48)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, 90, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(217, 78, 59, 0.36)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 70, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Octagonal bronze chime plate
        ctx.fillStyle = 'rgba(128, 92, 42, 0.22)';
        ctx.strokeStyle = 'rgba(229, 169, 60, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          const rx = Math.cos(a) * 52;
          const ry = Math.sin(a) * 52;
          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.roomId === 'kiln') {
      ctx.save();
      const kg = ctx.createRadialGradient(
        KILN_PIT.x,
        KILN_PIT.y,
        KILN_PIT.innerRadius,
        KILN_PIT.x,
        KILN_PIT.y,
        380
      );
      kg.addColorStop(0, 'rgba(232, 96, 44, 0.28)');
      kg.addColorStop(0.55, 'rgba(130, 44, 28, 0.14)');
      kg.addColorStop(1, 'rgba(18, 12, 20, 0.22)');
      ctx.fillStyle = kg;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

      // Radiating heat-scorched stone cracks around the ember pit
      const krng = createSeededRandom(3101);
      ctx.strokeStyle = 'rgba(20, 12, 16, 0.65)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        let ang = (i / 8) * Math.PI * 2 + (krng() - 0.5) * 0.35;
        let px = KILN_PIT.x + Math.cos(ang) * (KILN_PIT.innerRadius + 8);
        let py = KILN_PIT.y + Math.sin(ang) * (KILN_PIT.innerRadius + 8);
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let s = 0; s < 3; s++) {
          ang += (krng() - 0.5) * 0.55;
          px += Math.cos(ang) * (20 + krng() * 18);
          py += Math.sin(ang) * (20 + krng() * 18);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Forged iron outer rim plate surrounding the pit
      ctx.fillStyle = 'rgba(34, 28, 34, 0.72)';
      ctx.beginPath();
      ctx.arc(KILN_PIT.x, KILN_PIT.y, KILN_PIT.innerRadius + 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fillStyle = '#D99E38';
        ctx.beginPath();
        ctx.arc(
          KILN_PIT.x + Math.cos(a) * (KILN_PIT.innerRadius + 15),
          KILN_PIT.y + Math.sin(a) * (KILN_PIT.innerRadius + 15),
          2.6,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(245, 168, 66, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(KILN_PIT.x, KILN_PIT.y, KILN_PIT.auraRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (this.roomId === 'shrine') {
      ctx.save();
      const sg = ctx.createRadialGradient(
        SHRINE_ALTAR.x,
        SHRINE_ALTAR.y,
        30,
        SHRINE_ALTAR.x,
        SHRINE_ALTAR.y,
        420
      );
      sg.addColorStop(0, 'rgba(255, 224, 132, 0.24)');
      sg.addColorStop(0.6, 'rgba(229, 169, 60, 0.10)');
      sg.addColorStop(1, 'rgba(12, 16, 26, 0.14)');
      ctx.fillStyle = sg;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

      // Ornate cinnabar & gold-brocade sanctuary runner
      ctx.fillStyle = 'rgba(154, 42, 34, 0.48)';
      ctx.fillRect(ARENA_CX - 42, ARENA_TOP + 4, 84, ARENA_BOTTOM - ARENA_TOP - 8);
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.56)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(ARENA_CX - 42, ARENA_TOP + 4, 84, ARENA_BOTTOM - ARENA_TOP - 8);
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ARENA_CX - 36, ARENA_TOP + 4, 72, ARENA_BOTTOM - ARENA_TOP - 8);
      // Woven diamond motifs along the runner
      for (let ry = ARENA_TOP + 44; ry < ARENA_BOTTOM - 28; ry += 56) {
        if (Math.abs(ry - SHRINE_ALTAR.y) < 76) continue;
        ctx.beginPath();
        ctx.moveTo(ARENA_CX, ry - 12);
        ctx.lineTo(ARENA_CX + 14, ry);
        ctx.lineTo(ARENA_CX, ry + 12);
        ctx.lineTo(ARENA_CX - 14, ry);
        ctx.closePath();
        ctx.stroke();
      }

      // Carved stone altar dais plate
      ctx.fillStyle = 'rgba(34, 38, 52, 0.65)';
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(SHRINE_ALTAR.x, SHRINE_ALTAR.y + 10, 102, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.roomId === 'sanctum') {
      ctx.save();
      // Deepened dusk-plum & ash atmospheric wash for the fallen sanctuary
      const wash = ctx.createRadialGradient(
        SANCTUM_DAIS.x,
        SANCTUM_DAIS.y,
        90,
        SANCTUM_DAIS.x,
        SANCTUM_DAIS.y,
        620
      );
      wash.addColorStop(0, 'rgba(38, 16, 28, 0.22)');
      wash.addColorStop(0.55, 'rgba(22, 12, 24, 0.44)');
      wash.addColorStop(1, 'rgba(10, 8, 16, 0.62)');
      ctx.fillStyle = wash;
      ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT, ARENA_BOTTOM - ARENA_TOP);

      // Subtle weathered cracks radiating across the fallen courtyard floor
      const rand = createSeededRandom(4049);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const crackOrigins = [
        [ARENA_LEFT + 130, ARENA_TOP + 95],
        [ARENA_RIGHT - 150, ARENA_TOP + 105],
        [ARENA_LEFT + 115, ARENA_BOTTOM - 105],
        [ARENA_RIGHT - 140, ARENA_BOTTOM - 95],
        [SANCTUM_DAIS.x - 248, SANCTUM_DAIS.y - 68],
        [SANCTUM_DAIS.x + 252, SANCTUM_DAIS.y + 42],
        [SANCTUM_DAIS.x - 80, SANCTUM_DAIS.y + 256],
        [SANCTUM_DAIS.x + 110, SANCTUM_DAIS.y - 252],
      ];
      for (const [ox, oy] of crackOrigins) {
        for (let branch = 0; branch < 3; branch++) {
          let px = ox;
          let py = oy;
          let ang = rand() * Math.PI * 2;
          const segs = 3 + Math.floor(rand() * 4);
          ctx.beginPath();
          ctx.moveTo(px, py);
          for (let s = 0; s < segs; s++) {
            const len = 18 + rand() * 34;
            ang += (rand() - 0.5) * 0.9;
            px += Math.cos(ang) * len;
            py += Math.sin(ang) * len;
            ctx.lineTo(px, py);
          }
          ctx.strokeStyle = 'rgba(10, 12, 20, 0.58)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(128, 134, 152, 0.14)';
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      }

      // Torn cinnabar temple banners lying across upper ruined corners
      this.drawFallenBanner(ctx, ARENA_LEFT + 185, ARENA_TOP + 82, 0.42, 1.0);
      this.drawFallenBanner(ctx, ARENA_RIGHT - 200, ARENA_TOP + 94, Math.PI - 0.36, 0.96);

      // Central fractured crimson-gold boss dais
      ctx.save();
      ctx.translate(SANCTUM_DAIS.x, SANCTUM_DAIS.y);
      const dg = ctx.createRadialGradient(0, 0, 20, 0, 0, SANCTUM_DAIS.radius);
      dg.addColorStop(0, '#3D2433');
      dg.addColorStop(0.68, '#281F30');
      dg.addColorStop(1, '#191624');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(0, 0, SANCTUM_DAIS.radius, 0, Math.PI * 2);
      ctx.fill();

      // Etched eclipsed bell crest inside the center dais
      ctx.strokeStyle = 'rgba(229, 169, 60, 0.16)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 118, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0.25, Math.PI * 2 - 0.35);
      ctx.stroke();

      // Outer crimson-gold rings with broken/chipped gaps
      ctx.strokeStyle = 'rgba(242, 108, 86, 0.42)';
      ctx.lineWidth = 3.2;
      const ringArcs: Array<[number, number]> = [
        [0.08, 1.18],
        [1.36, 2.38],
        [2.56, 3.68],
        [3.88, 5.06],
        [5.22, 6.18],
      ];
      for (const [a0, a1] of ringArcs) {
        ctx.beginPath();
        ctx.arc(0, 0, SANCTUM_DAIS.radius, a0, a1);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(248, 212, 122, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, SANCTUM_DAIS.radius - 16, 0, Math.PI * 2);
      ctx.stroke();

      // Inlaid brass spokes linking the dais to the 6 hexagonal braziers
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 - Math.PI / 6;
        ctx.strokeStyle = 'rgba(229, 169, 60, 0.26)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 90, Math.sin(ang) * 90);
        ctx.lineTo(Math.cos(ang) * 390, Math.sin(ang) * 212);
        ctx.stroke();
      }

      // Scattered ash & tiny stone chips along the cracked dais edge
      for (let i = 0; i < 24; i++) {
        const ang = rand() * Math.PI * 2;
        const rr = SANCTUM_DAIS.radius - 10 + (rand() - 0.5) * 40;
        const rx = Math.cos(ang) * rr;
        const ry = Math.sin(ang) * rr;
        const rw = 4 + rand() * 9;
        const rh = 3 + rand() * 6;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = rand() < 0.5 ? '#2B3040' : '#3C4154';
        ctx.strokeStyle = '#12151F';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
        ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
        ctx.restore();
      }
      ctx.restore();

      // Toppled carved stone pillar drums & temple rubble in outer corners
      this.drawFallenPillar(ctx, ARENA_LEFT + 112, ARENA_TOP + 128, -0.34, 1.0);
      this.drawFallenPillar(ctx, ARENA_RIGHT - 118, ARENA_BOTTOM - 108, 0.42, 0.92);

      // Shattered bronze bell shard near upper-right ruins
      ctx.save();
      ctx.translate(ARENA_RIGHT - 188, ARENA_TOP + 188);
      ctx.rotate(-0.45);
      ctx.fillStyle = 'rgba(10, 11, 18, 0.48)';
      ctx.beginPath();
      ctx.ellipse(3, 8, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#73582E';
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.lineTo(14, -12);
      ctx.lineTo(20, 4);
      ctx.lineTo(4, 10);
      ctx.lineTo(-14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 212, 122, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -2);
      ctx.lineTo(12, -6);
      ctx.stroke();
      ctx.restore();

      // Small scattered rubble clusters around the walls
      const rubbleSpots: Array<[number, number, number]> = [
        [ARENA_LEFT + 54, ARENA_TOP + 186, 1.0],
        [ARENA_LEFT + 72, ARENA_BOTTOM - 182, 0.9],
        [ARENA_RIGHT - 68, ARENA_TOP + 150, 1.05],
        [ARENA_RIGHT - 62, ARENA_BOTTOM - 210, 0.85],
        [ARENA_CX - 280, ARENA_TOP + 52, 0.8],
        [ARENA_CX + 260, ARENA_BOTTOM - 46, 0.85],
      ];
      for (const [rx, ry, sc] of rubbleSpots) {
        this.drawRubbleCluster(ctx, rx, ry, sc, rand);
      }

      // Fallen temple defenders & warriors scattered across the outer sanctuary (clear of spawn & braziers)
      this.drawFallenWarrior(ctx, ARENA_LEFT + 225, ARENA_TOP + 148, 0.55, 'keeper');
      this.drawFallenWarrior(ctx, ARENA_LEFT + 108, ARENA_CY + 14, 1.82, 'armored');
      this.drawFallenWarrior(ctx, ARENA_LEFT + 240, ARENA_BOTTOM - 102, -0.45, 'archer');
      this.drawFallenWarrior(ctx, ARENA_RIGHT - 226, ARENA_TOP + 132, 2.52, 'armored');
      this.drawFallenWarrior(ctx, ARENA_RIGHT - 110, ARENA_CY + 10, -1.35, 'keeper');
      this.drawFallenWarrior(ctx, ARENA_RIGHT - 238, ARENA_BOTTOM - 96, -2.65, 'archer');

      ctx.restore();
    }
  }

  private drawFallenBanner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    scale: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(10, 11, 18, 0.42)';
    ctx.fillRect(-4, 4, 88, 30);

    // Faded torn cinnabar cloth
    ctx.fillStyle = '#5F2426';
    ctx.strokeStyle = '#12151F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(82, 4);
    ctx.lineTo(74, 14);
    ctx.lineTo(88, 22);
    ctx.lineTo(68, 29);
    ctx.lineTo(0, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Worn brass trim stripes
    ctx.strokeStyle = 'rgba(201, 148, 56, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 5);
    ctx.lineTo(76, 8);
    ctx.moveTo(8, 23);
    ctx.lineTo(68, 24);
    ctx.stroke();

    // Wooden banner crossbar
    ctx.fillStyle = '#2B2220';
    ctx.strokeStyle = '#12151F';
    ctx.lineWidth = 1.8;
    ctx.fillRect(-6, -4, 8, 36);
    ctx.strokeRect(-6, -4, 8, 36);
    ctx.fillStyle = '#9E7735';
    ctx.beginPath();
    ctx.arc(-2, -5, 3.2, 0, Math.PI * 2);
    ctx.arc(-2, 33, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawFallenPillar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    scale: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Contact shadow
    ctx.fillStyle = 'rgba(10, 11, 18, 0.52)';
    this.roundRect(ctx, -40, -10, 84, 34, 8);
    ctx.fill();

    // Broken carved stone drum body
    ctx.fillStyle = '#383F50';
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-38, -16);
    ctx.lineTo(30, -16);
    ctx.lineTo(42, -6);
    ctx.lineTo(34, 16);
    ctx.lineTo(-38, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chipped lighter slate end-face & upper bevel
    ctx.fillStyle = '#4B5368';
    ctx.beginPath();
    ctx.ellipse(-36, 0, 8, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(205, 214, 232, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-28, -11);
    ctx.lineTo(24, -11);
    ctx.stroke();

    // Faded brass collar band
    ctx.fillStyle = '#7C6134';
    ctx.fillRect(-10, -16, 8, 32);
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-10, -16, 8, 32);

    // Quiet moss patch clinging to damp stone
    ctx.fillStyle = 'rgba(72, 98, 76, 0.45)';
    ctx.beginPath();
    ctx.ellipse(12, 10, 11, 4.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawRubbleCluster(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    rand: () => number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const count = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const ox = (rand() - 0.5) * 44;
      const oy = (rand() - 0.5) * 28;
      const rw = 8 + rand() * 14;
      const rh = 6 + rand() * 10;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = 'rgba(10, 11, 18, 0.42)';
      ctx.fillRect(-rw / 2 + 2, -rh / 2 + 3, rw, rh);
      ctx.fillStyle = i % 2 === 0 ? '#363C4D' : '#2B303E';
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
      ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawFallenWarrior(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    variant: 'keeper' | 'armored' | 'archer'
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Subtle dark dried crimson stain feathered into the flagstones
    const stain = ctx.createRadialGradient(-4, 2, 4, -4, 2, 34);
    stain.addColorStop(0, 'rgba(112, 24, 30, 0.42)');
    stain.addColorStop(0.58, 'rgba(84, 18, 26, 0.24)');
    stain.addColorStop(1, 'rgba(84, 18, 26, 0)');
    ctx.fillStyle = stain;
    ctx.beginPath();
    ctx.ellipse(-4, 2, 34, 22, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Soft grounded shadow under the body
    ctx.fillStyle = 'rgba(10, 11, 18, 0.56)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 28, 12, 0.05, 0, Math.PI * 2);
    ctx.fill();

    // Dropped weapon (katana, spear, or broken bow) resting beside the body
    ctx.save();
    ctx.strokeStyle = '#121620';
    ctx.lineCap = 'round';
    if (variant === 'armored') {
      // Snapped naginata/spear shaft
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-28, -20);
      ctx.lineTo(30, -10);
      ctx.stroke();
      ctx.strokeStyle = '#4E3931';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#7A8396';
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(28, -10);
      ctx.lineTo(42, -8);
      ctx.lineTo(29, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (variant === 'archer') {
      // Snapped curved bamboo bow
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-8, -22, 18, 0.15, 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#6A4C35';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Broken arrow beside bow
      ctx.strokeStyle = '#5B402D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, -18);
      ctx.lineTo(32, -8);
      ctx.stroke();
    } else {
      // Dropped katana blade
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(6, -15);
      ctx.lineTo(36, -24);
      ctx.stroke();
      ctx.strokeStyle = '#9BA4B8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#7C6134';
      ctx.fillRect(10, -19, 3, 7);
    }
    ctx.restore();

    // Draped torn cloak / lower robe
    ctx.fillStyle = variant === 'armored' ? '#4F2427' : '#2C3346';
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, -4);
    ctx.lineTo(-4, -10);
    ctx.lineTo(-2, 10);
    ctx.lineTo(-28, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Legs / armored greaves
    ctx.fillStyle = '#252B3A';
    ctx.beginPath();
    ctx.roundRect(-24, -7, 16, 6, 3);
    ctx.roundRect(-20, 1, 15, 6, 3);
    ctx.fill();
    ctx.stroke();

    // Torso / lamellar armor plates
    ctx.fillStyle = variant === 'armored' ? '#3E3845' : variant === 'archer' ? '#2A3042' : '#31384D';
    ctx.beginPath();
    ctx.ellipse(2, 0, 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Faded cinnabar sash / brass shoulder accent
    ctx.fillStyle = variant === 'armored' ? '#8E6D36' : '#7D302D';
    ctx.fillRect(-3, -8, 6, 16);
    ctx.strokeRect(-3, -8, 6, 16);

    // Outstretched arms
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -7);
    ctx.lineTo(18, -14);
    ctx.moveTo(6, 7);
    ctx.lineTo(19, 10);
    ctx.stroke();
    ctx.strokeStyle = variant === 'armored' ? '#4C4655' : '#343C52';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Head / cloth mask
    ctx.fillStyle = variant === 'archer' ? '#9C968A' : '#232836';
    ctx.strokeStyle = '#121620';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(17, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (variant === 'keeper') {
      // Discarded cracked straw kasa hat rolled slightly away from the head
      ctx.save();
      ctx.translate(28, 12);
      ctx.rotate(0.4);
      ctx.fillStyle = '#735E3A';
      ctx.strokeStyle = '#121620';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(218, 188, 120, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (variant === 'armored') {
      // Tarnished horned kabuto fragment rim on helmet
      ctx.strokeStyle = '#9C7838';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(18, 0, 7.6, -1.1, 1.1);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderCloisterRipples(ctx: CanvasRenderingContext2D, time: number): void {
    const { x, y, w, h, bridgeHalfH } = CLOISTER_POOL;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const cy = i % 2 === 0 ? y + 48 + i * 24 : ARENA_CY + bridgeHalfH + 34 + (i - 1) * 32;
      if (cy > y + h - 22) continue;
      const cx = x + 48 + ((i * 73 + Math.sin(time * 0.4 + i) * 14) % (w - 96));
      const p = (time * 0.42 + i * 0.27) % 1;
      ctx.strokeStyle = `rgba(154, 224, 214, ${((1 - p) * 0.22).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10 + p * 26, 6 + p * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderKilnDynamic(
    ctx: CanvasRenderingContext2D,
    time: number,
    telegraph: number,
    auraActive: boolean
  ): void {
    ctx.save();
    ctx.translate(KILN_PIT.x, KILN_PIT.y);
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);

    if (auraActive) {
      ctx.strokeStyle = `rgba(255, 198, 102, ${(0.55 + pulse * 0.3).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, KILN_PIT.auraRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (telegraph > 0) {
      const prog = 1 - Math.min(1, telegraph / 1.25);
      ctx.fillStyle = `rgba(232, 74, 48, ${(0.12 + prog * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, KILN_PIT.eruptMaxRadius, 0, Math.PI * 2);
      ctx.arc(0, 0, KILN_PIT.innerRadius, 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      ctx.strokeStyle = `rgba(255, 132, 86, ${(0.55 + prog * 0.45).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        KILN_PIT.innerRadius + (KILN_PIT.eruptMaxRadius - KILN_PIT.innerRadius) * prog,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    const fg = ctx.createRadialGradient(0, 0, 8, 0, 0, KILN_PIT.innerRadius);
    fg.addColorStop(0, '#FFF1A8');
    fg.addColorStop(0.45, '#F06A36');
    fg.addColorStop(1, '#581918');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, KILN_PIT.innerRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1E1822';
    ctx.lineWidth = 5;
    for (let o = -34; o <= 34; o += 22) {
      const half = Math.sqrt(Math.max(0, KILN_PIT.innerRadius * KILN_PIT.innerRadius - o * o)) - 2;
      ctx.beginPath();
      ctx.moveTo(-half, o);
      ctx.lineTo(half, o);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(o, -half);
      ctx.lineTo(o, half);
      ctx.stroke();
    }

    ctx.strokeStyle = '#D99E38';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, KILN_PIT.innerRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#141824';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, KILN_PIT.innerRadius + 3.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private renderShrineAltar(ctx: CanvasRenderingContext2D, time: number, used: boolean): void {
    ctx.save();
    ctx.translate(SHRINE_ALTAR.x, SHRINE_ALTAR.y);

    if (!used) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.6);
      ctx.strokeStyle = `rgba(255, 224, 132, ${(0.36 + pulse * 0.44).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 4, SHRINE_ALTAR.interactRadius - 8 + pulse * 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(8, 10, 16, 0.6)';
    ctx.beginPath();
    ctx.ellipse(2, 18, 66, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.mapShrineSprite) {
      const drawW = 148;
      const drawH = drawW * (this.mapShrineSprite.height / this.mapShrineSprite.width);
      ctx.drawImage(this.mapShrineSprite, -drawW / 2, -drawH * 0.68, drawW, drawH);
      // Soft live animated incense wisps rising from the two side censers
      if (this.lampSmokeFrames.length > 0) {
        for (const [ix, iy, phase, flip] of [
          [-23, -24, 0.2, false],
          [21, -15, 2.1, true],
        ] as Array<[number, number, number, boolean]>) {
          ctx.save();
          ctx.translate(ix, iy);
          this.drawAnimatedStrip(ctx, this.lampSmokeFrames, 26, 46, time, 3.2, phase, 0.42, flip, false);
          ctx.restore();
        }
      } else {
        for (const [ix, phase] of [[-24, 0], [20, 1.9]] as Array<[number, number]>) {
          const drift = Math.sin(time * 2.1 + phase) * 4;
          const wispA = 0.16 + 0.08 * Math.sin(time * 1.7 + phase);
          ctx.strokeStyle = `rgba(235, 228, 212, ${wispA.toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ix, -28);
          ctx.quadraticCurveTo(ix + drift, -46, ix - drift * 0.7, -64);
          ctx.stroke();
        }
      }
    } else {
      ctx.fillStyle = '#3B4358';
      this.roundRect(ctx, -40, -24, 80, 52, 10);
      ctx.fill();
      ctx.strokeStyle = '#141824';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = '#A8382B';
      ctx.fillRect(-32, -8, 64, 14);
      ctx.fillStyle = '#E5A93C';
      ctx.fillRect(-34, -10, 68, 3);
      ctx.fillRect(-34, 5, 68, 3);
    }

    if (!used) {
      const bob = Math.sin(time * 3.0) * 4.5;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.6);
      ctx.save();
      ctx.translate(0, -52 + bob);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
      glow.addColorStop(0, 'rgba(255, 244, 192, 0.88)');
      glow.addColorStop(0.45, 'rgba(255, 186, 68, 0.34)');
      glow.addColorStop(1, 'rgba(255, 160, 48, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();

      // Delicate glowing amber relic diamond floating above the brass lotus cradle
      ctx.fillStyle = '#FFF3C4';
      ctx.strokeStyle = '#D98E26';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Orbiting warm spirit sparkles
      ctx.fillStyle = `rgba(255, 236, 170, ${(0.55 + pulse * 0.4).toFixed(3)})`;
      for (let i = 0; i < 3; i++) {
        const a = time * 2.1 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 18;
        const sy = Math.sin(a) * 7;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawGreatBell(ctx: CanvasRenderingContext2D, p: Pillar, time: number): void {
    const ready = (p.bellCooldown ?? 0) <= 0;
    const swing = p.bellSwing ?? 0;
    const angle = swing > 0.01 ? Math.sin(time * 24) * swing * 0.095 : 0;

    ctx.save();
    ctx.translate(p.x, p.y);

    if (ready) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.2 + p.id);
      ctx.strokeStyle = `rgba(248, 212, 122, ${(0.32 + pulse * 0.36).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 4, p.radius + 14 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(8, 10, 16, 0.6)';
    ctx.beginPath();
    ctx.ellipse(4, 18, 48, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.mapBellSprite) {
      const sprite = ready || !this.mapBellDimSprite ? this.mapBellSprite : this.mapBellDimSprite;
      const drawW = 122;
      const drawH = drawW * (sprite.height / sprite.width);
      ctx.save();
      ctx.translate(0, 14);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -drawW / 2, -drawH * 0.84, drawW, drawH);
      if (p.hitFlash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 224, 130, ${(Math.min(0.45, p.hitFlash * 2)).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, -drawH * 0.38, 26, 32, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    // Fallback vector bell
    const vecAngle = swing > 0.01 ? Math.sin(time * 24) * swing * 0.24 : Math.sin(time * 1.4 + p.id) * 0.025;
    ctx.fillStyle = '#5D2420';
    ctx.strokeStyle = '#141824';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-38, -56, 10, 68);
    ctx.strokeRect(-38, -56, 10, 68);
    ctx.fillRect(28, -56, 10, 68);
    ctx.strokeRect(28, -56, 10, 68);
    ctx.fillStyle = '#8F3126';
    this.roundRect(ctx, -46, -64, 92, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(-44, -62, 88, 3);

    ctx.save();
    ctx.translate(0, -48);
    ctx.rotate(vecAngle);
    ctx.fillStyle = p.hitFlash > 0 ? '#FFF2C8' : ready ? '#D89E3E' : '#7C6D55';
    ctx.strokeStyle = '#141824';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-26, 48);
    ctx.lineTo(-19, 10);
    ctx.quadraticCurveTo(0, -4, 19, 10);
    ctx.lineTo(26, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private renderOpenGates(ctx: CanvasRenderingContext2D, gates: RoomGate[], time: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

    for (const g of gates) {
      ctx.save();
      ctx.translate(g.x, g.y);

      if (g.dir === 'north') {
        const spill = ctx.createLinearGradient(0, 0, 0, 128);
        spill.addColorStop(0, `rgba(255, 214, 122, ${(0.34 + pulse * 0.16).toFixed(3)})`);
        spill.addColorStop(1, 'rgba(255, 214, 122, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.moveTo(-48, 0);
        ctx.lineTo(48, 0);
        ctx.lineTo(74, 128);
        ctx.lineTo(-74, 128);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#C94230';
        ctx.strokeStyle = '#141824';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-52, -32, 12, 38);
        ctx.strokeRect(-52, -32, 12, 38);
        ctx.fillRect(40, -32, 12, 38);
        ctx.strokeRect(40, -32, 12, 38);
        this.roundRect(ctx, -64, -36, 128, 12, 3);
        ctx.fill();
        ctx.stroke();

        const cy = 28 - pulse * 10;
        ctx.strokeStyle = '#FFE291';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-12, cy + 8);
        ctx.lineTo(0, cy);
        ctx.lineTo(12, cy + 8);
        ctx.stroke();

        this.drawGatePlaque(ctx, 0, 82, g.label, g.tag, g.accentHex);
      } else {
        const spill = ctx.createLinearGradient(0, 0, -128, 0);
        spill.addColorStop(0, `rgba(255, 214, 122, ${(0.34 + pulse * 0.16).toFixed(3)})`);
        spill.addColorStop(1, 'rgba(255, 214, 122, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(0, 48);
        ctx.lineTo(-128, 74);
        ctx.lineTo(-128, -74);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#C94230';
        ctx.strokeStyle = '#141824';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-6, -54, 34, 12);
        ctx.strokeRect(-6, -54, 34, 12);
        ctx.fillRect(-6, 42, 34, 12);
        ctx.strokeRect(-6, 42, 34, 12);
        this.roundRect(ctx, 18, -64, 12, 128, 3);
        ctx.fill();
        ctx.stroke();

        const cx = -28 + pulse * 10;
        ctx.strokeStyle = '#FFE291';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx - 8, -12);
        ctx.lineTo(cx, 0);
        ctx.lineTo(cx - 8, 12);
        ctx.stroke();

        this.drawGatePlaque(ctx, -104, 0, g.label, g.tag, g.accentHex);
      }

      ctx.restore();
    }
  }

  private drawGatePlaque(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    title: string,
    tag: string,
    accentHex: string
  ): void {
    const w = 138;
    const h = 42;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(18, 22, 34, 0.92)';
    this.roundRect(ctx, -w / 2, -h / 2, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF6E3';
    ctx.font = '600 12.5px "Fraunces", Georgia, serif';
    ctx.fillText(title, 0, -6);
    ctx.fillStyle = accentHex;
    ctx.font = '600 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(tag.toUpperCase(), 0, 10);
    ctx.restore();
  }

  private drawBrazier(ctx: CanvasRenderingContext2D, b: Brazier, time: number): void {
    ctx.save();
    ctx.translate(b.x, b.y);

    // Contact shadow
    ctx.fillStyle = 'rgba(8, 10, 16, 0.54)';
    ctx.beginPath();
    ctx.ellipse(4, 13, b.radius + 9, b.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Diegetic fuel ring on floor (subtle 3/4 ellipse matching the octagonal plinth)
    const ringRx = b.radius + 16;
    const ringRy = ringRx * 0.84;
    if (b.lit) {
      const fuelFrac = Math.max(0, b.fuel / 100);
      const lowFuel = fuelFrac < 0.25;
      const lowPulse = lowFuel ? 0.55 + 0.45 * Math.sin(time * 8 + b.id) : 1;
      ctx.strokeStyle = 'rgba(245, 158, 45, 0.24)';
      ctx.lineWidth = lowFuel ? 3.8 : 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 4, ringRx, ringRy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = lowFuel
        ? `rgba(242, 92, 68, ${(0.55 + 0.45 * lowPulse).toFixed(2)})`
        : '#FFE08E';
      ctx.beginPath();
      ctx.ellipse(0, 4, ringRx, ringRy, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fuelFrac);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(243, 235, 220, 0.24)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 4, ringRx, ringRy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (this.mapBrazierSprite) {
      const sprite = b.lit || !this.mapBrazierUnlitSprite ? this.mapBrazierSprite : this.mapBrazierUnlitSprite;
      const drawW = b.radius * 3.0;
      const drawH = drawW * (sprite.height / sprite.width);
      const drawY = -drawH * 0.65;
      ctx.drawImage(sprite, -drawW / 2, drawY, drawW, drawH);

      const bowlY = drawY + drawH * 0.47;
      if (b.lit) {
        const fuelRatio = Math.max(0.18, Math.min(1, b.fuel / 100));
        const lowFuel = b.fuel < 25;
        const breath = 1 + Math.sin(time * (lowFuel ? 11.5 : 6.2) + b.id * 1.9) * (lowFuel ? 0.09 : 0.04);

        // Warm molten coal bed glow nestled right across the charred logs
        const coalGlow = ctx.createRadialGradient(0, bowlY + 1, 2, 0, bowlY + 1, 20);
        coalGlow.addColorStop(0, 'rgba(255, 206, 98, 0.88)');
        coalGlow.addColorStop(0.52, 'rgba(232, 82, 32, 0.56)');
        coalGlow.addColorStop(1, 'rgba(226, 78, 32, 0)');
        ctx.fillStyle = coalGlow;
        ctx.beginPath();
        ctx.ellipse(0, bowlY + 1, 21, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        const glow = ctx.createRadialGradient(0, bowlY - 12, 3, 0, bowlY - 12, b.radius * 1.45);
        glow.addColorStop(0, 'rgba(255, 212, 114, 0.36)');
        glow.addColorStop(1, 'rgba(255, 118, 28, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, bowlY - 12, b.radius * 1.45, 0, Math.PI * 2);
        ctx.fill();

        if (this.lampFlameFrames.length > 0) {
          const fuelScale = 0.62 + 0.44 * fuelRatio;
          const flameW = 54 * (0.8 + 0.2 * fuelRatio) * (2 - breath * 0.99);
          const flameH = 74 * fuelScale * breath;
          const fps = lowFuel ? 12.2 : 9.4;
          const flipX = b.id % 2 === 1;

          ctx.save();
          ctx.translate(0, bowlY + 9);
          // Primary rich hand-painted woodblock flame animation
          this.drawAnimatedStrip(
            ctx,
            this.lampFlameFrames,
            flameW,
            flameH,
            time,
            fps,
            b.id * 1.73,
            0.98,
            flipX,
            false
          );
          // Subtle additive radiance halo giving incandescent temple fire warmth
          this.drawAnimatedStrip(
            ctx,
            this.lampFlameFrames,
            flameW * 1.12,
            flameH * 1.06,
            time,
            fps,
            b.id * 1.73,
            0.28 + b.pulse * 0.22,
            flipX,
            true
          );
          ctx.restore();
        } else {
          // Fallback flame while sprite strip decodes
          const f = Math.sin(time * 13 + b.id * 1.7) * 3.5;
          const h = (24 + fuelRatio * 16) + Math.sin(time * 9.5 + b.id) * 3.2;
          ctx.fillStyle = PALETTE.cinnabar;
          ctx.beginPath();
          ctx.moveTo(-12, bowlY + 2);
          ctx.quadraticCurveTo(-14, bowlY - h * 0.68, f * 0.55, bowlY - h - 7);
          ctx.quadraticCurveTo(14, bowlY - h * 0.68, 12, bowlY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = PALETTE.amberGlow;
          ctx.beginPath();
          ctx.moveTo(-8, bowlY + 1);
          ctx.quadraticCurveTo(-9, bowlY - h * 0.52, f * 0.3, bowlY - h + 1);
          ctx.quadraticCurveTo(9, bowlY - h * 0.52, 8, bowlY + 1);
          ctx.closePath();
          ctx.fill();
        }
      } else if (this.lampSmokeFrames.length > 0) {
        // Animated hand-painted incense smoke curling from extinguished lamps
        ctx.save();
        ctx.translate(0, bowlY + 1);
        this.drawAnimatedStrip(
          ctx,
          this.lampSmokeFrames,
          36,
          56,
          time,
          3.4,
          b.id * 1.37,
          0.46,
          b.id % 2 === 1,
          false
        );
        ctx.restore();
      } else {
        const drift = Math.sin(time * 2.4 + b.id) * 4;
        ctx.strokeStyle = 'rgba(205, 212, 224, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, bowlY - 2);
        ctx.quadraticCurveTo(drift, bowlY - 14, -drift * 0.6, bowlY - 26);
        ctx.stroke();
      }
    } else {
      // Fallback vector brazier
      ctx.fillStyle = '#2A313E';
      ctx.beginPath();
      ctx.arc(0, 2, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = b.lit ? PALETTE.brass : '#555E70';
      ctx.beginPath();
      ctx.arc(0, -4, b.radius - 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = b.lit ? '#8A2814' : '#1E2430';
      ctx.beginPath();
      ctx.arc(0, -5, b.radius - 10, 0, Math.PI * 2);
      ctx.fill();

      if (b.lit) {
        const f = Math.sin(time * 13 + b.id * 1.7) * 3.5;
        const h = (22 + Math.max(0.3, b.fuel / 100) * 16) + Math.sin(time * 9.5 + b.id) * 3.5;
        ctx.fillStyle = PALETTE.cinnabar;
        ctx.beginPath();
        ctx.moveTo(-12, -5);
        ctx.quadraticCurveTo(-14, -h * 0.72, f * 0.6, -h - 8);
        ctx.quadraticCurveTo(14, -h * 0.72, 12, -5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.amberGlow;
        ctx.beginPath();
        ctx.moveTo(-8, -5);
        ctx.quadraticCurveTo(-9, -h * 0.56, f * 0.3, -h);
        ctx.quadraticCurveTo(9, -h * 0.56, 8, -5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Snuff drain danger arc
    if (b.snuffProgress > 0.02) {
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 4, b.radius + 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.snuffProgress);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: Player, time: number): void {
    const isDashing = p.dashTimer > 0;
    const isParrying = p.parryTimer > 0;
    const moveSpeed = Math.hypot(p.vx, p.vy);
    const facingX: 1 | -1 = isDashing
      ? p.dashDirX < -0.08
        ? -1
        : p.dashDirX > 0.08
          ? 1
          : Math.cos(p.aimAngle) < 0
            ? -1
            : 1
      : Math.cos(p.aimAngle) < 0
        ? -1
        : 1;

    // Gold-tinted silhouette dash afterimages using the real crouched DASH frame (0 in action strip)
    for (const ghost of p.afterimages) {
      const gxFace: 1 | -1 = Math.cos(ghost.angle) < 0 ? -1 : 1;
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.44;
      ctx.translate(ghost.x, ghost.y);
      if (this.hasSprite('keeper')) {
        this.drawSprite(ctx, 'keeper', 136, 19, gxFace, 0, 'tint');
      } else {
        ctx.fillStyle = PALETTE.brassBright;
        ctx.beginPath();
        ctx.ellipse(0, -9, 18, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Crisp trailing dash wind streaks opposing travel direction
    if (isDashing) {
      const dLen = Math.hypot(p.dashDirX, p.dashDirY) || 1;
      const bx = -p.dashDirX / dLen;
      const by = -p.dashDirY / dLen;
      const px = -by;
      const py = bx;
      const dashProg = 1 - p.dashTimer / 0.16;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const off = i * 15;
        const len = 34 + (1 - Math.abs(i)) * 22 + (1 - dashProg) * 16;
        ctx.strokeStyle = i === 0 ? '#FFF6D6' : PALETTE.brassBright;
        ctx.globalAlpha = (1 - dashProg * 0.55) * (i === 0 ? 0.78 : 0.48);
        ctx.lineWidth = i === 0 ? 3.2 : 2;
        ctx.beginPath();
        ctx.moveTo(p.x + px * off + bx * 14, p.y - 16 + py * off + by * 10);
        ctx.lineTo(p.x + px * off + bx * (14 + len), p.y - 16 + py * off + by * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Iron Bastion sanctuary ward ring while shield is ready
    if (p.bastionWardReady && !isParrying) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 4.2);
      ctx.save();
      ctx.translate(p.x, p.y - 10);
      ctx.strokeStyle = `rgba(243, 200, 116, ${(0.34 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 7]);
      ctx.rotate(time * 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Dynamic parry golden sanctuary aura & spinning rune ward behind Keeper
    if (isParrying) {
      const pp = 1 - Math.max(0, Math.min(1, p.parryTimer / 0.28));
      const pulse = Math.sin(time * 34) * 0.12;
      const ringR = 40 + pp * 20;
      ctx.save();
      ctx.translate(p.x, p.y - 16);
      ctx.globalAlpha = (1 - pp * 0.45) * 0.65;
      ctx.drawImage(this.glowSprite, -72, -72, 144, 144);

      // Rotating dashed brass ward ring
      ctx.rotate(time * 7.2);
      ctx.strokeStyle = '#FFF4C8';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Counter-rotating inner solid chime ring
      ctx.rotate(-time * 12.5);
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2;
      ctx.globalAlpha = (1 - pp * 0.5) * (0.82 + pulse);
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Smooth frame-delta timers for protagonist idle (10 FPS) & sprint (5 FPS)
    const animDt =
      this.playerAnimLastTime > 0
        ? Math.min(0.05, Math.max(0, time - this.playerAnimLastTime))
        : 0;
    this.playerAnimLastTime = time;

    // Update & render subtle stone footstep dust puffs behind the Keeper
    for (let i = this.footDust.length - 1; i >= 0; i--) {
      const d = this.footDust[i];
      d.age += animDt;
      if (d.age >= d.life) {
        this.footDust.splice(i, 1);
        continue;
      }
      d.x += d.vx * animDt;
      d.y += d.vy * animDt;
      const t = d.age / d.life;
      ctx.save();
      ctx.globalAlpha = (1 - t) * (1 - t) * 0.42;
      ctx.fillStyle = '#E8DCC0';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * (0.65 + t * 1.15), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const isSprinting = !isDashing && !isParrying && !p.swing.active && moveSpeed > 25;
    if (isSprinting) {
      this.playerSprintTimer += animDt;
    } else if (!isDashing && !isParrying && !p.swing.active) {
      this.playerIdleTimer += animDt;
      this.lastSprintStep = -1;
    }

    const sprintPhase = this.playerSprintTimer * 5; // exact 5 frames/sec
    const isMoving = moveSpeed > 1;
    const moveDirX = isMoving ? p.vx / moveSpeed : facingX;
    const moveDirY = isMoving ? p.vy / moveSpeed : 0;

    // Pick 8-direction sprint facing & strip (3/4 rear for up/diag-up, 3/4 front for down/diag-down, profile for left/right)
    const sprintFacingX: 1 | -1 =
      isSprinting && Math.abs(p.vx) > 12 ? (p.vx < 0 ? -1 : 1) : facingX;
    const drawFacingX: 1 | -1 = isSprinting ? sprintFacingX : facingX;
    const sprintStripKey: SpriteKey =
      moveDirY < -0.32
        ? 'keeperDiagUp'
        : moveDirY > 0.32
          ? 'keeperDiagDown'
          : 'keeperSprint';
    const currentSprintCount = SPRITE_META[sprintStripKey].frameCount;
    const currentSprintStep = Math.floor(sprintPhase) % currentSprintCount;

    // Spawn soft stone dust puffs shooting directly opposite actual (vx, vy) travel vector
    const globalStepBeat = Math.floor(sprintPhase);
    if (isSprinting && globalStepBeat !== this.lastSprintStep) {
      this.lastSprintStep = globalStepBeat;
      if (globalStepBeat % 2 === 0) {
        const backX = -moveDirX;
        const backY = -moveDirY;
        for (let k = 0; k < 2; k++) {
          this.footDust.push({
            x: p.x + backX * (10 + k * 7) + (Math.random() - 0.5) * 6,
            y: p.y + 10 + backY * (4 + k * 4) + (Math.random() - 0.5) * 4,
            vx: backX * (26 + Math.random() * 20) + (Math.random() - 0.5) * 10,
            vy: backY * (18 + Math.random() * 14) - 8 - Math.random() * 8,
            age: 0,
            life: 0.36 + Math.random() * 0.14,
            size: 3.4 + Math.random() * 2.2,
          });
        }
      }
    }

    // Ground contact shadow (breathes subtly with sprint stride)
    const runBob = isSprinting ? Math.abs(Math.sin(sprintPhase * Math.PI * 0.5)) : 0;
    const shadowScale = 1 - runBob * 0.08 - (isParrying ? 0.05 : 0);
    ctx.fillStyle = 'rgba(8, 10, 16, 0.56)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 23 * shadowScale, 9.6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main Keeper animated directional katana rig:
    // - keeperIdle: crisp rock-solid frame 0 + silky 60 FPS continuous chest breathing & sway (zero shimmer!)
    // - keeperSprint / keeperDiagUp / keeperDiagDown: full 8-direction movement @ 5 FPS
    // - keeper: 4 crisp combat action frames (0:dash, 1:windup, 2:strike, 3:parry)
    ctx.save();
    let offsetX = 0;
    let offsetY = 0;
    let animTilt = 0;
    let animSX = 1 + (p.squashX - 1) * 0.42;
    let animSY = 1 + (p.squashY - 1) * 0.42;
    let activeKey: SpriteKey = 'keeperIdle';
    let activeFrame = 0;
    let spritePivotShiftX = 0;

    if (isDashing) {
      activeKey = 'keeper';
      activeFrame = 0;
      spritePivotShiftX = -5;
      animSX *= 1.07;
      animSY *= 0.94;
      const dLen = Math.hypot(p.dashDirX, p.dashDirY) || 1;
      const dPitch = Math.atan2(p.dashDirY / dLen, Math.max(0.35, Math.abs(p.dashDirX) / dLen));
      animTilt = drawFacingX * (0.04 + dPitch * 0.14);
      offsetY = -2;
    } else if (isParrying) {
      activeKey = 'keeper';
      activeFrame = 3;
      spritePivotShiftX = -5;
      const pp = Math.max(0, p.parryTimer / 0.28);
      animSX *= 1.04;
      animSY *= 1.04;
      offsetY = -2 - Math.sin(pp * Math.PI) * 2.5;
    } else if (p.swing.active) {
      const pose = this.getPlayerSwingPose(p);
      activeKey = 'keeper';
      activeFrame = pose.activeFrame;
      if (pose.returnToIdle) {
        activeKey = 'keeperIdle';
        activeFrame = 0;
      }
      spritePivotShiftX = pose.spritePivotShiftX;
      animTilt = pose.animTilt;
      animSX *= pose.animSX;
      animSY *= pose.animSY;
      offsetX = pose.offsetX;
      offsetY = pose.offsetY;
    } else if (isSprinting) {
      // Crisp 8-direction sprint @ 5 FPS (no blurry ghosting double-images!)
      activeKey = sprintStripKey;
      activeFrame = currentSprintStep;
      const depthScale =
        sprintStripKey === 'keeperDiagUp'
          ? 0.97
          : sprintStripKey === 'keeperDiagDown'
            ? 1.03
            : 1.0;
      const plantPulse = Math.cos(sprintPhase * Math.PI * 2);
      animSX *= depthScale * (1 + plantPulse * 0.015);
      animSY *= depthScale * (1 - plantPulse * 0.015);
      animTilt = drawFacingX * (sprintStripKey === 'keeperSprint' ? 0.04 : 0.025 + moveDirY * 0.04);
      offsetY = -Math.abs(Math.sin(sprintPhase * Math.PI * 0.5)) * 2.4;
    } else {
      // Rock-solid, glitch-free, natural 60 FPS samurai breathing anchored strictly at the feet!
      activeKey = 'keeperIdle';
      activeFrame = 0;
      const breath = Math.sin(this.playerIdleTimer * 2.15);
      const sway = Math.sin(this.playerIdleTimer * 1.08);
      animSX *= 1 - breath * 0.012;
      animSY *= 1 + breath * 0.022;
      animTilt = sway * 0.009;
    }

    if (p.hitFlash > 0) {
      animTilt += -drawFacingX * 0.14 * p.hitFlash;
      offsetX += -drawFacingX * 4 * p.hitFlash;
    }

    // Scale around the grounded feet baseline (p.y + 12) so idle breathing NEVER shifts the feet!
    ctx.translate(p.x + offsetX, p.y + 12 + offsetY);
    const blinkSkip = p.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0;
    if (blinkSkip) ctx.globalAlpha = 0.65;

    ctx.rotate(animTilt);
    ctx.scale(animSX, animSY);
    ctx.translate(drawFacingX * spritePivotShiftX, -12);

    const resolvedKey: SpriteKey | null = this.hasSprite(activeKey)
      ? activeKey
      : this.hasSprite('keeperSprint') && isSprinting
        ? 'keeperSprint'
        : this.hasSprite('keeperIdle')
          ? 'keeperIdle'
          : this.hasSprite('keeper')
            ? 'keeper'
            : null;

    if (resolvedKey) {
      const drawFrame = resolvedKey === activeKey ? activeFrame : 0;
      const drawSize =
        resolvedKey === 'keeperSprint' ||
        resolvedKey === 'keeperDiagUp' ||
        resolvedKey === 'keeperDiagDown'
          ? 142
          : 136;
      const variant = p.hitFlash > 0 ? 'flash' : 'normal';
      const baseAlpha = ctx.globalAlpha;

      this.drawSprite(ctx, resolvedKey, drawSize, 19, drawFacingX, drawFrame, variant);

      if (isParrying && p.hitFlash <= 0) {
        ctx.globalAlpha = baseAlpha * (0.22 + Math.sin(time * 32) * 0.09);
        this.drawSprite(ctx, resolvedKey, drawSize, 19, drawFacingX, drawFrame, 'tint');
        ctx.globalAlpha = baseAlpha;
      }
      ctx.restore();

      // Delicate traveling steel sheen along the idle resting katana blade every ~2.6s
      if (resolvedKey === 'keeperIdle' && !isDashing && !isParrying && !p.swing.active && p.hitFlash <= 0) {
        const cycle = time % 2.6;
        if (cycle < 0.55) {
          const u = cycle / 0.55;
          const sx = p.x + offsetX + drawFacingX * (-2 + u * 26);
          const sy = p.y + offsetY - 17 + u * 16;
          const sa = Math.sin(u * Math.PI);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.globalAlpha = sa * 0.82;
          ctx.fillStyle = '#FFFFFF';
          const r = 5.6 * sa;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(1.5, -1.5);
          ctx.lineTo(r, 0);
          ctx.lineTo(1.5, 1.5);
          ctx.lineTo(0, r);
          ctx.lineTo(-1.5, 1.5);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-1.5, -1.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Crisp steel-and-gold deflection glint positioned directly on the raised katana blade
      if (isParrying) {
        const pp = 1 - Math.max(0, Math.min(1, p.parryTimer / 0.28));
        const gx = p.x + offsetX + drawFacingX * 16;
        const gy = p.y + offsetY - 41;
        const flare = (1 - pp * 0.45) * (0.9 + Math.sin(time * 40) * 0.2);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.globalAlpha = Math.min(1, flare);
        ctx.drawImage(this.glowSprite, -28, -28, 56, 56);
        ctx.rotate(time * 2.2);
        ctx.fillStyle = '#FFFFFF';
        const spike = 15 * flare;
        const waist = 2.6 * flare;
        ctx.beginPath();
        ctx.moveTo(0, -spike);
        ctx.lineTo(waist, -waist);
        ctx.lineTo(spike * 0.85, 0);
        ctx.lineTo(waist, waist);
        ctx.lineTo(0, spike);
        ctx.lineTo(-waist, waist);
        ctx.lineTo(-spike * 0.85, 0);
        ctx.lineTo(-waist, -waist);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Empowered Riposte brass-white flare along the Keeper's blade
      if (p.empoweredStrikeTimer > 0 && !isParrying) {
        const pulse = 0.78 + Math.sin(time * 18) * 0.22;
        const gx = p.x + offsetX + drawFacingX * 14;
        const gy = p.y + offsetY - 30;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.globalAlpha = 0.85 * pulse;
        ctx.drawImage(this.glowSprite, -22, -22, 44, 44);
        ctx.rotate(time * 4.5);
        ctx.fillStyle = '#FFF7D6';
        const spike = 9.5 * pulse;
        const waist = 1.9;
        ctx.beginPath();
        ctx.moveTo(0, -spike);
        ctx.lineTo(waist, -waist);
        ctx.lineTo(spike, 0);
        ctx.lineTo(waist, waist);
        ctx.lineTo(0, spike);
        ctx.lineTo(-waist, waist);
        ctx.lineTo(-spike, 0);
        ctx.lineTo(-waist, -waist);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    // Fallback procedural Keeper silhouette while image loads
    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#1E2A3F';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, 9);
    ctx.quadraticCurveTo(-18, -10, 0, -18);
    ctx.quadraticCurveTo(18, -10, 16, 9);
    ctx.quadraticCurveTo(0, 15, -16, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 212, 122, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, 7.5);
    ctx.quadraticCurveTo(0, 12.5, 12, 7.5);
    ctx.stroke();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : PALETTE.ivory;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -11, 13.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#DFBE82';
    ctx.beginPath();
    ctx.ellipse(0, -18, 21, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 245, 212, 0.28)';
    ctx.beginPath();
    ctx.ellipse(4, -20.5, 12, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(110, 74, 30, 0.52)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(Math.cos(a) * 19, -18 + Math.sin(a) * 10.5);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.cinnabar;
    ctx.beginPath();
    ctx.arc(0, -21, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Shared kinematics for Keeper swing frames so drawPlayer and drawSwingArc stay
   * locked to the exact same sprite pivot, lunge offset, tilt, and blade pose.
   */
  private getPlayerSwingPose(p: Player): {
    facingX: 1 | -1;
    activeFrame: number;
    returnToIdle: boolean;
    spritePivotShiftX: number;
    offsetX: number;
    offsetY: number;
    animTilt: number;
    animSX: number;
    animSY: number;
    rawProg: number;
    whip: number;
    heavyBoost: number;
  } {
    const s = p.swing;
    const facingX: 1 | -1 = Math.cos(s.angle) < 0 ? -1 : 1;
    const rawProg = Math.max(0, Math.min(1, 1 - s.timer / Math.max(0.001, s.duration)));
    const heavyBoost = s.comboStep === 3 ? 1.28 : s.isDashStrike ? 1.22 : 1.0;
    const isRising = !s.isDashStrike && s.comboStep === 2;

    if (s.phase === 'windup') {
      const frame = s.isDashStrike ? 0 : 1;
      const shiftX = s.isDashStrike ? -6 : -7;
      const tilt = s.isDashStrike
        ? facingX * 0.08 * rawProg
        : isRising
          ? facingX * 0.09 * rawProg
          : -facingX * 0.07 * rawProg;
      return {
        facingX,
        activeFrame: frame,
        returnToIdle: false,
        spritePivotShiftX: shiftX,
        offsetX: -Math.cos(s.angle) * 6 * rawProg * heavyBoost,
        offsetY: -Math.sin(s.angle) * 2 * rawProg * heavyBoost + (isRising ? 3 * rawProg : 0),
        animTilt: tilt,
        animSX: 1,
        animSY: 1,
        rawProg,
        whip: 0,
        heavyBoost,
      };
    }

    if (s.phase === 'active') {
      const whip = 1 - Math.pow(1 - rawProg, 2.7);
      const tilt = isRising
        ? -facingX * 0.08 * Math.sin(rawProg * Math.PI)
        : facingX * 0.07 * Math.sin(rawProg * Math.PI);
      return {
        facingX,
        activeFrame: 2,
        returnToIdle: false,
        spritePivotShiftX: 16,
        offsetX: Math.cos(s.angle) * 14 * whip * heavyBoost,
        offsetY: Math.sin(s.angle) * 5 * whip * heavyBoost + (isRising ? -4 * whip : 2 * whip),
        animTilt: tilt,
        animSX: 1 + (1 - whip) * 0.08,
        animSY: 1 - (1 - whip) * 0.05,
        rawProg,
        whip,
        heavyBoost,
      };
    }

    // Recovery: hold extended frame 2 while the slash tail completes, then settle to idle
    if (rawProg < 0.62) {
      const ease = 1 - rawProg;
      return {
        facingX,
        activeFrame: 2,
        returnToIdle: false,
        spritePivotShiftX: 16 * (1 - rawProg * 0.35),
        offsetX: Math.cos(s.angle) * 9 * ease * heavyBoost,
        offsetY: Math.sin(s.angle) * 3 * ease * heavyBoost,
        animTilt: 0,
        animSX: 1,
        animSY: 1,
        rawProg,
        whip: 1,
        heavyBoost,
      };
    }

    const ease = 1 - rawProg;
    return {
      facingX,
      activeFrame: 0,
      returnToIdle: true,
      spritePivotShiftX: 0,
      offsetX: Math.cos(s.angle) * 4 * ease,
      offsetY: 0,
      animTilt: 0,
      animSX: 1,
      animSY: 1,
      rawProg,
      whip: 1,
      heavyBoost,
    };
  }

  private drawSwingArc(
    ctx: CanvasRenderingContext2D,
    p: Player,
    time: number,
    censerId: CenserId = 'pilgrim'
  ): void {
    const censer = CENSER_CATALOG[censerId];
    const s = p.swing;
    const pose = this.getPlayerSwingPose(p);
    const { facingX, rawProg, whip } = pose;
    const isFinisher = s.comboStep === 3;
    const isDash = s.isDashStrike;
    const isRising = !isDash && s.comboStep === 2;

    // Sprite origin in world space matching drawPlayer exactly
    const spriteOriginX = p.x + pose.offsetX + facingX * pose.spritePivotShiftX;
    const spriteOriginY = p.y + pose.offsetY;

    // 1. ANTICIPATION GLINT locked onto the exact steel blade of the current windup sprite frame
    if (s.phase === 'windup') {
      const charge = rawProg;
      // Frame 0 (dash draw): trailing horizontal blade behind back; Frame 1 (overhead): raised blade above hat
      const gx = spriteOriginX + (isDash ? -facingX * 44 : isRising ? facingX * 26 : facingX * 14);
      const gy = spriteOriginY + (isDash ? -44 : isRising ? -26 : -76);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.globalAlpha = 0.42 + charge * 0.58;
      ctx.drawImage(this.glowSprite, -22, -22, 44, 44);

      // Tight inward-curling tension arc matching the blade's upcoming travel direction
      ctx.strokeStyle = isFinisher ? PALETTE.cinnabarBright : censer.swingMidColor;
      ctx.lineWidth = isFinisher ? 2.5 : 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const tensionDir = isRising ? -facingX : facingX;
      const startA = isDash
        ? facingX > 0 ? Math.PI - 0.6 : 0.6
        : isRising
          ? facingX > 0 ? 0.8 : Math.PI - 0.8
          : facingX > 0 ? -2.2 : -0.94;
      ctx.arc(0, 0, 10 + (1 - charge) * 9, startA, startA + tensionDir * 1.15, tensionDir < 0);
      ctx.stroke();

      // Crisp star glint directly on the raised/coiled katana blade steel
      ctx.rotate(time * 4.2 + charge * 1.6);
      ctx.fillStyle = '#FFFFFF';
      const spike = (isFinisher ? 13 : 9) * (0.45 + charge * 0.75);
      const waist = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -spike);
      ctx.lineTo(waist, -waist);
      ctx.lineTo(spike * 0.85, 0);
      ctx.lineTo(waist, waist);
      ctx.lineTo(0, spike);
      ctx.lineTo(-waist, waist);
      ctx.lineTo(-spike * 0.85, 0);
      ctx.lineTo(-waist, -waist);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // 2. Active & Recovery sweep anchored strictly to the Keeper's lunging shoulder & extended katana
    // Fade out cleanly while frame 2 is still held (before returning to idle at recovery 0.62)
    const recFade = s.phase === 'recovery' ? Math.max(0, 1 - rawProg / 0.66) : 1;
    if (recFade <= 0.03) return;

    // Anchor shoulder root inside the lunging sprite transform, blending smoothly toward torso center on up/down aims
    const vertMix = Math.min(1, Math.abs(Math.sin(s.angle)) * 1.15);
    const shoulderX = spriteOriginX - facingX * (10 * (1 - vertMix));
    const shoulderY = spriteOriginY - (44 * (1 - vertMix) + 34 * vertMix);

    // Outer radius frames frame 2's extended blade tip (~74px from shoulder) without floating detached
    const baseOuterR = Math.max(76, Math.min(s.range + (isFinisher ? 8 : isDash ? 6 : -4), isFinisher ? 110 : 94));
    const outerR = baseOuterR * (1 - vertMix * 0.14);
    const maxRibbon = isFinisher ? 38 : isDash ? 28 : 30;

    // Sweep angles in facing-normalized local space (0 = forward along aim, negative = ABOVE/overhead, positive = BELOW/low)
    let startLocal: number;
    let endLocal: number;
    let scaleY: number;
    if (isDash) {
      startLocal = -0.34;
      endLocal = 0.44;
      scaleY = 0.62;
    } else if (isRising) {
      startLocal = 0.98;
      endLocal = -1.24;
      scaleY = 0.74;
    } else if (isFinisher) {
      startLocal = -1.66;
      endLocal = 0.88;
      scaleY = 0.76;
    } else {
      startLocal = -1.42;
      endLocal = 0.66;
      scaleY = 0.72;
    }

    // Immediately bridge from windup blade position onto frame 2's extended katana on the very first active frame
    const headFrac = s.phase === 'active'
      ? Math.min(1, 0.64 + 0.36 * whip)
      : 1 + rawProg * 0.04;
    const headLocal = startLocal + (endLocal - startLocal) * headFrac;
    const tailFrac = s.phase === 'active'
      ? Math.max(0, (whip - 0.16) * 0.46)
      : 0.3 + (rawProg / 0.66) * 0.66;
    const tailLocal = startLocal + (endLocal - startLocal) * Math.min(headFrac - 0.12, tailFrac);

    if (Math.abs(headLocal - tailLocal) < 0.06) return;

    const steps = 28;
    const isEmpowered = Boolean(s.isEmpowered);
    const outerColor = isEmpowered
      ? '#FFD76A'
      : isFinisher
        ? PALETTE.cinnabarBright
        : isDash
          ? censer.accentHex
          : censer.swingColor;
    const midColor = isEmpowered
      ? '#FFF7D6'
      : isFinisher
        ? '#FFC970'
        : censer.swingMidColor;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);

    // Subtle expanding impact shockwave ring centered on the extended blade on 3rd-hit heavy finisher
    if (isFinisher && s.phase === 'active') {
      ctx.save();
      ctx.translate(Math.cos(s.angle) * 26, Math.sin(s.angle) * 16);
      ctx.globalAlpha = (1 - rawProg) * 0.42;
      ctx.strokeStyle = PALETTE.cinnabarBright;
      ctx.lineWidth = 4 * (1 - rawProg * 0.55);
      ctx.scale(1, 0.72);
      ctx.beginPath();
      ctx.arc(0, 0, 24 + whip * outerR * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rotate along aim vector and mirror vertically when facing left so overhead stays ABOVE on both sides!
    ctx.rotate(s.angle);
    ctx.scale(1, facingX * scaleY);

    // Tapered crescent ribbon following the actual radial arm-and-katana arc
    const traceCrescent = (rOut: number, widthPeak: number, innerBias = 1.0) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = tailLocal + (headLocal - tailLocal) * t;
        const reachMod = 0.88 + 0.12 * Math.cos(a * 0.85);
        const r = rOut * reachMod;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const a = tailLocal + (headLocal - tailLocal) * t;
        const reachMod = 0.88 + 0.12 * Math.cos(a * 0.85);
        const r = rOut * reachMod;
        const belly = Math.pow(t, 0.62) * Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.94);
        const ri = Math.max(24, r - widthPeak * innerBias * belly);
        ctx.lineTo(Math.cos(a) * ri, Math.sin(a) * ri);
      }
      ctx.closePath();
    };

    // Layer 1: Wide outer amber/cinnabar slash aura erupting from the swing path
    ctx.globalAlpha = recFade * (isFinisher ? 0.86 : 0.72);
    traceCrescent(outerR + 3, maxRibbon * 1.18, 1.05);
    ctx.fillStyle = outerColor;
    ctx.fill();

    // Layer 2: Luminous inner sweep wrapping tightly over the katana blade path
    ctx.globalAlpha = recFade * 0.88;
    traceCrescent(outerR + 1, maxRibbon * 0.72, 0.92);
    ctx.fillStyle = midColor;
    ctx.fill();

    // Layer 3: Blazing honed ivory-white crescent cutting edge
    ctx.globalAlpha = recFade * 0.96;
    traceCrescent(outerR, maxRibbon * 0.34, 0.86);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Layer 4: Crisp calligraphic speed arcs & outer steel rim tracing the exact crescent curve
    const traceArcLine = (rBase: number, aStart: number, aEnd: number) => {
      const segs = 20;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const a = aStart + (aEnd - aStart) * (i / segs);
        const r = rBase * (0.88 + 0.12 * Math.cos(a * 0.85));
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      const rLine = outerR * (0.76 + k * 0.14);
      const a0 = tailLocal + (headLocal - tailLocal) * (0.12 + k * 0.18);
      ctx.strokeStyle = k === 1 ? '#FFFFFF' : midColor;
      ctx.lineWidth = k === 1 ? 2.6 : 1.7;
      ctx.globalAlpha = recFade * (k === 1 ? 0.94 : 0.6);
      traceArcLine(rLine, a0, headLocal);
    }
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = isFinisher ? 2.2 : 1.5;
    ctx.globalAlpha = recFade * 0.84;
    traceArcLine(outerR + 3, tailLocal + (headLocal - tailLocal) * 0.24, headLocal);

    ctx.restore();

    // Layer 5: Crisp glint spark directly at the leading cutting tip of the swing arc
    if (s.phase === 'active') {
      const reachMod = 0.88 + 0.12 * Math.cos(headLocal * 0.85);
      const rTip = outerR * reachMod;
      const lx = Math.cos(headLocal) * rTip;
      const ly = Math.sin(headLocal) * rTip * facingX * scaleY;
      const tx = shoulderX + Math.cos(s.angle) * lx - Math.sin(s.angle) * ly;
      const ty = shoulderY + Math.sin(s.angle) * lx + Math.cos(s.angle) * ly;

      ctx.save();
      ctx.translate(tx, ty);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.96;
      const sp = isFinisher ? 13 : 9.5;
      ctx.beginPath();
      ctx.moveTo(0, -sp);
      ctx.lineTo(2.4, -2.4);
      ctx.lineTo(sp, 0);
      ctx.lineTo(2.4, 2.4);
      ctx.lineTo(0, sp);
      ctx.lineTo(-2.4, 2.4);
      ctx.lineTo(-sp, 0);
      ctx.lineTo(-2.4, -2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    const baseAlpha = e.state === 'ko' ? Math.max(0, e.koTimer / 0.35) : 1;
    const stateDur = Math.max(0.001, e.stateDuration || 0.5);
    const stateProg = Math.max(0, Math.min(1, 1 - e.stateTimer / stateDur));
    const speed = Math.hypot(e.vx, e.vy);
    const flash = e.hitFlash > 0;
    const facingX: 1 | -1 = Math.cos(e.angle) < 0 ? -1 : 1;

    if (e.state === 'ko') {
      const t = baseAlpha;
      ctx.globalAlpha = t;
      ctx.rotate(e.koAngle * (1 - t) * 1.1);
      ctx.scale(1 + (1 - t) * 0.25, t * 0.9 + 0.1);
    }

    // Spawn elastic emerge & summoning sigil (Eclipse Warden uses dedicated 4-stage arrival sequence)
    let spawnScale = 1;
    let spawnLift = 0;
    let bossSpawnHidden = false;
    let bossShadowScale = 1;
    if (e.state === 'spawn') {
      if (e.kind === 'warden') {
        const elapsed = Math.max(0, e.stateDuration - e.stateTimer);
        const chargeEnd = 0.85;
        const landAt = 1.28;

        // Vertical crimson-gold eclipse pillar beam plunging onto the sealing circle
        const beamAlpha =
          elapsed < chargeEnd
            ? (elapsed / chargeEnd) * 0.58
            : elapsed < landAt
              ? 0.65 + ((elapsed - chargeEnd) / (landAt - chargeEnd)) * 0.3
              : Math.max(0, 1 - (elapsed - landAt) / 0.48) * 0.72;
        if (beamAlpha > 0.01) {
          ctx.save();
          const bw = elapsed < landAt ? 68 - Math.min(1, elapsed / landAt) * 20 : 68 + (elapsed - landAt) * 110;
          const bg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
          bg.addColorStop(0, 'rgba(217, 78, 59, 0)');
          bg.addColorStop(0.5, `rgba(255, 206, 132, ${(beamAlpha * 0.68).toFixed(3)})`);
          bg.addColorStop(1, 'rgba(217, 78, 59, 0)');
          ctx.fillStyle = bg;
          ctx.fillRect(-bw * 0.5, -520, bw, 536);

          const coreW = Math.max(4, bw * 0.22);
          ctx.fillStyle = `rgba(255, 240, 206, ${(beamAlpha * 0.52).toFixed(3)})`;
          ctx.fillRect(-coreW * 0.5, -520, coreW, 536);
          ctx.restore();
        }

        // Double counter-rotating sealing circles flat on courtyard flagstones
        const sealFade = elapsed < landAt ? 1 : Math.max(0, 1 - (elapsed - landAt) / 0.55);
        if (sealFade > 0.01) {
          const chargeT = Math.min(1, elapsed / chargeEnd);
          ctx.save();
          ctx.translate(0, 14);
          ctx.scale(1, 0.56);
          ctx.globalAlpha = (0.3 + chargeT * 0.65) * sealFade;

          // Outer cinnabar ward ring
          ctx.save();
          ctx.rotate(time * 2.2);
          ctx.strokeStyle = PALETTE.cinnabarBright;
          ctx.lineWidth = 4;
          ctx.setLineDash([18, 12]);
          ctx.beginPath();
          ctx.arc(0, 0, 88 + (1 - chargeT) * 28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Inner brass contracting lock ring
          const lockT = Math.min(1, elapsed / landAt);
          ctx.save();
          ctx.rotate(-time * 3.8);
          ctx.strokeStyle = PALETTE.brassBright;
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, 68 * (1.28 - lockT * 0.35), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Faint core ember disc
          ctx.fillStyle = `rgba(242, 115, 91, ${(0.08 + chargeT * 0.16) * sealFade})`;
          ctx.beginPath();
          ctx.arc(0, 0, 64 * Math.min(1, chargeT * 1.15), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (elapsed < chargeEnd) {
          bossSpawnHidden = true;
          bossShadowScale = 0.18 + (elapsed / chargeEnd) * 0.25;
        } else if (elapsed < landAt) {
          const pt = (elapsed - chargeEnd) / (landAt - chargeEnd);
          spawnLift = (1 - pt * pt) * 460;
          bossShadowScale = 0.3 + pt * 0.7;
          spawnScale = 0.94 + pt * 0.06;
        } else {
          spawnLift = 0;
          bossShadowScale = 1;
          spawnScale = 1;
        }
      } else {
        const sp = Math.max(0, Math.min(1, 1 - e.stateTimer / 0.48));
        spawnScale = 0.35 + Math.sin(sp * Math.PI * 0.65) * 0.72;
        spawnLift = (1 - sp) * 26;
        ctx.save();
        ctx.strokeStyle = PALETTE.brassBright;
        ctx.globalAlpha = (1 - sp * 0.6) * 0.75;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.rotate(time * 3);
        ctx.beginPath();
        ctx.arc(0, 6, e.radius * (1.2 + (1 - sp) * 0.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Special parabolic sky-arc for Eclipse Warden Pattern 2 (Crashing Leap Slam)
    let leapDX = 0;
    let leapDY = 0;
    let leapLift = 0;
    let leapShadowScale = 1;
    if (e.kind === 'warden' && e.bossPattern === 2 && e.state === 'windup') {
      if (stateProg > 0.28) {
        const lt = (stateProg - 0.28) / 0.72;
        const smooth = lt * lt * (3 - 2 * lt);
        leapDX = (e.targetX - e.leapStartX) * smooth;
        leapDY = (e.targetY - e.leapStartY) * smooth;
        leapLift = Math.sin(lt * Math.PI) * 165;
        leapShadowScale = 0.55 + (1 - Math.sin(lt * Math.PI)) * 0.45;
      }
      // Telegraph ring at the landing spot so the leap feels cinematic & fair
      const tx = e.targetX - e.x;
      const ty = e.targetY - e.y;
      ctx.save();
      ctx.strokeStyle = PALETTE.cinnabarBright;
      ctx.globalAlpha = 0.35 + stateProg * 0.5;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(tx, ty + 8, 106, 62, 0, 0, Math.PI * 2);
      ctx.stroke();
      const innerT = Math.max(0.15, stateProg);
      ctx.fillStyle = `rgba(242, 115, 91, ${0.08 + stateProg * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(tx, ty + 8, 106 * innerT, 62 * innerT, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cursed Elite aura ring on floor beneath elite enemies
    if (e.elite && e.kind !== 'warden' && e.state !== 'ko') {
      ctx.save();
      ctx.translate(leapDX, leapDY + e.radius * 0.42);
      ctx.scale(1, 0.52);
      ctx.rotate(-time * 2.1);
      ctx.strokeStyle = 'rgba(200, 100, 255, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#F8D47A';
      for (let d = 0; d < 2; d++) {
        const a = d * Math.PI;
        const dx = Math.cos(a) * (e.radius + 14);
        const dy = Math.sin(a) * (e.radius + 14);
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Contact shadow on courtyard floor
    ctx.fillStyle = 'rgba(8, 10, 16, 0.56)';
    ctx.beginPath();
    ctx.ellipse(
      leapDX,
      leapDY + e.radius * 0.54,
      e.radius * 1.04 * leapShadowScale * spawnScale * bossShadowScale,
      e.radius * 0.48 * leapShadowScale * spawnScale * bossShadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Move local origin to visual entity body position (includes leap travel & height!)
    ctx.translate(leapDX, leapDY - leapLift - spawnLift);
    if (e.elite && e.kind !== 'warden') {
      ctx.scale(1.08, 1.08);
    }
    const variant: 'normal' | 'flash' | 'tint' = flash ? 'flash' : 'normal';

    if (e.kind === 'wisp') {
      const hover = Math.sin(e.bobPhase + time * 6.0) * 5.2;
      const breathe = Math.sin(e.bobPhase + time * 4.4);
      let sx = (1 - breathe * 0.05) * spawnScale;
      let sy = (1 + breathe * 0.06) * spawnScale;
      let tilt = Math.max(-0.22, Math.min(0.22, (e.vx / 180) * 0.16));
      let jx = 0;
      let jy = hover;

      let wispFrame = Math.floor(time * 4.5 + e.bobPhase * 2) % 2; // 0/1 alternating hover
      if (e.state === 'windup') {
        wispFrame = 2; // flaring wide eyes & bristling soot horns!
        jx = Math.sin(time * 65 + e.id) * 2.8;
        jy += -Math.sin(stateProg * Math.PI * 0.5) * 6;
      } else if (e.state === 'attack') {
        wispFrame = 3; // full flaming comet mask lunge!
        ctx.save();
        ctx.globalAlpha = baseAlpha * 0.38;
        ctx.translate(-Math.cos(e.angle) * 16, hover - Math.sin(e.angle) * 10);
        if (this.hasSprite('wisp')) this.drawSprite(ctx, 'wisp', 72, 16, facingX, 3, 'tint');
        ctx.restore();
        sx *= 1.06;
        sy *= 0.96;
        tilt = Math.max(-0.22, Math.min(0.22, Math.cos(e.angle) * 0.18));
      } else if (e.state === 'recover') {
        wispFrame = 1;
      }

      ctx.globalAlpha = baseAlpha * (e.state === 'windup' ? 0.96 : e.state === 'attack' ? 0.9 : 0.64);
      ctx.drawImage(this.redGlowSprite, -38, -42 + jy, 76, 76);
      ctx.globalAlpha = baseAlpha;

      ctx.save();
      ctx.translate(jx, jy);
      ctx.rotate(tilt);
      ctx.scale(sx, sy);
      if (this.hasSprite('wisp')) {
        this.drawSprite(ctx, 'wisp', 72, 16, facingX, wispFrame, variant);
      } else {
        const tailSway = Math.sin(time * 9 + e.bobPhase) * 4;
        ctx.fillStyle = PALETTE.cinnabarDeep;
        ctx.beginPath();
        ctx.moveTo(-4, 10);
        ctx.lineTo(4, 10);
        ctx.lineTo(tailSway, 21);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = flash ? '#FFFFFF' : '#252B3C';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -4, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = flash ? '#FFFFFF' : e.state === 'windup' ? '#FFB07A' : PALETTE.cinnabar;
        ctx.beginPath();
        ctx.ellipse(0, -4, 7.5, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFF5D6';
        ctx.fillRect(-6, -7.5, 3.8, 3.2);
        ctx.fillRect(2.2, -7.5, 3.8, 3.2);
      }
      ctx.restore();
    } else if (e.kind === 'archer') {
      let archerFrame = 0; // 0:idle, 1:stride, 2:draw, 3:recoil
      let ox = 0;
      let oy = 0;
      let sx = spawnScale;
      let sy = spawnScale;
      let tilt = 0;

      if (e.state === 'move') {
        archerFrame = speed > 15 ? Math.floor(time * 6.5 + e.bobPhase * 2) % 2 : 0;
        oy = archerFrame === 1 ? -2.8 : 0;
      } else if (e.state === 'windup') {
        archerFrame = 2; // full taut bow draw with glowing arrow baked right in!
        ox = -Math.cos(e.angle) * (2 + stateProg * 3);
      } else if (e.state === 'recover') {
        archerFrame = stateProg < 0.45 ? 3 : 0; // crisp recoil snapback pose!
        const recoil = Math.max(0, 1 - stateProg * 2.2);
        ox = -Math.cos(e.angle) * 5 * recoil;
      }

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(tilt);
      ctx.scale(sx, sy);
      if (this.hasSprite('archer')) {
        this.drawSprite(ctx, 'archer', 90, 16, facingX, archerFrame, variant);
      } else {
        ctx.fillStyle = '#755832';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        ctx.fillRect(-16, -20, 6, 16);
        ctx.strokeRect(-16, -20, 6, 16);

        ctx.fillStyle = flash ? '#FFFFFF' : '#24344B';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-14, 11);
        ctx.lineTo(-10, -16);
        ctx.lineTo(10, -16);
        ctx.lineTo(14, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = flash ? '#FFFFFF' : '#E6DCC8';
        ctx.beginPath();
        ctx.ellipse(0, -17, 10.5, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = PALETTE.cinnabar;
        ctx.fillRect(-6.5, -19.5, 13, 3.2);
      }
      ctx.restore();

      // Subtle aiming sightline spark matching drawn arrow tip
      if (e.state === 'windup') {
        const ax = Math.cos(e.angle) * 32;
        const ay = -18 + Math.sin(e.angle) * 14;
        ctx.globalAlpha = baseAlpha * (0.4 + stateProg * 0.5);
        ctx.drawImage(this.glowSprite, ax - 18, ay - 18, 36, 36);
        ctx.strokeStyle = PALETTE.brassBright;
        ctx.lineWidth = 1.4 + stateProg;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + Math.cos(e.angle) * (42 + (1 - stateProg) * 48), ay + Math.sin(e.angle) * (42 + (1 - stateProg) * 48));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = baseAlpha;
      }
    } else if (e.kind === 'ram') {
      let ramFrame = 0; // 0:walkA, 1:walkB, 2:windup crouch, 3:gallop charge!
      let ox = 0;
      let oy = 0;
      let sx = spawnScale;
      let sy = spawnScale;
      let tilt = 0;

      if (e.state === 'move') {
        ramFrame = speed > 15 ? Math.floor(time * 5.2 + e.bobPhase * 2) % 2 : 0;
        oy = ramFrame === 1 ? -2.5 : 0;
      } else if (e.state === 'windup') {
        ramFrame = 2; // low pawing horns-down brace!
        ox = Math.sin(time * 58 + e.id) * (1.5 + stateProg * 2.5);
        oy = 2;
        ctx.globalAlpha = baseAlpha * (0.55 + stateProg * 0.4);
        ctx.drawImage(this.glowSprite, -56, -54, 112, 112);
        ctx.globalAlpha = baseAlpha;
      } else if (e.state === 'attack') {
        ramFrame = 3; // full blazing molten-horn gallop charge!
        ctx.save();
        ctx.globalAlpha = baseAlpha * 0.34;
        ctx.translate(-Math.cos(e.angle) * 22, -Math.sin(e.angle) * 12);
        if (this.hasSprite('ram')) this.drawSprite(ctx, 'ram', 112, 21, facingX, 3, 'tint');
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = PALETTE.telegraphOchre;
        ctx.lineCap = 'round';
        ctx.globalAlpha = baseAlpha * 0.65;
        for (let k = -1; k <= 1; k++) {
          ctx.lineWidth = k === 0 ? 3 : 2;
          const bAngle = e.angle + Math.PI;
          const px = -Math.sin(bAngle) * k * 14;
          const py = Math.cos(bAngle) * k * 10;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(bAngle) * 28, -10 + py + Math.sin(bAngle) * 16);
          ctx.lineTo(px + Math.cos(bAngle) * 62, -10 + py + Math.sin(bAngle) * 38);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.state === 'stunned') {
        ramFrame = 2;
        tilt = Math.sin(time * 9) * 0.14;
        oy = 2;
      } else if (e.state === 'recover') {
        ramFrame = 0;
      }

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(tilt);
      ctx.scale(sx, sy);
      if (this.hasSprite('ram')) {
        this.drawSprite(ctx, 'ram', 112, 21, facingX, ramFrame, variant);
      } else {
        ctx.fillStyle = flash ? '#FFFFFF' : '#3A2B2A';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 3;
        this.roundRect(ctx, -25, -18, 50, 33, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = flash ? '#FFFFFF' : PALETTE.brassDeep;
        this.roundRect(ctx, -19, -21, 38, 17, 6);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = e.state === 'windup' ? PALETTE.telegraphOchre : '#E6DCC8';
        ctx.lineWidth = 5.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, -8);
        ctx.quadraticCurveTo(-31, -18, -23, -30);
        ctx.moveTo(14, -8);
        ctx.quadraticCurveTo(31, -18, 23, -30);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.brassBright;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 6, 4.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = e.state === 'stunned' ? PALETTE.jadeBright : PALETTE.amberGlow;
        ctx.fillRect(-10, -4, 5.5, 4.2);
        ctx.fillRect(4.5, -4, 5.5, 4.2);
      }
      ctx.restore();

      if (e.state === 'stunned') {
        for (let i = 0; i < 3; i++) {
          const sa = time * 6.5 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = PALETTE.brassBright;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * 28, -56 + Math.sin(sa) * 7, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (e.kind === 'snuffer') {
      let snufferFrame = 0; // 0:creepA, 1:creepB, 2:bell raise, 3:bell snuff slam!
      const hover = Math.sin(time * 6.5 + e.bobPhase) * 2.5;
      let sx = spawnScale;
      let sy = spawnScale;

      if (e.state === 'move') {
        snufferFrame = speed > 12 ? Math.floor(time * 5.2 + e.bobPhase * 2) % 2 : 0;
      } else if (e.state === 'windup') {
        snufferFrame = 2; // raise brass bell overhead!
      } else if (e.state === 'attack') {
        // Real animated bell-raise & snuff-slam cycle with jade miasma waves!
        snufferFrame = Math.floor(time * 4.4) % 2 === 0 ? 2 : 3;
        const p1 = (time * 1.6) % 1;
        const p2 = (time * 1.6 + 0.5) % 1;
        for (const p of [p1, p2]) {
          ctx.save();
          ctx.strokeStyle = PALETTE.jadeBright;
          ctx.globalAlpha = baseAlpha * (1 - p) * 0.55;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, -14, 18 + p * 40, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(0, hover);
      ctx.scale(sx, sy);
      if (this.hasSprite('snuffer')) {
        this.drawSprite(ctx, 'snuffer', 92, 16, facingX, snufferFrame, variant);
      } else {
        ctx.fillStyle = flash ? '#FFFFFF' : '#2C5951';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.quadraticCurveTo(19, -8, 17, 11);
        ctx.lineTo(6, 5);
        ctx.lineTo(0, 13);
        ctx.lineTo(-6, 5);
        ctx.lineTo(-17, 11);
        ctx.quadraticCurveTo(-19, -8, 0, -25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = flash ? '#FFFFFF' : PALETTE.jadeBright;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(6.5, -6.5);
        ctx.lineTo(0, 2);
        ctx.lineTo(-6.5, -6.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (e.kind === 'warden') {
      if (bossSpawnHidden) {
        ctx.restore();
        return;
      }

      const enrage = e.bossPhase === 2;
      const coreKey: SpriteKey = enrage && this.hasSprite('wardenP2') ? 'wardenP2' : 'warden';
      const diagUpKey: SpriteKey = enrage && this.hasSprite('wardenP2DiagUp') ? 'wardenP2DiagUp' : 'wardenDiagUp';
      const diagDownKey: SpriteKey = enrage && this.hasSprite('wardenP2DiagDown') ? 'wardenP2DiagDown' : 'wardenDiagDown';
      const bossDrawSize = enrage ? 216 : 206;

      let activeKey: SpriteKey = coreKey;
      let renderFacingX: 1 | -1 = facingX;
      let ox = 0;
      let oy = 0;
      let sx = spawnScale;
      let sy = spawnScale;
      let tilt = 0;
      let haloScale = 1;
      let wardenFrame = 0; // 0:idle, 1/2:march, 3:volley cast, 4:cleave wind, 5:cleave hit, 6:leap air, 7:slam impact
      let showAfterimage = false;
      let afterimageOX = 0;
      let afterimageOY = 0;
      let afterimageAlpha = 0.36;
      let arrivalGlint = 0;
      let evolveFlashAlpha = 0;
      let evolveBeamAlpha = 0;

      if (e.state === 'spawn') {
        const elapsed = Math.max(0, e.stateDuration - e.stateTimer);
        if (elapsed < 1.28) {
          wardenFrame = 6;
          haloScale = 0.42;
          showAfterimage = true;
          afterimageOX = 0;
          afterimageOY = -34;
          afterimageAlpha = 0.34;
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 224, 166, 0.55)';
          ctx.lineWidth = 2.4;
          for (const lx of [-44, -22, 24, 48]) {
            ctx.beginPath();
            ctx.moveTo(lx, -140);
            ctx.lineTo(lx, -24);
            ctx.stroke();
          }
          ctx.restore();
        } else if (elapsed < 1.82) {
          const impactAge = elapsed - 1.28;
          const sq = Math.exp(-impactAge * 10);
          wardenFrame = 7;
          sx *= 1 + sq * 0.14;
          sy *= 1 - sq * 0.12;
          haloScale = 0.35 + Math.min(1, impactAge / 0.28) * 0.35;
        } else {
          const rt = Math.min(1, (elapsed - 1.82) / 0.38);
          const easeOut = 1 - (1 - rt) * (1 - rt);
          wardenFrame = rt < 0.32 ? 7 : 0;
          sx *= 1 + (1 - easeOut) * 0.04;
          sy *= 1 - (1 - easeOut) * 0.04;
          haloScale = Math.min(1.06, 0.7 + easeOut * 0.36);
          if (rt > 0.42 && rt < 0.88) {
            arrivalGlint = Math.sin(((rt - 0.42) / 0.46) * Math.PI);
          }
        }
      } else if (e.state === 'evolve') {
        const elapsed = Math.max(0, e.stateDuration - e.stateTimer);
        if (elapsed < 0.72) {
          // Stage 1: Kneeling armor-crack charge with trembling & converging molten pillar!
          const ct = elapsed / 0.72;
          wardenFrame = 7;
          activeKey = 'warden';
          ox = Math.sin(time * 58) * (1.8 + ct * 3.8);
          oy = 4 * ct;
          sx *= 1 + ct * 0.06;
          sy *= 1 - ct * 0.06;
          haloScale = 1 - ct * 0.35;
          evolveBeamAlpha = ct * 0.68;
          evolveFlashAlpha = ct > 0.78 ? Math.pow((ct - 0.78) / 0.22, 1.4) * 0.96 : 0;
          // Contracting molten ground seal
          ctx.save();
          ctx.translate(0, 14);
          ctx.scale(1, 0.56);
          ctx.rotate(time * 4.5);
          ctx.strokeStyle = `rgba(255, 110, 68, ${(0.35 + ct * 0.65).toFixed(3)})`;
          ctx.lineWidth = 4;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, 116 - ct * 42, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (elapsed < 1.38) {
          // Stage 2: Eruption! Blinding vertical pillar + awakened levitating Phase II ascension!
          const at = (elapsed - 0.72) / 0.66;
          const easeOut = 1 - (1 - at) * (1 - at);
          wardenFrame = 3;
          activeKey = coreKey;
          oy = -Math.sin(at * Math.PI) * 38;
          sx *= 1 + (1 - easeOut) * 0.14;
          sy *= 1 + (1 - easeOut) * 0.14;
          haloScale = 0.5 + easeOut * 0.68;
          evolveBeamAlpha = Math.max(0, 1 - at * 1.15) * 0.92;
          evolveFlashAlpha = at < 0.08 ? 0.95 * (1 - at / 0.08) : 0;
          arrivalGlint = at > 0.3 ? Math.sin(((at - 0.3) / 0.7) * Math.PI) : 0;
        } else {
          // Stage 3: Touching down crisply into evolved Phase II imposing guard!
          const rt = Math.min(1, (elapsed - 1.38) / 0.47);
          const easeOut = 1 - (1 - rt) * (1 - rt);
          wardenFrame = 0;
          activeKey = coreKey;
          sx *= 1 + (1 - easeOut) * 0.05;
          sy *= 1 - (1 - easeOut) * 0.05;
          haloScale = 1.16 - easeOut * 0.12;
          arrivalGlint = Math.sin(rt * Math.PI) * 0.9;
        }

        // Dramatic vertical blood-gold evolution column erupting skyward
        if (evolveBeamAlpha > 0.02) {
          ctx.save();
          const bw = elapsed < 0.72 ? 52 : 96 + (elapsed - 0.72) * 140;
          const bg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
          bg.addColorStop(0, 'rgba(217, 78, 59, 0)');
          bg.addColorStop(0.5, `rgba(255, 198, 118, ${(evolveBeamAlpha * 0.78).toFixed(3)})`);
          bg.addColorStop(1, 'rgba(217, 78, 59, 0)');
          ctx.fillStyle = bg;
          ctx.fillRect(-bw * 0.5, -520, bw, 540);
          ctx.fillStyle = `rgba(255, 246, 224, ${(evolveBeamAlpha * 0.6).toFixed(3)})`;
          ctx.fillRect(-bw * 0.11, -520, bw * 0.22, 540);
          ctx.restore();
        }
      } else if (e.state === 'move') {
        if (speed > 12) {
          // Match facing strictly to horizontal travel so the boss NEVER moonwalks!
          if (Math.abs(e.vx) > 8) renderFacingX = e.vx < 0 ? -1 : 1;
          const vyNorm = e.vy / speed;
          const stepRate = enrage ? 5.6 : 4.2;
          const stepIndex = Math.floor(time * stepRate);
          const phase = (time * stepRate) % 1;

          if (vyNorm < -0.34 && this.hasSprite(diagUpKey)) {
            // TRUE 3/4 REAR march (UP / UP-R / flipped UP-L)
            activeKey = diagUpKey;
            wardenFrame = stepIndex % 2;
            oy = -Math.sin(phase * Math.PI) * 5;
            tilt = Math.max(-0.07, Math.min(0.07, (e.vx / 180) * 0.06));
            sx *= 0.97;
            sy *= 0.97;
          } else if (vyNorm > 0.34 && this.hasSprite(diagDownKey)) {
            // TRUE 3/4 FRONT march (DOWN / DOWN-R / flipped DOWN-L)
            activeKey = diagDownKey;
            wardenFrame = stepIndex % 4;
            oy = -Math.sin(phase * Math.PI) * 4.5;
            tilt = Math.max(-0.07, Math.min(0.07, (e.vx / 180) * 0.06));
            sx *= 1.02;
            sy *= 1.02;
          } else {
            // Side / profile armored march [1 -> 0 -> 2 -> 0]
            activeKey = coreKey;
            const marchCycle = [1, 0, 2, 0];
            wardenFrame = marchCycle[stepIndex % 4];
            oy = wardenFrame === 1 || wardenFrame === 2 ? -Math.sin(phase * Math.PI) * 4.5 : 0;
            tilt = Math.max(-0.08, Math.min(0.08, (e.vx / 180) * 0.075));
          }

          if (stepIndex !== this.lastWardenStep) {
            this.lastWardenStep = stepIndex;
            const invS = 1 / (speed || 1);
            this.wardenDust.push({
              x: e.x - e.vx * invS * 14 + (stepIndex % 2 === 0 ? -10 : 10),
              y: e.y + 18 - e.vy * invS * 8,
              vx: -e.vx * 0.28 + (Math.random() - 0.5) * 24,
              vy: -e.vy * 0.16 - 10 - Math.random() * 12,
              age: 0,
              life: 0.42,
              size: 7 + Math.random() * 4,
            });
          }
        } else {
          wardenFrame = 0;
          const breath = Math.sin(time * (enrage ? 3.2 : 2.1));
          sx *= 1 - breath * 0.012;
          sy *= 1 + breath * 0.024;
          tilt = Math.sin(time * 1.15) * 0.012;
        }
      } else if (e.state === 'windup') {
        if (e.bossPattern === 0) {
          wardenFrame = 4;
          const coil = Math.sin(Math.min(1, stateProg * 1.35) * Math.PI * 0.5);
          ox = -facingX * 10 * coil;
          sx *= 1 + coil * 0.04;
          sy *= 1 - coil * 0.045;
          tilt = -facingX * 0.085 * coil;
        } else if (e.bossPattern === 1) {
          wardenFrame = 3;
          const rise = Math.sin(Math.min(1, stateProg * 1.3) * Math.PI * 0.5);
          oy = -10 - rise * 18 + Math.sin(time * 6) * 2.5;
          haloScale = 1.0 + rise * 0.14;
        } else if (e.bossPattern === 2) {
          if (stateProg <= 0.28) {
            const ct = stateProg / 0.28;
            wardenFrame = 7;
            oy = 5 * ct;
            sx *= 1 + ct * 0.12;
            sy *= 1 - ct * 0.11;
          } else {
            const lt = (stateProg - 0.28) / 0.72;
            wardenFrame = 6;
            tilt = (Math.cos(e.angle) >= 0 ? 1 : -1) * Math.cos(lt * Math.PI) * 0.12;
            showAfterimage = true;
            afterimageOX = -Math.sign(e.targetX - e.leapStartX || 1) * 8;
            afterimageOY = lt < 0.5 ? 18 : -22;
            afterimageAlpha = enrage ? 0.36 : 0.28;
          }
        }
      } else if (e.state === 'attack') {
        if (e.bossPattern === 0) {
          wardenFrame = 5;
          const isSecondSwing = enrage && stateProg > 0.46;
          const localT = enrage ? (isSecondSwing ? (stateProg - 0.46) / 0.54 : stateProg / 0.46) : stateProg;
          const snap = Math.sin(Math.min(1, localT * 1.25) * Math.PI);
          ox = Math.cos(e.angle) * (isSecondSwing ? 32 : 24) * snap;
          oy = Math.sin(e.angle) * 10 * snap;
          sx *= 1 + snap * 0.08;
          sy *= 1 - snap * 0.05;
          tilt = facingX * (isSecondSwing ? -0.06 : 0.075) * snap;
          showAfterimage = true;
          afterimageOX = ox - Math.cos(e.angle) * 24;
          afterimageOY = oy - Math.sin(e.angle) * 8;
          afterimageAlpha = Math.max(0, (1 - localT) * 0.46);
        } else if (e.bossPattern === 1) {
          wardenFrame = 3;
          const burstPulse =
            e.subBurstTimer > 0 && e.subBurstTimer < 0.28
              ? Math.sin((e.subBurstTimer / 0.28) * Math.PI)
              : 0;
          oy = -26 + Math.sin(time * 9) * 4 - burstPulse * 6;
          sx *= 1 + burstPulse * 0.04;
          sy *= 1 + burstPulse * 0.04;
          haloScale = (enrage ? 1.16 : 1.08) + burstPulse * 0.14;
        } else {
          wardenFrame = 7;
          const sq = Math.exp(-stateProg * 6);
          sx *= 1 + sq * 0.16;
          sy *= 1 - sq * 0.13;
          oy = 5 * Math.max(0, 1 - stateProg * 1.5);
        }
      } else if (e.state === 'recover') {
        if (e.bossPattern === 0) wardenFrame = stateProg < 0.42 ? 5 : 0;
        else if (e.bossPattern === 2) wardenFrame = stateProg < 0.45 ? 7 : 0;
        else wardenFrame = 0;
        const breath = Math.sin(time * (enrage ? 3.0 : 2.4));
        sx *= 1 - breath * 0.01;
        sy *= 1 + breath * 0.02;
      }

      // Render heavy stone footstep dust puffs behind the Warden
      for (let i = this.wardenDust.length - 1; i >= 0; i--) {
        const d = this.wardenDust[i];
        d.age += 0.016;
        if (d.age >= d.life) {
          this.wardenDust.splice(i, 1);
          continue;
        }
        const dtNorm = d.age / d.life;
        ctx.save();
        ctx.globalAlpha = (1 - dtNorm) * (enrage ? 0.44 : 0.36);
        ctx.fillStyle = enrage ? '#7C4842' : '#9D938B';
        ctx.beginPath();
        ctx.arc(
          d.x - e.x + d.vx * d.age,
          d.y - e.y + d.vy * d.age,
          d.size * (0.65 + dtNorm * 0.75),
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      // Ground sigil ring pulsing beneath boss (blazing crimson-gold in Phase II or Volley!)
      if (enrage || (e.bossPattern === 1 && (e.state === 'windup' || e.state === 'attack'))) {
        ctx.save();
        ctx.translate(0, 14 + leapLift);
        ctx.scale(1, 0.56);
        ctx.rotate(-time * (enrage ? 2.4 : 1.35));
        ctx.strokeStyle = enrage ? 'rgba(255, 92, 54, 0.62)' : 'rgba(248, 212, 122, 0.46)';
        ctx.lineWidth = enrage ? 4.2 : 3.6;
        ctx.setLineDash(enrage ? [18, 10] : [20, 14]);
        ctx.beginPath();
        ctx.arc(0, 0, (enrage ? 92 : 86) + Math.sin(time * 6.5) * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Roaring crimson-amber aura glow behind Warden (much richer in evolved Phase II!)
      const auraPulse = enrage ? 0.68 + Math.sin(time * 5.8) * 0.14 : 0.24;
      const auraSize = enrage ? 286 : 248;
      ctx.globalAlpha = baseAlpha * auraPulse;
      ctx.drawImage(this.redGlowSprite, -auraSize * 0.5 + ox, -auraSize * 0.62 + oy, auraSize, auraSize);
      ctx.globalAlpha = baseAlpha;

      // Double counter-rotating scripture halo rings with orbiting eclipse beads/diamonds!
      ctx.save();
      ctx.translate(ox, -46 + oy);
      ctx.scale(haloScale, haloScale);
      ctx.rotate(time * (enrage ? 1.75 : 0.68));
      ctx.strokeStyle = enrage ? 'rgba(255, 112, 68, 0.78)' : 'rgba(248, 212, 122, 0.48)';
      ctx.lineWidth = enrage ? 3.4 : 2.8;
      ctx.setLineDash(enrage ? [16, 8] : [14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, enrage ? 92 : 86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const beads = enrage ? 6 : 4;
      for (let b = 0; b < beads; b++) {
        const ba = (b / beads) * Math.PI * 2;
        const bx = Math.cos(ba) * (enrage ? 92 : 86);
        const by = Math.sin(ba) * (enrage ? 92 : 86);
        ctx.fillStyle = enrage ? (b % 2 === 0 ? '#FFE29C' : '#FF6C48') : '#FFE89E';
        ctx.beginPath();
        if (enrage) {
          ctx.moveTo(bx, by - 6);
          ctx.lineTo(bx + 4.5, by);
          ctx.lineTo(bx, by + 6);
          ctx.lineTo(bx - 4.5, by);
          ctx.closePath();
        } else {
          ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.rotate(-time * (enrage ? 3.8 : 1.55));
      ctx.strokeStyle = enrage ? 'rgba(255, 224, 138, 0.58)' : 'rgba(248, 212, 122, 0.26)';
      ctx.lineWidth = enrage ? 2.2 : 1.6;
      ctx.setLineDash([8, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, enrage ? 72 : 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Clean crimson trailing afterimage ONLY during high-momentum Cleave, Leap, or Arrival plunge!
      if (showAfterimage && this.hasSprite(activeKey)) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * afterimageAlpha;
        ctx.translate(afterimageOX, 28 + afterimageOY);
        ctx.rotate(tilt);
        ctx.scale(sx, sy);
        this.drawSprite(ctx, activeKey, bossDrawSize, 2, renderFacingX, wardenFrame, 'tint');
        ctx.restore();
      }

      // Main Warden multi-pose sprite anchored strictly at the grounded feet (bottomY = 28)!
      ctx.save();
      ctx.translate(ox, 28 + oy);
      ctx.rotate(tilt);
      ctx.scale(sx, sy);
      const drawVariant: 'normal' | 'flash' | 'tint' =
        evolveFlashAlpha > 0.72 || flash ? 'flash' : 'normal';
      if (this.hasSprite(activeKey)) {
        this.drawSprite(ctx, activeKey, bossDrawSize, 2, renderFacingX, wardenFrame, drawVariant);
      } else {
        ctx.fillStyle = flash ? '#FFFFFF' : enrage ? '#3F1C1D' : '#2A3040';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-43, -4);
        ctx.quadraticCurveTo(-37, -40, -26, -62);
        ctx.quadraticCurveTo(0, -77, 26, -62);
        ctx.quadraticCurveTo(37, -40, 43, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Crisp arrival crescent-horn glint OR periodic idle steel sheen
      const periodicGlint =
        e.state === 'move' && speed <= 12
          ? (() => {
              const gt = time % 2.9;
              return gt < 0.34 ? Math.sin((gt / 0.34) * Math.PI) : 0;
            })()
          : 0;
      const glintAlpha = Math.max(arrivalGlint, periodicGlint * 0.72);
      if (glintAlpha > 0.05) {
        ctx.save();
        ctx.translate(ox + facingX * 6, -98 + oy);
        ctx.globalAlpha = baseAlpha * glintAlpha;
        ctx.fillStyle = enrage ? '#FFD0BC' : '#FFF4C8';
        ctx.beginPath();
        const rOut = 14 + glintAlpha * 10;
        const rIn = 2.6;
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? rOut : rIn;
          const ang = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Volley windup/attack arcane flare centered squarely on the raised halberd spearhead tip
      if (e.bossPattern === 1 && (e.state === 'windup' || e.state === 'attack')) {
        const hx = ox + facingX * 50;
        const hy = -142 + oy;
        const f = e.state === 'attack' ? 1.0 : 0.45 + stateProg * 0.55;
        ctx.globalAlpha = baseAlpha * f;
        ctx.drawImage(this.glowSprite, hx - 32, hy - 32, 64, 64);
        ctx.globalAlpha = baseAlpha;
      }

      // Clean tension bloom framing the boss arrival seal with zero clutter
      if (e.bossPattern === 0 && e.state === 'windup') {
        const gx = ox - facingX * 52;
        const gy = -94 + oy;
        ctx.globalAlpha = baseAlpha * (0.45 + stateProg * 0.55);
        ctx.drawImage(this.glowSprite, gx - 32, gy - 32, 64, 64);
        ctx.globalAlpha = baseAlpha;
      } else if (e.bossPattern === 0 && e.state === 'attack') {
        const isSecondSwing = enrage && stateProg > 0.46;
        const localT = enrage
          ? isSecondSwing
            ? (stateProg - 0.46) / 0.54
            : stateProg / 0.46
          : stateProg;
        const whip = 1 - Math.pow(1 - Math.min(1, localT * 1.55), 2.5);
        const fade = Math.max(0, 1 - Math.max(0, localT - 0.2) / 0.8);
        if (fade > 0.03) {
          const halfArc = enrage ? Math.PI * 0.62 : Math.PI * 0.54;
          const dir = isSecondSwing ? -1 : 1;
          const startLocal = -dir * halfArc;
          const endLocal = dir * halfArc;
          const headLocal = startLocal + (endLocal - startLocal) * Math.max(0.2, whip);
          const tailLocal =
            startLocal + (headLocal - startLocal) * Math.max(0, (whip - 0.62) * 0.6);
          const outerR = enrage ? 172 : 150;
          const maxRibbon = enrage ? 56 : 44;
          const comboTilt = isSecondSwing ? 0.26 * facingX : -0.22 * facingX;
          const scaleY = enrage ? 0.62 : 0.56;
          const pivotX = ox + Math.cos(e.angle) * 14;
          const pivotY = -36 + oy + Math.sin(e.angle) * 8;

          ctx.save();
          ctx.translate(pivotX, pivotY);
          ctx.rotate(e.angle + comboTilt);
          ctx.scale(1, scaleY);

          const steps = 26;
          const traceBossCrescent = (rOut: number, widthPeak: number) => {
            ctx.beginPath();
            for (let k = 0; k <= steps; k++) {
              const t = k / steps;
              const a = tailLocal + (headLocal - tailLocal) * t;
              const r = rOut * (0.91 + 0.09 * Math.sin(t * Math.PI * 0.65));
              const x = Math.cos(a) * r;
              const y = Math.sin(a) * r;
              if (k === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            for (let k = steps; k >= 0; k--) {
              const t = k / steps;
              const a = tailLocal + (headLocal - tailLocal) * t;
              const r = rOut * (0.91 + 0.09 * Math.sin(t * Math.PI * 0.65));
              const belly = Math.pow(t, 0.72) * Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.92);
              const ri = Math.max(26, r - widthPeak * belly);
              ctx.lineTo(Math.cos(a) * ri, Math.sin(a) * ri);
            }
            ctx.closePath();
          };

          // Layer 1: Wide outer eclipse-crimson / molten-gold aura
          ctx.globalAlpha = baseAlpha * fade * (enrage ? 0.84 : 0.74);
          traceBossCrescent(outerR + 4, maxRibbon * 1.24);
          ctx.fillStyle = isSecondSwing ? '#F5A62E' : enrage ? '#D92E28' : PALETTE.cinnabarBright;
          ctx.fill();

          // Layer 2: Fierce mid flame sweep
          ctx.globalAlpha = baseAlpha * fade * 0.9;
          traceBossCrescent(outerR + 1, maxRibbon * 0.74);
          ctx.fillStyle = isSecondSwing ? '#FFE182' : enrage ? '#FF6B42' : '#FF8A54';
          ctx.fill();

          // Layer 3: Razor-sharp honed white cutting edge
          ctx.globalAlpha = baseAlpha * fade * 0.98;
          traceBossCrescent(outerR, maxRibbon * 0.34);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();

          // Layer 4: Dry-brush air-cut wind lines & steel leading edge
          ctx.lineCap = 'round';
          for (let k = 0; k < 2; k++) {
            const rLine = outerR * (0.72 + k * 0.16);
            const a0 = tailLocal + (headLocal - tailLocal) * (0.14 + k * 0.16);
            ctx.beginPath();
            ctx.arc(0, 0, rLine, a0, headLocal, dir < 0);
            ctx.strokeStyle = k === 1 ? '#FFFFFF' : isSecondSwing ? '#FFE59E' : '#FF9666';
            ctx.lineWidth = k === 1 ? 3.2 : 2.0;
            ctx.globalAlpha = baseAlpha * fade * (k === 1 ? 0.96 : 0.65);
            ctx.stroke();
          }

          ctx.restore();

          // Layer 5: Sharp star spark right at the active glaive cutting tip
          if (whip > 0.15 && whip < 0.98) {
            const ang = e.angle + comboTilt;
            const lx = Math.cos(headLocal) * outerR;
            const ly = Math.sin(headLocal) * outerR * scaleY;
            const tx = pivotX + Math.cos(ang) * lx - Math.sin(ang) * ly;
            const ty = pivotY + Math.sin(ang) * lx + Math.cos(ang) * ly;
            ctx.save();
            ctx.translate(tx, ty);
            ctx.rotate(ang + headLocal * 0.5);
            ctx.globalAlpha = baseAlpha * fade;
            ctx.fillStyle = '#FFFFFF';
            const spike = enrage ? 18 : 14;
            ctx.beginPath();
            ctx.moveTo(0, -spike);
            ctx.lineTo(2.8, -2.8);
            ctx.lineTo(spike * 0.9, 0);
            ctx.lineTo(2.8, 2.8);
            ctx.lineTo(0, spike);
            ctx.lineTo(-2.8, 2.8);
            ctx.lineTo(-spike * 0.9, 0);
            ctx.lineTo(-2.8, -2.8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    if (e.kind !== 'warden' && e.state !== 'ko' && (e.hp < e.maxHp || e.elite)) {
      const bw = Math.max(e.elite ? 40 : 32, e.radius * 1.7);
      const bx = -bw / 2;
      const barTop =
        e.kind === 'wisp' ? -58 : e.kind === 'ram' ? -72 : e.kind === 'archer' ? -78 : -78;
      ctx.fillStyle = 'rgba(12, 15, 22, 0.9)';
      ctx.fillRect(bx - 1, barTop - 1, bw + 2, 6);
      ctx.fillStyle = 'rgba(243, 235, 220, 0.6)';
      ctx.fillRect(bx, barTop, bw * Math.max(0, e.ghostHp / e.maxHp), 4);
      ctx.fillStyle = e.elite ? '#C864FF' : PALETTE.cinnabarBright;
      ctx.fillRect(bx, barTop, bw * Math.max(0, e.hp / e.maxHp), 4);
      if (e.elite) {
        ctx.fillStyle = '#FFE291';
        ctx.beginPath();
        ctx.moveTo(bx - 4, barTop + 2);
        ctx.lineTo(bx - 1, barTop - 1.5);
        ctx.lineTo(bx + 2, barTop + 2);
        ctx.lineTo(bx - 1, barTop + 5.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile): void {
    if (proj.kind !== 'wave' && proj.trail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      if (proj.kind === 'orb') {
        // Tapered fiery comet wake behind Fireball
        for (let i = 1; i < proj.trail.length; i++) {
          const t = i / proj.trail.length;
          ctx.strokeStyle = proj.deflected
            ? t > 0.65
              ? '#FFF5C4'
              : PALETTE.brassBright
            : t > 0.68
              ? '#FFD166'
              : t > 0.35
                ? '#FF6B35'
                : '#7A1F24';
          ctx.globalAlpha = t * 0.58;
          ctx.lineWidth = Math.max(2, proj.radius * (0.45 + t * 1.35));
          ctx.beginPath();
          ctx.moveTo(proj.trail[i - 1].x, proj.trail[i - 1].y);
          ctx.lineTo(proj.trail[i].x, proj.trail[i].y);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = proj.deflected ? PALETTE.brassBright : proj.color;
        ctx.globalAlpha = proj.kind === 'dart' ? 0.24 : 0.44;
        ctx.lineWidth = proj.kind === 'dart' ? proj.radius * 0.72 : proj.radius * 1.35;
        ctx.beginPath();
        ctx.moveTo(proj.trail[0].x, proj.trail[0].y);
        for (let i = 1; i < proj.trail.length; i++) {
          ctx.lineTo(proj.trail[i].x, proj.trail[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(Math.atan2(proj.vy, proj.vx));

    if (proj.kind === 'dart') {
      const rocket = proj.deflected ? this.archerRocketGoldSprite : this.archerRocketSprite;
      if (rocket) {
        // Warm glow around the burning brass rocket canister & arrowhead
        ctx.save();
        ctx.globalAlpha = proj.deflected ? 0.56 : 0.42;
        ctx.drawImage(
          proj.deflected ? this.glowSprite : this.redGlowSprite,
          -34,
          -20,
          56,
          40
        );
        ctx.restore();

        const drawW = 74;
        const drawH = (rocket.height / rocket.width) * drawW;
        // Align arrowhead cleanly with the leading edge of the collision circle
        ctx.drawImage(rocket, -drawW + 14, -drawH / 2, drawW, drawH);
      } else {
        ctx.fillStyle = PALETTE.ink;
        ctx.beginPath();
        ctx.moveTo(proj.radius * 1.9, 0);
        ctx.lineTo(-proj.radius * 1.3, proj.radius * 0.92);
        ctx.lineTo(-proj.radius * 0.7, 0);
        ctx.lineTo(-proj.radius * 1.3, -proj.radius * 0.92);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = proj.deflected ? PALETTE.brassBright : proj.color;
        ctx.beginPath();
        ctx.moveTo(proj.radius * 1.55, 0);
        ctx.lineTo(-proj.radius, proj.radius * 0.65);
        ctx.lineTo(-proj.radius * 0.5, 0);
        ctx.lineTo(-proj.radius, -proj.radius * 0.65);
        ctx.closePath();
        ctx.fill();
      }
    } else if (proj.kind === 'wave') {
      // Fierce sweeping samurai crescent slash wave unleashed by Phase II Twin Cleave!
      const rad = proj.radius * 2.35;
      const isGoldWave = proj.deflected || proj.color === '#FFD274';

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.48;
      ctx.drawImage(
        isGoldWave ? this.glowSprite : this.redGlowSprite,
        -rad * 1.05,
        -rad * 1.25,
        rad * 2.1,
        rad * 2.5
      );
      ctx.restore();

      const steps = 22;
      const traceSlashWave = (rOuter: number, bellyWidth: number, shiftX: number) => {
        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const a = -1.16 + t * 2.32;
          const r = rOuter * (0.94 + 0.06 * Math.sin(t * Math.PI));
          const x = shiftX + Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let k = steps; k >= 0; k--) {
          const t = k / steps;
          const a = -1.16 + t * 2.32;
          const r = rOuter * (0.94 + 0.06 * Math.sin(t * Math.PI));
          const belly = Math.pow(Math.sin(t * Math.PI), 1.15);
          const ri = r - bellyWidth * belly;
          ctx.lineTo(shiftX + Math.cos(a) * ri, Math.sin(a) * ri);
        }
        ctx.closePath();
      };

      const shiftX = -rad * 0.46;
      // Ghost wind-shear trail crescent
      ctx.globalAlpha = 0.34;
      traceSlashWave(rad * 0.96, rad * 0.32, shiftX - 15);
      ctx.fillStyle = isGoldWave ? PALETTE.brassBright : '#FF4C2E';
      ctx.fill();

      // Dark silhouette under-rim keeps the crescent razor-sharp over golden brazier glows
      ctx.globalAlpha = 0.72;
      traceSlashWave(rad + 4.5, rad * 0.52, shiftX);
      ctx.fillStyle = isGoldWave ? '#2D1A08' : '#260A0E';
      ctx.fill();

      // Layer 1: Wide outer flame slash aura
      ctx.globalAlpha = 0.88;
      traceSlashWave(rad + 3, rad * 0.46, shiftX);
      ctx.fillStyle = isGoldWave ? '#E5A93C' : '#D93426';
      ctx.fill();

      // Layer 2: Radiant inner crescent body
      ctx.globalAlpha = 0.94;
      traceSlashWave(rad + 1, rad * 0.30, shiftX);
      ctx.fillStyle = isGoldWave ? '#FFE89E' : '#FF824C';
      ctx.fill();

      // Layer 3: Blazing honed white razor cutting edge
      ctx.globalAlpha = 1;
      traceSlashWave(rad, rad * 0.14, shiftX);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      ctx.strokeStyle = '#FFF9E8';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(shiftX, 0, rad + 1, -1.04, 1.04);
      ctx.stroke();

      // Dry-brush trailing wind-shear arc behind the wave
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = isGoldWave ? '#FFE182' : '#FF9666';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(shiftX - 10, 0, rad * 0.82, -0.82, 0.82);
      ctx.stroke();
    } else if (proj.kind === 'wind') {
      // Sleek jade-white piercing Wind-Blade crescent unleashed by Whisper Twin-Bell
      const rad = proj.radius * 1.9;
      ctx.globalAlpha = 0.34;
      ctx.drawImage(this.glowSprite, -rad * 0.95, -rad * 0.95, rad * 1.9, rad * 1.9);
      ctx.globalAlpha = 0.95;

      const wg = ctx.createLinearGradient(-rad * 0.4, 0, rad * 0.65, 0);
      wg.addColorStop(0, 'rgba(124, 208, 186, 0)');
      wg.addColorStop(0.55, 'rgba(155, 224, 205, 0.88)');
      wg.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(-rad * 0.42, 0, rad, -1.05, 1.05);
      ctx.quadraticCurveTo(
        rad * 0.12,
        0,
        -rad * 0.42 + Math.cos(-1.05) * rad,
        Math.sin(-1.05) * rad
      );
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#F7FFF9';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-rad * 0.42, 0, rad - 1, -0.92, 0.92);
      ctx.stroke();
    } else {
      // Blazing Fireball sprite with shimmering flame tongues and radiant halo
      const sprite = proj.deflected ? this.fireballGoldSprite : this.fireballSprite;
      const flickerY = 1 + Math.sin(this.lastRenderTime * 28 + proj.id * 1.7) * 0.13;
      const flickerX = 1 + Math.cos(this.lastRenderTime * 22 + proj.id * 2.1) * 0.06;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = proj.deflected ? 0.62 : 0.56;
      const glowR = proj.radius * 3.1;
      ctx.drawImage(
        proj.deflected ? this.glowSprite : this.redGlowSprite,
        -glowR,
        -glowR,
        glowR * 2,
        glowR * 2
      );
      ctx.restore();

      const drawW = proj.radius * 5.8 * flickerX;
      const drawH = proj.radius * 3.4 * flickerY;
      // Head of fireball sprite sits at x ≈ 80/112 = 0.714 along width
      ctx.drawImage(sprite, -drawW * 0.714, -drawH * 0.5, drawW, drawH);

      // Tiny bright dancing flame flare at the fireball core
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(proj.radius * 0.18, 0, proj.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCinderDrop(
    ctx: CanvasRenderingContext2D,
    drop: CinderDrop,
    time: number
  ): void {
    const bob = Math.sin(drop.bobPhase + time * 1.5) * 3.5;
    const pulse = 0.82 + 0.18 * Math.sin(drop.bobPhase * 2);
    const fadeOut = drop.life < 2.2 ? Math.max(0.25, drop.life / 2.2) : 1;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Soft stone ground shadow
    ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
    ctx.beginPath();
    ctx.ellipse(drop.x, drop.y + 7, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden glow halo
    ctx.save();
    ctx.globalAlpha = fadeOut * 0.52 * pulse;
    ctx.drawImage(this.glowSprite, drop.x - 16, drop.y - 16 + bob, 32, 32);
    ctx.restore();

    // Faceted amber-brass cinder ember crystal
    ctx.translate(drop.x, drop.y + bob);
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6.5, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6.5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.brassBright;
    ctx.beginPath();
    ctx.moveTo(0, -6.2);
    ctx.lineTo(4.8, 0);
    ctx.lineTo(0, 6.2);
    ctx.lineTo(-4.8, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFF7DC';
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(2.2, 0);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-2.2, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private renderLeaves(ctx: CanvasRenderingContext2D, leaves: Leaf[]): void {
    for (const l of leaves) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      const s = l.size;
      if (l.hue === 'ochre') {
        // Vivid scarlet-orange maple leaf star
        ctx.fillStyle = 'rgba(222, 86, 56, 0.8)';
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          const rOuter = s * 1.15;
          const rInner = s * 0.45;
          ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
          ctx.lineTo(Math.cos(a + 0.62) * rInner, Math.sin(a + 0.62) * rInner);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        // Golden ginkgo fan
        ctx.fillStyle =
          l.hue === 'gold'
            ? 'rgba(248, 206, 98, 0.82)'
            : 'rgba(232, 152, 56, 0.78)';
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 1.2, -s * 0.2, s * 0.85, s * 0.8);
        ctx.lineTo(0, s * 0.45);
        ctx.lineTo(-s * 0.85, s * 0.8);
        ctx.quadraticCurveTo(-s * 1.2, -s * 0.2, 0, -s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSlashCuts(ctx: CanvasRenderingContext2D, cuts: SlashCut[]): void {
    ctx.save();
    for (const c of cuts) {
      const prog = Math.max(0, Math.min(1, 1 - c.life / Math.max(0.001, c.maxLife)));
      const snap = Math.min(1, prog / 0.22);
      const fade = Math.max(0, 1 - Math.max(0, prog - 0.15) / 0.85);
      const halfL = c.length * 0.5 * (0.45 + snap * 0.68);
      const halfW = c.width * 0.5 * (1 - prog * 0.82);
      if (halfW <= 0.1 || fade <= 0.02) continue;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);

      // Outer luminous ember/gold cleave aura
      ctx.globalAlpha = fade * 0.78;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(-halfL * 1.15, 0);
      ctx.quadraticCurveTo(0, -halfW * 2.1, halfL * 1.15, 0);
      ctx.quadraticCurveTo(0, halfW * 2.1, -halfL * 1.15, 0);
      ctx.closePath();
      ctx.fill();

      // Razor-white katana severance core
      ctx.globalAlpha = fade * 0.98;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-halfL, 0);
      ctx.quadraticCurveTo(0, -halfW, halfL, 0);
      ctx.quadraticCurveTo(0, halfW, -halfL, 0);
      ctx.closePath();
      ctx.fill();

      // Crisp perpendicular sever glint on lethal slice kills
      if (c.isKill && fade > 0.35) {
        const crossL = halfL * 0.28;
        ctx.globalAlpha = fade * 0.72;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -crossL);
        ctx.lineTo(0, crossL);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingCallout[]): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of callouts) {
      const t = c.life / c.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.8);
      const px = Math.round(16 * c.scale);
      ctx.font = `700 ${px}px "Fraunces", Georgia, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 15, 22, 0.9)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
