import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import type { EigenesSet, SetFach } from '../engine/types';

export interface LehrerKonto {
  id: string;
  name: string;
  pin: string;
  role: 'teacher' | 'admin';
  active: boolean;
}

export const MASTER_ADMIN_PIN = 'Year2003?!%';
export const SETS_COLLECTION = 'hbs_lernrallye_sets';
export const PORTAL_COLLECTION = 'hbs_appportal';
export const PORTAL_DATA_DOC = 'portal_data';
const LEHRER_SESSION_KEY = 'hbs-lernrallye-lehrer-v1';
const SDK_TIMEOUT_MS = 5000;

const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
const envApiKey = envObj?.VITE_FIREBASE_API_KEY?.trim() || '';
const envStatistikApiKey = envObj?.VITE_STATISTIK_FIREBASE_API_KEY?.trim() || '';

const FIREBASE_CONFIG = {
  apiKey: envApiKey,
  authDomain: 'terminkalender-7f269.firebaseapp.com',
  projectId: 'terminkalender-7f269',
  storageBucket: 'terminkalender-7f269.firebasestorage.app',
  messagingSenderId: '919163141331',
  appId: '1:919163141331:web:12c659f5c2946e7c7e2826',
};

const STATISTIK_CONFIG = {
  apiKey: envStatistikApiKey,
  authDomain: 'statistik-91f25.firebaseapp.com',
  projectId: 'statistik-91f25',
  storageBucket: 'statistik-91f25.firebasestorage.app',
  messagingSenderId: '277742289737',
  appId: '1:277742289737:web:b87043732524cc283d5098',
};

