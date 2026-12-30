import { ARENA_BOTTOM, ARENA_CX, ARENA_CY, ARENA_LEFT, ARENA_RIGHT, ARENA_TOP } from './constants';
import type { Brazier, Pillar, RoomGate, RoomId } from './types';

export const TOTAL_ROOMS = 4;

export interface RoomDefinition {
  id: RoomId;
  name: string;
  subtitle: string;
  shortTag: string;
  kind: 'combat' | 'shrine' | 'boss';
  /** Entry spawn position facing into the room */
  spawnX: number;
  spawnY: number;
  /** Ambient floor grade accent */
  accentHex: string;
}

export const ROOM_CATALOG: Record<RoomId, RoomDefinition> = {
  courtyard: {
    id: 'courtyard',
    name: 'Outer Courtyard',
    subtitle: 'The Lanterns Awaken',
    shortTag: 'Courtyard',
    kind: 'combat',
    spawnX: ARENA_CX,
    spawnY: ARENA_CY + 16,
    accentHex: '#E5A93C',
  },
  cloister: {
    id: 'cloister',
    name: 'Sunken Cloister',
    subtitle: 'Shallow waters slow the swarm',
    shortTag: 'Water Arena',
    kind: 'combat',
    spawnX: ARENA_LEFT + 110,
    spawnY: ARENA_CY,
    accentHex: '#5EB4A2',
  },
  belfries: {
    id: 'belfries',
    name: 'Twin Belfries',
    subtitle: 'Strike the great bells to shock foes',
    shortTag: 'Bell Arena',
    kind: 'combat',
    spawnX: ARENA_CX,
    spawnY: ARENA_BOTTOM - 96,
    accentHex: '#F8D47A',
  },
  kiln: {
    id: 'kiln',
    name: 'Incense Kiln',
    subtitle: 'Stand near embers for +22% power',
    shortTag: 'Heat Arena',
    kind: 'combat',
    spawnX: ARENA_CX,
    spawnY: ARENA_BOTTOM - 96,
    accentHex: '#F06A42',
  },
  shrine: {
    id: 'shrine',
    name: 'Relic Shrine',
    subtitle: 'Step to the altar and press Interact',
    shortTag: 'Heal & Relic',
    kind: 'shrine',
    spawnX: ARENA_CX,
    spawnY: ARENA_BOTTOM - 102,
    accentHex: '#FFE499',
  },
  sanctum: {
    id: 'sanctum',
    name: 'Eclipse Sanctum',
    subtitle: 'Keep 3 braziers lit to hold back the shadow',
    shortTag: 'Boss Arena',
    kind: 'boss',
    spawnX: ARENA_CX,
    spawnY: ARENA_CY + 44,
    accentHex: '#E05348',
  },
};

// Sunken Cloister water pool & bridge geometry (shared by renderer + physics!)
export const CLOISTER_POOL = {
  x: ARENA_CX - 156,
  y: ARENA_TOP + 34,
  w: 312,
  h: ARENA_BOTTOM - ARENA_TOP - 68,
  bridgeHalfH: 52,
} as const;

export const KILN_PIT = {
  x: ARENA_CX,
  y: ARENA_CY,
  innerRadius: 68,
  auraRadius: 176,
  eruptMinRadius: 72,
  eruptMaxRadius: 184,
} as const;

export const SHRINE_ALTAR = {
  x: ARENA_CX,
  y: ARENA_CY - 8,
  radius: 44,
  interactRadius: 88,
} as const;

export const SANCTUM_DAIS = {
  x: ARENA_CX,
  y: ARENA_CY,
  radius: 268,
  minLitForLight: 3,
} as const;

/** Returns true if a world coordinate is inside the shallow Sunken Cloister water (excluding stone bridges) */
export function isInCloisterWater(x: number, y: number): boolean {
  const { x: px, y: py, w, h, bridgeHalfH } = CLOISTER_POOL;
  if (x < px || x > px + w || y < py || y > py + h) return false;
  // Center horizontal stone bridge stays dry
  if (Math.abs(y - ARENA_CY) <= bridgeHalfH) return false;
  return true;
}

/** Returns true if a coordinate is inside the solid central Incense Kiln pit grate (walkable perimeter, impassable center) */
export function isInKilnAura(x: number, y: number): boolean {
  const d = Math.hypot(x - KILN_PIT.x, y - KILN_PIT.y);
  return d <= KILN_PIT.auraRadius && d >= KILN_PIT.innerRadius - 8;
}

