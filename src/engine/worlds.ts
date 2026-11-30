import type { LackId, WeltId } from './types';

export interface WeltConfig {
  id: WeltId;
  name: string;
  himmelOben: string;
  himmelMitte: string;
  sonne: number;
  sonneInt: number;
  hemiOben: number;
  hemiUnten: number;
  hemiInt: number;
  boden: number;
  grasDunkel: string;
  grasHell: string;
  grasWarm: string;
  strasse: string;
  strasseRand: string;
  randA: string;
  randB: string;
  bergFels: string;
  bergGipfel: string;
  wolke: number;
  wolkeEmissive: number;
  bloom: number;
  exposure: number;
  nebel: [number, number];
  naturTint: [number, number, number];
}

export const WELTEN: Record<WeltId, WeltConfig> = {
  alpen: {
    id: 'alpen',
    name: '🏔️ Alpen',
    himmelOben: '#3f86e8',
    himmelMitte: '#d6ebff',
    sonne: 0xfff1d6,
    sonneInt: 2.4,
    hemiOben: 0xcfe8ff,
    hemiUnten: 0x4f7f35,
    hemiInt: 1.25,
    boden: 0x5c9e3e,
    grasDunkel: '#4f9a38',
    grasHell: '#7cc653',
    grasWarm: '#a9c95a',
    strasse: '#454a54',
    strasseRand: '#f4f4f0',
    randA: '#e53935',
    randB: '#fafafa',
    bergFels: '#7f95b8',
    bergGipfel: '#f4f8ff',
    wolke: 0xffffff,
    wolkeEmissive: 0x9fb4cc,
    bloom: 0.42,
    exposure: 1.05,
    nebel: [70, 430],
    naturTint: [1, 1, 1],
  },
  wueste: {
    id: 'wueste',
    name: '🏜️ Wüste',
    himmelOben: '#c85a1c',
    himmelMitte: '#ffd7a8',
    sonne: 0xffe0b2,
    sonneInt: 2.6,
    hemiOben: 0xffd9a0,
    hemiUnten: 0xa86432,
    hemiInt: 1.15,
    boden: 0xc98a4b,
    grasDunkel: '#c88446',
    grasHell: '#e8b26b',
    grasWarm: '#f4cf86',
    strasse: '#524a46',
    strasseRand: '#fef3c7',
    randA: '#d97706',
    randB: '#fef3c7',
    bergFels: '#a64d2e',
    bergGipfel: '#e69b5c',
    wolke: 0xffe6cc,
    wolkeEmissive: 0xe6a972,
    bloom: 0.46,
    exposure: 1.08,
    nebel: [65, 400],
    naturTint: [1.15, 0.85, 0.55],
  },
  neon: {
    id: 'neon',
    name: '🌃 Neon',
    himmelOben: '#070b1e',
    himmelMitte: '#1b1442',
    sonne: 0x9eb8ff,
    sonneInt: 1.25,
    hemiOben: 0x4338ca,
    hemiUnten: 0x160f30,
    hemiInt: 1.0,
    boden: 0x120f29,
    grasDunkel: '#161238',
    grasHell: '#251c59',
    grasWarm: '#0b7ba7',
    strasse: '#1d2033',
    strasseRand: '#38bdf8',
    randA: '#ec4899',
    randB: '#22d3ee',
    bergFels: '#1e1b4b',
    bergGipfel: '#38bdf8',
    wolke: 0x312e81,
    wolkeEmissive: 0x4c1d95,
    bloom: 0.78,
    exposure: 1.15,
    nebel: [55, 360],
    naturTint: [0.45, 0.65, 1.15],
  },
  schnee: {
    id: 'schnee',
    name: '❄️ Schnee',
    himmelOben: '#2563eb',
    himmelMitte: '#e0f2fe',
    sonne: 0xf0f9ff,
    sonneInt: 2.5,
    hemiOben: 0xe0f2fe,
    hemiUnten: 0x94a3b8,
    hemiInt: 1.4,
    boden: 0xdbeafe,
    grasDunkel: '#cbd5e1',
    grasHell: '#f1f5f9',
    grasWarm: '#bae6fd',
    strasse: '#3b4454',
    strasseRand: '#f8fafc',
    randA: '#0b7ba7',
    randB: '#ffffff',
    bergFels: '#64748b',
    bergGipfel: '#ffffff',
    wolke: 0xffffff,
    wolkeEmissive: 0xcbd5e1,
    bloom: 0.48,
    exposure: 1.06,
    nebel: [65, 420],
    naturTint: [0.78, 0.9, 1.08],
  },
};

export const WELT_LISTE: WeltConfig[] = [WELTEN.alpen, WELTEN.wueste, WELTEN.neon, WELTEN.schnee];

export interface LackConfig {
  id: LackId;
  name: string;
  hex: string;
  lack: number;
  anzug: number;
}

export const LACKIERUNGEN: Record<LackId, LackConfig> = {
  'hbs-blau': { id: 'hbs-blau', name: 'HBS-Blau', hex: '#0B7BA7', lack: 0x0b7ba7, anzug: 0xf39200 },
  'rallye-rot': { id: 'rallye-rot', name: 'Rallye-Rot', hex: '#E8332F', lack: 0xe8332f, anzug: 0x1f6fe0 },
  'amber-gold': { id: 'amber-gold', name: 'Amber-Gold', hex: '#F39200', lack: 0xf39200, anzug: 0x091d2e },
  'teal-turbo': { id: 'teal-turbo', name: 'Teal-Turbo', hex: '#00A896', lack: 0x00a896, anzug: 0xffd23f },
  'violett-flash': { id: 'violett-flash', name: 'Violett-Flash', hex: '#7C3AED', lack: 0x7c3aed, anzug: 0x38bdf8 },
};

export const LACK_LISTE: LackConfig[] = [
  LACKIERUNGEN['hbs-blau'],
  LACKIERUNGEN['rallye-rot'],
  LACKIERUNGEN['amber-gold'],
  LACKIERUNGEN['teal-turbo'],
  LACKIERUNGEN['violett-flash'],
];