const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents`;

export const SEED_LEHRER: LehrerKonto[] = [
  { id: 't-allerdt', name: 'Allerdt', pin: '6300', role: 'teacher', active: true },
  { id: 't-dengler', name: 'Dengler', pin: '8991', role: 'teacher', active: true },
  { id: 't-funk', name: 'Funk', pin: '1091', role: 'teacher', active: true },
  { id: 't-graefe', name: 'Gräfe', pin: '6169', role: 'teacher', active: true },
  { id: 't-gruchmann', name: 'Gruchmann', pin: '4444', role: 'teacher', active: true },
  { id: 't-haack', name: 'Haack', pin: '4782', role: 'teacher', active: true },
  { id: 't-haase', name: 'Haase', pin: '8511', role: 'teacher', active: true },
  { id: 't-halm', name: 'Halm', pin: '1350', role: 'teacher', active: true },
  { id: 't-herold', name: 'Herold', pin: '2116', role: 'teacher', active: true },
  { id: 't-illessy', name: 'Illessy', pin: '2479', role: 'teacher', active: true },
  { id: 't-keim', name: 'Keim', pin: '9672', role: 'teacher', active: true },
  { id: 't-keller', name: 'Keller', pin: '6079', role: 'teacher', active: true },
  { id: 't-kleinfeld', name: 'Kleinfeld', pin: '5901', role: 'teacher', active: true },
  { id: 't-koenig', name: 'König', pin: '2699', role: 'teacher', active: true },
  { id: 't-koenitzern', name: 'Könitzer N', pin: '2535', role: 'teacher', active: true },
  { id: 't-koenitzert', name: 'Könitzer T', pin: '7909', role: 'teacher', active: true },
  { id: 't-mange', name: 'Mange', pin: '3518', role: 'teacher', active: true },
  { id: 't-meier', name: 'Meier', pin: '8652', role: 'teacher', active: true },
  { id: 't-nowak', name: 'Nowak', pin: '6652', role: 'teacher', active: true },
  { id: 't-ottma', name: 'Ottma', pin: '7710', role: 'teacher', active: true },
  { id: 't-petzold', name: 'Petzold', pin: '6244', role: 'teacher', active: true },
  { id: 't-piel', name: 'Piel', pin: '8814', role: 'teacher', active: true },
  { id: 't-schirmer', name: 'Schirmer', pin: '8386', role: 'teacher', active: true },
  { id: 't-schmidt', name: 'Schmidt', pin: '6403', role: 'teacher', active: true },
  { id: 't-schwappach', name: 'Schwappach', pin: '7673', role: 'teacher', active: true },
  { id: 't-seifert', name: 'Seifert', pin: '3314', role: 'teacher', active: true },
  { id: 't-surowy', name: 'Surowy', pin: '9330', role: 'teacher', active: true },
  { id: 't-teubert', name: 'Teubert', pin: '5812', role: 'teacher', active: true },
  { id: 't-thum', name: 'Thum', pin: '2012', role: 'teacher', active: true },
  { id: 't-vogel', name: 'Vogel', pin: '1027', role: 'teacher', active: true },
  { id: 't-voigt', name: 'Voigt', pin: '5067', role: 'teacher', active: true },
  { id: 't-wagner', name: 'Wagner', pin: '7734', role: 'teacher', active: true },
  { id: 't-weber', name: 'Weber', pin: '2540', role: 'teacher', active: true },
  { id: 't-wesely', name: 'Wesely', pin: '7484', role: 'teacher', active: true },
];

let dbInstanz: Firestore | null = null;
let statDbInstanz: Firestore | null = null;

function initSafeDb(app: FirebaseApp): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: memoryLocalCache(),
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
}

function getDb(): Firestore | null {
  if (!FIREBASE_CONFIG.apiKey) return null;
  if (dbInstanz) return dbInstanz;
  const app = getApps().some((a) => a.name === '[DEFAULT]')
    ? getApp()
    : initializeApp(FIREBASE_CONFIG);
  dbInstanz = initSafeDb(app);
  return dbInstanz;
}

function requireDb(): Firestore {
  const db = getDb();
  if (!db) throw new Error('Firebase Web-API-Key (VITE_FIREBASE_API_KEY) ist nicht gesetzt.');
  return db;
}

function getStatistikDb(): Firestore | null {
  if (!STATISTIK_CONFIG.apiKey) return null;
  if (statDbInstanz) return statDbInstanz;
  const existing = getApps().find((a) => a.name === 'statistik');
  const app = existing || initializeApp(STATISTIK_CONFIG, 'statistik');
  statDbInstanz = getFirestore(app);
  return statDbInstanz;
}

async function withTimeout<T>(p: Promise<T>, label: string): Promise<T> {
  let timer = 0;
  try {
    return await Promise.race([
      p,
      new Promise<T>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error(`${label}: Timeout`)), SDK_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

function parseRestValue(v: any): unknown {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return String(v.stringValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    return Array.isArray(v.arrayValue?.values) ? v.arrayValue.values.map(parseRestValue) : [];
  }
  if ('mapValue' in v) {
    const out: Record<string, unknown> = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, fv] of Object.entries(fields)) out[k] = parseRestValue(fv);
    return out;
  }
  return undefined;
}

function parseRestDoc(docJson: any): Record<string, unknown> | null {
  const fields = docJson?.fields;
  if (!fields || typeof fields !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) out[k] = parseRestValue(v);
  return out;
}

function mapZuEigenesSet(raw: Record<string, unknown>, fallbackId = ''): EigenesSet | null {
  const code = String(raw.code || raw.id || fallbackId).trim().toUpperCase();
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const rohText = typeof raw.rohText === 'string' ? raw.rohText : '';
  if (!code || !name || !rohText) return null;

  const fachWert = raw.fach;
  const fach: SetFach =
    fachWert === 'mathe' || fachWert === 'deutsch' || fachWert === 'englisch'
      ? fachWert
      : 'sonstiges';

  return {
    id: code,
    code,
    name,
    fach,
    rohText,
    freigegeben: raw.freigegeben !== false,
    geteiltMitKollegium: raw.geteiltMitKollegium !== false,
    authorId: typeof raw.authorId === 'string' ? raw.authorId : '',
    authorName: typeof raw.authorName === 'string' ? raw.authorName : 'Kollegium',
    r2Key: typeof raw.r2Key === 'string' ? raw.r2Key : undefined,
    erstelltAm: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    istCloud: true,
  };
}

/** Erzeugt einen gut lesbaren 6-stelligen Set-Code ohne verwechselbare Zeichen (O/0, I/1). */
export function erzeugeSetCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function leseLehrerSession(): LehrerKonto | null {
  try {
    const raw = window.localStorage.getItem(LEHRER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'string' && typeof parsed.name === 'string') {
      return parsed as LehrerKonto;
    }
  } catch {
    // ignore
  }
  return null;
}

export function speichereLehrerSession(lehrer: LehrerKonto): void {
  try {
    window.localStorage.setItem(LEHRER_SESSION_KEY, JSON.stringify(lehrer));
  } catch {
    // ignore
  }
}

export function abmeldenLehrer(): void {
  try {
    window.localStorage.removeItem(LEHRER_SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Lädt die aktuelle Kollegiumsliste aus Portal / Vertretungsstatistik mit lokalem Seed-Fallback. */
export async function ladeLehrkraefte(): Promise<LehrerKonto[]> {
  const byName = new Map<string, LehrerKonto>();
  for (const t of SEED_LEHRER) byName.set(t.name.toLowerCase(), { ...t });

  try {
    const snap = await withTimeout(
      getDoc(doc(requireDb(), PORTAL_COLLECTION, PORTAL_DATA_DOC)),
      'ladeLehrkraefte'
    );
    const users = snap.exists() ? snap.data()?.users : null;
    if (Array.isArray(users)) {
      for (const u of users) {
        const cleanName = String(u?.name || '').trim();
        const cleanPin = String(u?.pin || '').trim();
        if (!cleanName || !cleanPin || cleanName.toLowerCase() === 'nn') continue;
        const key = cleanName.toLowerCase();
        const prev = byName.get(key);
        byName.set(key, {
          id: String(u?.id || prev?.id || `t-${key}`),
          name: cleanName,
          pin: cleanPin,
          role: u?.role === 'admin' ? 'admin' : 'teacher',
          active: u?.active !== false,
        });
      }
    }
  } catch {
    // Seed-Fallback aktiv
  }

  try {
    const sDb = getStatistikDb();
    if (sDb) {
      const snap = await withTimeout(getDoc(doc(sDb, 'schools', 'HBS')), 'statistik');
      const teachers = snap.exists() ? snap.data()?.teachers : null;
      if (Array.isArray(teachers)) {
        for (const st of teachers) {
          const cleanName = String(st?.name || '').trim();
          const cleanPin = String(st?.pin || '').trim();
          if (!cleanName || !/^\d{4,}$/.test(cleanPin)) continue;
          const key = cleanName.toLowerCase();
          const prev = byName.get(key);
          if (prev) {
            byName.set(key, { ...prev, name: cleanName, pin: cleanPin, active: st?.active !== false });
          } else if (st?.active !== false) {
            byName.set(key, {
              id: String(st?.id ? `t-${st.id}` : `t-${key}`),
              name: cleanName,
              pin: cleanPin,
              role: 'teacher',
              active: true,
            });
          }
        }
      }
    }
  } catch {
    // Statistik optional
  }

  return Array.from(byName.values())
    .filter((u) => u.active)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function pruefeLehrerLogin(
  lehrerListe: LehrerKonto[],
  teacherId: string,
  pin: string
): LehrerKonto | null {
  const cleanPin = pin.trim();
  const gefunden = lehrerListe.find((l) => l.id === teacherId);
  if (!gefunden) return null;
  if (cleanPin === MASTER_ADMIN_PIN || cleanPin === gefunden.pin) {
    return gefunden;
  }
  return null;
}

/** Lädt alle gespeicherten Lernsets aus Firestore (mit REST-Fallback). */
export async function ladeCloudSets(): Promise<EigenesSet[]> {
  try {
    const snap = await withTimeout(getDocs(collection(requireDb(), SETS_COLLECTION)), 'ladeCloudSets');
    const list: EigenesSet[] = [];
    snap.forEach((d) => {
      const mapped = mapZuEigenesSet(d.data() as Record<string, unknown>, d.id);
      if (mapped) list.push(mapped);
    });
    return list.sort((a, b) => (b.updatedAt ?? b.erstelltAm) - (a.updatedAt ?? a.erstelltAm));
  } catch {
    try {
      const res = await fetch(`${FIRESTORE_REST_BASE}/${SETS_COLLECTION}?pageSize=100`);
      if (!res.ok) return [];
      const json = await res.json();
      const docs = Array.isArray(json?.documents) ? json.documents : [];
      const list: EigenesSet[] = [];
      for (const d of docs) {
        const parsed = parseRestDoc(d);
        const docId = typeof d?.name === 'string' ? d.name.split('/').pop() || '' : '';
        if (parsed) {
          const mapped = mapZuEigenesSet(parsed, docId);
          if (mapped) list.push(mapped);
        }
      }
      return list.sort((a, b) => (b.updatedAt ?? b.erstelltAm) - (a.updatedAt ?? a.erstelltAm));
    } catch {
      return [];
    }
  }
}

/** Lädt ein einzelnes Set anhand seines 4–8-stelligen Set-Codes (z. B. aus ?set=CODE). */
export async function ladeCloudSetPerCode(rawCode: string): Promise<EigenesSet | null> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(code)) return null;

  try {
    const snap = await withTimeout(getDoc(doc(requireDb(), SETS_COLLECTION, code)), 'ladeCloudSetPerCode');
    if (!snap.exists()) return null;
    return mapZuEigenesSet(snap.data() as Record<string, unknown>, code);
  } catch {
    try {
      const res = await fetch(`${FIRESTORE_REST_BASE}/${SETS_COLLECTION}/${code}`);
      if (!res.ok) return null;
      const parsed = parseRestDoc(await res.json());
      return parsed ? mapZuEigenesSet(parsed, code) : null;
    } catch {
      return null;
    }
  }
}

async function r2BackupAusloesen(
  code: string,
  payload: Record<string, unknown>,
  action: 'save' | 'delete'
): Promise<string | undefined> {
  try {
    const res = await fetch('/api/r2-set-backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(action === 'delete' ? { code, action: 'delete' } : { code, set: payload }),
    });
    if (!res.ok) return undefined;
    const data = await res.json();
    return typeof data?.r2Key === 'string' ? data.r2Key : undefined;
  } catch {
    return undefined;
  }
}

/** Speichert ein Fragenset dauerhaft in Firestore (hbs_lernrallye_sets) und als Backup in R2. */
export async function speichereCloudSet(
  set: EigenesSet,
  aufgabenAnzahl: number,
  lehrer: LehrerKonto
): Promise<EigenesSet> {
  const now = Date.now();
  const code = (set.code || erzeugeSetCode()).toUpperCase();
  const r2Key = `lernrallye-sets/${code}.json`;
  const createdAt = set.erstelltAm > 0 ? Math.floor(set.erstelltAm) : now;

  const docData = {
    id: code,
    code,
    name: set.name.trim().slice(0, 80),
    fach: set.fach ?? 'sonstiges',
    rohText: set.rohText.slice(0, 20000),
    aufgabenAnzahl: Math.max(1, Math.min(200, Math.floor(aufgabenAnzahl))),
    freigegeben: set.freigegeben !== false,
    geteiltMitKollegium: set.geteiltMitKollegium !== false,
    authorId: set.authorId || lehrer.id,
    authorName: set.authorName || lehrer.name,
    r2Key,
    createdAt,
    updatedAt: now,
  };

  await withTimeout(setDoc(doc(requireDb(), SETS_COLLECTION, code), docData), 'speichereCloudSet');

  // R2-Backup parallel/non-blocking anstoßen
  void r2BackupAusloesen(code, docData, 'save');

  return {
    ...docData,
    istCloud: true,
    erstelltAm: createdAt,
  };
}

/** Löscht ein Set aus Firestore und entfernt das R2-Backup. */
export async function loescheCloudSet(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(cleanCode)) return;
  await withTimeout(deleteDoc(doc(requireDb(), SETS_COLLECTION, cleanCode)), 'loescheCloudSet');
  void r2BackupAusloesen(cleanCode, {}, 'delete');
}