/** Create room-specific pillars (or resonant hanging bells / clean open layouts) */
export function createRoomPillars(room: RoomId): Pillar[] {
  switch (room) {
    case 'courtyard': {
      const dx = 240;
      const dy = 132;
      return [
        { id: 0, x: ARENA_CX - dx, y: ARENA_CY - dy, radius: 28, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 1, x: ARENA_CX + dx, y: ARENA_CY - dy, radius: 28, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 2, x: ARENA_CX - dx, y: ARENA_CY + dy, radius: 28, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 3, x: ARENA_CX + dx, y: ARENA_CY + dy, radius: 28, chips: 0, hitFlash: 0, kind: 'stone' },
      ];
    }
    case 'cloister': {
      // Four outer balustrade pillars framing the reflecting pool bridges
      return [
        { id: 0, x: ARENA_CX - 235, y: ARENA_CY - 148, radius: 26, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 1, x: ARENA_CX + 235, y: ARENA_CY - 148, radius: 26, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 2, x: ARENA_CX - 235, y: ARENA_CY + 148, radius: 26, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 3, x: ARENA_CX + 235, y: ARENA_CY + 148, radius: 26, chips: 0, hitFlash: 0, kind: 'stone' },
      ];
    }
    case 'belfries': {
      // Twin great hanging temple bells! Striking or parrying rings them with a stunning shockwave
      return [
        {
          id: 0,
          x: ARENA_CX - 208,
          y: ARENA_CY,
          radius: 36,
          chips: 0,
          hitFlash: 0,
          kind: 'bell',
          bellCooldown: 0,
          bellSwing: 0,
        },
        {
          id: 1,
          x: ARENA_CX + 208,
          y: ARENA_CY,
          radius: 36,
          chips: 0,
          hitFlash: 0,
          kind: 'bell',
          bellCooldown: 0,
          bellSwing: 0,
        },
      ];
    }
    case 'kiln': {
      // Four corner ash-stone stanchions leaving the central ember pit completely clear
      return [
        { id: 0, x: ARENA_CX - 305, y: ARENA_CY - 160, radius: 25, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 1, x: ARENA_CX + 305, y: ARENA_CY - 160, radius: 25, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 2, x: ARENA_CX - 305, y: ARENA_CY + 160, radius: 25, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 3, x: ARENA_CX + 305, y: ARENA_CY + 160, radius: 25, chips: 0, hitFlash: 0, kind: 'stone' },
      ];
    }
    case 'shrine': {
      // Open serene sanctuary with two flanking lantern pillars behind the altar
      return [
        { id: 0, x: ARENA_CX - 210, y: ARENA_CY - 125, radius: 26, chips: 0, hitFlash: 0, kind: 'stone' },
        { id: 1, x: ARENA_CX + 210, y: ARENA_CY - 125, radius: 26, chips: 0, hitFlash: 0, kind: 'stone' },
      ];
    }
    case 'sanctum': {
      // Wide grand dais for the Eclipse Warden — clean sightlines around the 6 braziers
      return [];
    }
  }
}

