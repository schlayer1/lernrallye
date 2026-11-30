import { useMemo, useSyncExternalStore } from 'react';
import type { EigenesSet, LackId, Modus, WeltId } from '../engine/types';
import { LACKIERUNGEN, WELTEN } from '../engine/worlds';

export interface RallyeRekorde {
  zeit: Record<string, number>;
  punkte: Record<string, number>;
  eigeneSets: EigenesSet[];
  welt?: WeltId;
  lack?: LackId;
}

const STORAGE_KEY = 'zahlen-rallye-hbs-v1';
const STORAGE_EVENT = `${STORAGE_KEY}-stand`;
const ZEIT_KEY_RE = /^r-[a-z0-9_-]{2,36}-(leicht|mittel|schwer)-(leicht|mittel|stark)$/;
const PUNKTE_KEY_RE = /^f-[a-z0-9_-]{2,36}-(leicht|mittel|schwer)$/;

const LEERE_REKORDE: RallyeRekorde = { zeit: {}, punkte: {}, eigeneSets: [] };

function istObjekt(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function leseRoh(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function bereinigeZahlenMap(raw: unknown, regex: RegExp, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!istObjekt(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, 120)) {
    if (
      k !== '__proto__' &&
      k !== 'constructor' &&
      k !== 'prototype' &&
      regex.test(k) &&
      typeof v === 'number' &&
      Number.isFinite(v) &&
      v > 0 &&
      v <= max
    ) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

function bereinigeEigeneSets(raw: unknown): EigenesSet[] {
  if (!Array.isArray(raw)) return [];
  const out: EigenesSet[] = [];
  for (const eintrag of raw.slice(0, 20)) {
    if (!istObjekt(eintrag)) continue;
    const id = typeof eintrag.id === 'string' ? eintrag.id.trim().slice(0, 40) : '';
    const name = typeof eintrag.name === 'string' ? eintrag.name.trim().slice(0, 50) : '';
    const rohText = typeof eintrag.rohText === 'string' ? eintrag.rohText.slice(0, 12000) : '';
    const erstelltAm =
      typeof eintrag.erstelltAm === 'number' &&
      Number.isFinite(eintrag.erstelltAm) &&
      eintrag.erstelltAm > 0
        ? Math.floor(eintrag.erstelltAm)
        : 0;
    if (id && name) out.push({ id, name, rohText, erstelltAm });
  }
  return out;
}

export function parseRekorde(raw: string): RallyeRekorde {
  if (!raw) return LEERE_REKORDE;
  try {
    const data = JSON.parse(raw);
    if (!istObjekt(data)) return LEERE_REKORDE;
    const welt =
      typeof data.welt === 'string' && Object.prototype.hasOwnProperty.call(WELTEN, data.welt)
        ? (data.welt as WeltId)
        : undefined;
    const lack =
      typeof data.lack === 'string' && Object.prototype.hasOwnProperty.call(LACKIERUNGEN, data.lack)
        ? (data.lack as LackId)
        : undefined;
    return {
      zeit: bereinigeZahlenMap(data.zeit, ZEIT_KEY_RE, 36000),
      punkte: bereinigeZahlenMap(data.punkte, PUNKTE_KEY_RE, 1e8),
      eigeneSets: bereinigeEigeneSets(data.eigeneSets),
      welt,
      lack,
    };
  } catch {
    return LEERE_REKORDE;
  }
}

function schreibeRekorde(stand: RallyeRekorde): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stand));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

export function speichereErgebnis(
  modus: Modus,
  schluessel: string,
  wert: number
): { neu: boolean; alt: number | null } {
  const aktuell = parseRekorde(leseRoh());
  const gerundet = Math.max(1, Math.round(wert));
  if (modus === 'rennen') {
    const alt = aktuell.zeit[schluessel] ?? null;
    if (alt !== null && alt <= gerundet) return { neu: false, alt };
    schreibeRekorde({ ...aktuell, zeit: { ...aktuell.zeit, [schluessel]: gerundet } });
    return { neu: true, alt };
  }
  const alt = aktuell.punkte[schluessel] ?? null;
  if (alt !== null && alt >= gerundet) return { neu: false, alt };
  schreibeRekorde({ ...aktuell, punkte: { ...aktuell.punkte, [schluessel]: gerundet } });
  return { neu: true, alt };
}

export function speichereEinstellungen(patch: { welt?: WeltId; lack?: LackId }): void {
  const aktuell = parseRekorde(leseRoh());
  schreibeRekorde({ ...aktuell, ...patch });
}

export function speichereEigenesSet(set: EigenesSet): void {
  const aktuell = parseRekorde(leseRoh());
  const bereinigt: EigenesSet = {
    id: set.id.trim().slice(0, 40),
    name: set.name.trim().slice(0, 50),
    rohText: set.rohText.slice(0, 12000),
    erstelltAm:
      Number.isFinite(set.erstelltAm) && set.erstelltAm > 0
        ? Math.floor(set.erstelltAm)
        : Date.now(),
  };
  const vorhanden = aktuell.eigeneSets.some((s) => s.id === bereinigt.id);
  const eigeneSets = vorhanden
    ? aktuell.eigeneSets.map((s) => (s.id === bereinigt.id ? bereinigt : s))
    : [...aktuell.eigeneSets, bereinigt].slice(0, 20);
  schreibeRekorde({ ...aktuell, eigeneSets });
}

export function loescheEigenesSet(id: string): void {
  const aktuell = parseRekorde(leseRoh());
  schreibeRekorde({
    ...aktuell,
    eigeneSets: aktuell.eigeneSets.filter((s) => s.id !== id),
  });
}

function subscribe(cb: () => void): () => void {
  window.addEventListener('storage', cb);
  window.addEventListener(STORAGE_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(STORAGE_EVENT, cb);
  };
}

export function useRallyeRekorde(): RallyeRekorde {
  const raw = useSyncExternalStore(subscribe, leseRoh, () => '');
  return useMemo(() => parseRekorde(raw), [raw]);
}
