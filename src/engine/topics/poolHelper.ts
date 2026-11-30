import type { Aufgabe, AufgabenQuelle, Schwierigkeit } from '../types';

export interface PoolEintrag {
  id: string;
  stufe: 1 | 2 | 3;
  frage: string;
  richtig: string;
  falsch: string[];
  loesung?: string;
}

export function mischeListe<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Gemeinsamer Aufgaben-Generator für Sprach- und Wissens-Pools.
 * Nutzt bei binären Fragen (1 Falschantwort) automatisch 2 breite Spuren, sonst bis zu 3.
 */
export function erstellePoolQuelle(
  eintraege: PoolEintrag[],
  schwierigkeit: Schwierigkeit
): AufgabenQuelle {
  const gefiltert =
    schwierigkeit === 'leicht'
      ? eintraege.filter((e) => e.stufe <= 1)
      : schwierigkeit === 'mittel'
        ? eintraege.filter((e) => e.stufe <= 2)
        : eintraege;

  const pool =
    gefiltert.length >= 2
      ? gefiltert
      : eintraege.filter((e) => e.stufe <= 2).length >= 2
        ? eintraege.filter((e) => e.stufe <= 2)
        : eintraege;

  const fenster = Math.min(8, Math.max(1, pool.length - 1));
  const verlauf: string[] = [];

  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let wahl = pool[0];
      for (let versuch = 0; versuch < 25; versuch++) {
        let cand: PoolEintrag;
        if (schwierigkeit === 'schwer' && Math.random() < 0.75) {
          const schwerPool = pool.filter((e) => e.stufe >= 2);
          const aktiv = schwerPool.length > 0 ? schwerPool : pool;
          cand = aktiv[Math.floor(Math.random() * aktiv.length)];
        } else {
          cand = pool[Math.floor(Math.random() * pool.length)];
        }
        wahl = cand;
        if (!verlauf.includes(cand.id)) break;
      }

      verlauf.push(wahl.id);
      if (verlauf.length > fenster) verlauf.shift();

      const eindeutigeFalsche = wahl.falsch.filter(
        (f, i, self) => f !== wahl.richtig && self.indexOf(f) === i
      );
      const zielSpuren =
        eindeutigeFalsche.length === 1
          ? 2
          : Math.min(Math.max(2, anzahlAntworten), 3, 1 + eindeutigeFalsche.length);

      const antworten = mischeListe([
        wahl.richtig,
        ...mischeListe(eindeutigeFalsche).slice(0, zielSpuren - 1),
      ]);

      return {
        schluessel: wahl.id,
        frage: wahl.frage,
        loesung: wahl.loesung ?? `${wahl.frage} → ${wahl.richtig}`,
        antworten,
        richtig: antworten.indexOf(wahl.richtig),
      };
    },
  };
}