/** Create room-specific brazier arrangements (4 normally, 6 in the grand Eclipse Sanctum) */
export function createRoomBraziers(room: RoomId): Brazier[] {
  if (room === 'sanctum') {
    const rx = 390;
    const ry = 212;
    return Array.from({ length: 6 }, (_, i) => {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 6;
      return {
        id: i,
        x: Math.round(ARENA_CX + Math.cos(ang) * rx),
        y: Math.round(ARENA_CY + Math.sin(ang) * ry),
        radius: 26,
        lit: i % 2 === 0, // Start with 3 lit holding back the eclipse shadow!
        fuel: i % 2 === 0 ? 100 : 0,
        pulse: 0,
        snuffProgress: 0,
      };
    });
  }

  if (room === 'shrine') {
    return [
      { id: 0, x: ARENA_CX - 340, y: ARENA_CY - 165, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
      { id: 1, x: ARENA_CX + 340, y: ARENA_CY - 165, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
      { id: 2, x: ARENA_CX - 340, y: ARENA_CY + 165, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
      { id: 3, x: ARENA_CX + 340, y: ARENA_CY + 165, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
    ];
  }

  if (room === 'belfries') {
    return [
      { id: 0, x: ARENA_CX - 432, y: ARENA_CY - 196, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
      { id: 1, x: ARENA_CX + 432, y: ARENA_CY - 196, radius: 26, lit: false, fuel: 0, pulse: 0, snuffProgress: 0 },
      { id: 2, x: ARENA_CX - 432, y: ARENA_CY + 196, radius: 26, lit: false, fuel: 0, pulse: 0, snuffProgress: 0 },
      { id: 3, x: ARENA_CX + 432, y: ARENA_CY + 196, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
    ];
  }

  // Standard 4-corner temple braziers (courtyard, cloister, kiln)
  const bx = room === 'cloister' ? 452 : 448;
  const by = room === 'cloister' ? 202 : 204;
  return [
    { id: 0, x: ARENA_CX - bx, y: ARENA_CY - by, radius: 26, lit: false, fuel: 0, pulse: 0, snuffProgress: 0 },
    { id: 1, x: ARENA_CX + bx, y: ARENA_CY - by, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
    { id: 2, x: ARENA_CX - bx, y: ARENA_CY + by, radius: 26, lit: false, fuel: 0, pulse: 0, snuffProgress: 0 },
    { id: 3, x: ARENA_CX + bx, y: ARENA_CY + by, radius: 26, lit: true, fuel: 100, pulse: 0, snuffProgress: 0 },
  ];
}

/** Build the open torii gate choice after clearing the current room number */
export function buildGateChoices(currentRoomNumber: number, endless: boolean): RoomGate[] {
  const northGatePos = { x: ARENA_CX, y: ARENA_TOP, dir: 'north' as const };
  const eastGatePos = { x: ARENA_RIGHT, y: ARENA_CY, dir: 'east' as const };

  if (!endless) {
    if (currentRoomNumber === 1) {
      return [
        {
          ...northGatePos,
          targetRoom: 'belfries',
          label: ROOM_CATALOG.belfries.name,
          tag: ROOM_CATALOG.belfries.shortTag,
          accentHex: ROOM_CATALOG.belfries.accentHex,
        },
        {
          ...eastGatePos,
          targetRoom: 'cloister',
          label: ROOM_CATALOG.cloister.name,
          tag: ROOM_CATALOG.cloister.shortTag,
          accentHex: ROOM_CATALOG.cloister.accentHex,
        },
      ];
    }
    if (currentRoomNumber === 2) {
      return [
        {
          ...northGatePos,
          targetRoom: 'shrine',
          label: ROOM_CATALOG.shrine.name,
          tag: ROOM_CATALOG.shrine.shortTag,
          accentHex: ROOM_CATALOG.shrine.accentHex,
        },
        {
          ...eastGatePos,
          targetRoom: 'kiln',
          label: ROOM_CATALOG.kiln.name,
          tag: ROOM_CATALOG.kiln.shortTag,
          accentHex: ROOM_CATALOG.kiln.accentHex,
        },
      ];
    }
    if (currentRoomNumber === 3) {
      return [
        {
          ...northGatePos,
          targetRoom: 'sanctum',
          label: ROOM_CATALOG.sanctum.name,
          tag: ROOM_CATALOG.sanctum.shortTag,
          accentHex: ROOM_CATALOG.sanctum.accentHex,
        },
      ];
    }
    return [];
  }

  // Endless mode cycles rooms cleanly with an Eclipse Sanctum boss every 3rd room
  const next = currentRoomNumber + 1;
  if (next % 3 === 0) {
    return [
      {
        ...northGatePos,
        targetRoom: 'sanctum',
        label: ROOM_CATALOG.sanctum.name,
        tag: ROOM_CATALOG.sanctum.shortTag,
        accentHex: ROOM_CATALOG.sanctum.accentHex,
      },
    ];
  }

  const pair: [RoomId, RoomId] =
    next % 3 === 1 ? ['cloister', 'belfries'] : ['kiln', 'shrine'];
  return [
    {
      ...northGatePos,
      targetRoom: pair[0],
      label: ROOM_CATALOG[pair[0]].name,
      tag: ROOM_CATALOG[pair[0]].shortTag,
      accentHex: ROOM_CATALOG[pair[0]].accentHex,
    },
    {
      ...eastGatePos,
      targetRoom: pair[1],
      label: ROOM_CATALOG[pair[1]].name,
      tag: ROOM_CATALOG[pair[1]].shortTag,
      accentHex: ROOM_CATALOG[pair[1]].accentHex,
    },
  ];
}

/** Check if the player walked onto an open torii gate threshold */
export function findTriggeredGate(
  playerX: number,
  playerY: number,
  gates: RoomGate[]
): RoomGate | null {
  for (const g of gates) {
    if (g.dir === 'north') {
      if (Math.abs(playerX - g.x) <= 58 && playerY <= ARENA_TOP + 46) return g;
    } else if (g.dir === 'east') {
      if (Math.abs(playerY - g.y) <= 58 && playerX >= ARENA_RIGHT - 46) return g;
    }
  }
  return null;
}

/** Map room type + room number to combat wave plan parameters */
export function getRoomWaveNumber(room: RoomId, roomNumber: number): number {
  if (room === 'sanctum') return Math.max(TOTAL_ROOMS, roomNumber);
  if (roomNumber > TOTAL_ROOMS) return roomNumber;
  if (room === 'courtyard') return 1;
  if (room === 'cloister' || room === 'belfries') return 2;
  if (room === 'kiln') return 3;
  return roomNumber;
}
