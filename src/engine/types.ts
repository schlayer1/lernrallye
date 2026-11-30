export type Modus = 'frei' | 'rennen';
export type Einmaleins = 'klein' | 'gross';
export type Schwierigkeit = 'leicht' | 'mittel' | 'schwer';
export type FahrzeugArt = 'kart' | 'motorrad';
export type GegnerStaerke = 'leicht' | 'mittel' | 'stark';
export type Fach = 'mathe' | 'deutsch' | 'englisch' | 'eigen';
export type SetFach = 'mathe' | 'deutsch' | 'englisch' | 'sonstiges';
export type WeltId = 'alpen' | 'wueste' | 'neon' | 'schnee';
export type LackId = 'hbs-blau' | 'rallye-rot' | 'amber-gold' | 'teal-turbo' | 'violett-flash';

export interface ThemaMeta {
  id: string;
  fach: Fach;
  name: string;
  kurz: string;
  istSprache: boolean;
}

export interface EigenesSet {
  id: string;
  name: string;
  rohText: string;
  erstelltAm: number;
  code?: string;
  fach?: SetFach;
  freigegeben?: boolean;
  geteiltMitKollegium?: boolean;
  authorId?: string;
  authorName?: string;
  r2Key?: string;
  updatedAt?: number;
  istCloud?: boolean;
}

export interface Aufgabe {
  schluessel: string;
  frage: string;
  loesung: string;
  antworten: string[];
  richtig: number;
}

export interface AufgabenQuelle {
  naechste: (anzahlAntworten: number) => Aufgabe;
}

export interface StufenKonfig {
  zeit: number;
  minZeit: number;
  start: number;
  antworten: number;
  maxAntworten: number;
}

export interface SpielEinstellung {
  stufe: StufenKonfig;
  quelle: AufgabenQuelle;
  fahrzeug: FahrzeugArt;
  modus?: Modus;
  gegner?: GegnerStaerke;
  streckenSaat?: number;
  vorschau?: boolean;
  natur?: Record<string, NaturModell> | null;
  welt?: WeltId;
  lack?: LackId;
}

export interface NaturTeil {
  geometrie: import('three').BufferGeometry;
  material: import('three').Material;
}

export interface NaturModell {
  teile: NaturTeil[];
  hoehe: number;
}

export interface ErgebnisInfo {
  richtig: boolean;
  verpasst: boolean;
  aufgabe: Aufgabe;
  punkte: number;
  serie: number;
  geschuetzt: boolean;
}

export interface BildInfo {
  kmh: number;
  rest: number | null;
  sekunden: number | null;
  boost: number;
  luft: boolean;
  spur: number | null;
  restMeter: number | null;
  x: number;
  y: number;
  hx: number;
  hy: number;
}

export interface SpielStatistik {
  modus: Modus;
  platz: number | null;
  teilnehmer: number;
  zeit: number;
  punkte: number;
  richtig: number;
  falsch: number;
  level: number;
  besteSerie: number;
  hoechstKmh: number;
  muenzen: number;
  tricks: number;
  fehler: string[];
}

export interface EngineEvents {
  frage?: (aufgabe: Aufgabe, nummer: number) => void;
  ergebnis?: (info: ErgebnisInfo) => void;
  punkte?: (punkte: number) => void;
  countdown?: (wert: number | null) => void;
  schild?: (aktiv: boolean) => void;
  leben?: (leben: number) => void;
  level?: (level: number) => void;
  trick?: (text: string, punkte: number, kombo: number) => void;
  trickTeil?: (text: string) => void;
  bruch?: () => void;
  ende?: (stat: SpielStatistik) => void;
  platz?: (platz: number, von: number) => void;
  meldung?: (text: string, positiv: boolean) => void;
  bild?: (info: BildInfo) => void;
}
