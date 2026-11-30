import type { Aufgabe, AufgabenQuelle } from '../types';
import { mischeListe } from './poolHelper';

export interface CustomAufgabe {
  id: string;
  frage: string;
  richtig: string;
  falsch: string[];
}

export const BEISPIEL_AUFGABEN: Array<{ frage: string; richtig: string; falsch: string[] }> = [
  { frage: 'der Hund (EN)', richtig: 'dog', falsch: ['cat', 'bird'] },
  { frage: 'das Buch (EN)', richtig: 'book', falsch: ['bag', 'pen'] },
  { frage: 'Ich hoffe, ___ du kommst.', richtig: 'dass', falsch: ['das'] },
  { frage: 'Präteritum: gehen', richtig: 'ging', falsch: ['gehte', 'gegangen'] },
  { frage: '12 · 12 = ?', richtig: '144', falsch: ['124', '142'] },
  { frage: 'Capital of France', richtig: 'Paris', falsch: ['London', 'Berlin'] },
];

export const BEISPIEL_SET_TEXT = BEISPIEL_AUFGABEN.map((a) =>
  [a.frage, a.richtig, ...a.falsch].join(' ; ')
).join('\n');

function splitZeile(zeile: string): string[] {
  if (zeile.includes(';')) return zeile.split(';').map((s) => s.trim()).filter(Boolean);
  if (zeile.includes('\t')) return zeile.split('\t').map((s) => s.trim()).filter(Boolean);
  if (zeile.includes('|')) return zeile.split('|').map((s) => s.trim()).filter(Boolean);
  if (zeile.includes('→')) return zeile.split('→').map((s) => s.trim()).filter(Boolean);
  if (zeile.includes('->')) return zeile.split('->').map((s) => s.trim()).filter(Boolean);
  if (zeile.includes('=') && !/=\s*\?/.test(zeile)) {
    return zeile.split('=').map((s) => s.trim()).filter(Boolean);
  }
  return [zeile.trim()].filter(Boolean);
}

/** Parst Rohtext für den Editor, ohne fehlende Falschantworten automatisch aufzufüllen. */
export function parseRohAufgaben(rohText: string): CustomAufgabe[] {
  const zeilen = rohText
    .split(/\r?\n/)
    .map((z) => z.trim())
    .filter((z) => z.length > 0 && !z.startsWith('#'));

  return zeilen
    .map((z, idx) => {
      const teile = splitZeile(z);
      if (teile.length < 2) return null;
      const [frage, richtig, ...rest] = teile;
      const falsch = rest.filter((f, i, arr) => f !== richtig && arr.indexOf(f) === i).slice(0, 4);
      return { id: `custom-${idx}`, frage, richtig, falsch };
    })
    .filter((e): e is CustomAufgabe => e !== null);
}

/** Wandelt Editor-Karten in das kompakte Textformat um. */
export function serialisiereAufgaben(
  aufgaben: Array<{ frage: string; richtig: string; falsch: string[] }>
): string {
  return aufgaben
    .map((a) => {
      const f = a.frage.trim();
      const r = a.richtig.trim();
      if (!f || !r) return '';
      const dist = a.falsch.map((x) => x.trim()).filter((x) => x.length > 0 && x !== r);
      return [f, r, ...dist.slice(0, 4)].join(' ; ');
    })
    .filter(Boolean)
    .join('\n');
}

/**
 * Parst ein benutzerdefiniertes Set („Frage ; Richtig ; Falsch 1 ; Falsch 2“ pro Zeile).
 * Zeilen ohne eigene Falschantworten erhalten automatisch Distraktoren aus anderen Antworten des Sets.
 */
export function parseEigenesSetText(rohText: string): CustomAufgabe[] {
  const vorab = parseRohAufgaben(rohText);
  const alleAntworten = vorab.map((e) => e.richtig);

  return vorab
    .map((e) => {
      if (e.falsch.length >= 1) return e;
      const auto = alleAntworten.filter(
        (a, i, arr) => a !== e.richtig && arr.indexOf(a) === i
      );
      return { ...e, falsch: mischeListe(auto).slice(0, 2) };
    })
    .filter((e) => e.falsch.length >= 1);
}

export function erstelleEigeneQuelle(rohText: string): AufgabenQuelle {
  const eintraege = parseEigenesSetText(rohText);
  const sicher =
    eintraege.length > 0
      ? eintraege
      : [{ id: 'fallback', frage: 'Kein gültiges Set', richtig: 'OK', falsch: ['Zurück'] }];

  const fenster = Math.min(8, Math.max(1, sicher.length - 1));
  const verlauf: string[] = [];

  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let wahl = sicher[0];
      for (let i = 0; i < 20; i++) {
        const cand = sicher[Math.floor(Math.random() * sicher.length)];
        wahl = cand;
        if (!verlauf.includes(cand.id)) break;
      }
      verlauf.push(wahl.id);
      if (verlauf.length > fenster) verlauf.shift();

      const maxSpuren = Math.min(Math.max(2, anzahlAntworten), 1 + wahl.falsch.length, 4);
      const antworten = mischeListe([
        wahl.richtig,
        ...mischeListe(wahl.falsch).slice(0, maxSpuren - 1),
      ]);

      return {
        schluessel: wahl.id,
        frage: wahl.frage,
        loesung: `${wahl.frage} → ${wahl.richtig}`,
        antworten,
        richtig: antworten.indexOf(wahl.richtig),
      };
    },
  };
}
