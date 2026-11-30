import type { Aufgabe, AufgabenQuelle, Einmaleins, Schwierigkeit, StufenKonfig } from './types';

export interface StufenEintrag {
  reihen: number[];
  faktoren: [number, number];
  stufe: StufenKonfig;
  kern?: boolean;
}

export const STUFEN: Record<Einmaleins, Record<Schwierigkeit, StufenEintrag>> = {
  klein: {
    leicht: {
      reihen: [1, 2, 3, 4, 5, 10],
      faktoren: [2, 10],
      stufe: { zeit: 10, minZeit: 6, start: 19, antworten: 3, maxAntworten: 3 },
    },
    mittel: {
      reihen: [2, 3, 4, 5, 6, 7, 8, 9, 10],
      faktoren: [2, 10],
      stufe: { zeit: 8, minZeit: 4.5, start: 22, antworten: 3, maxAntworten: 4 },
    },
    schwer: {
      reihen: [3, 4, 6, 6, 7, 7, 8, 8, 9, 9],
      faktoren: [3, 10],
      stufe: { zeit: 6, minZeit: 3.5, start: 25, antworten: 4, maxAntworten: 4 },
      kern: true,
    },
  },
  gross: {
    leicht: {
      reihen: [11, 12, 15, 20],
      faktoren: [2, 5],
      stufe: { zeit: 10, minZeit: 6, start: 19, antworten: 3, maxAntworten: 3 },
    },
    mittel: {
      reihen: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      faktoren: [2, 6],
      stufe: { zeit: 9, minZeit: 5, start: 22, antworten: 3, maxAntworten: 4 },
    },
    schwer: {
      reihen: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      faktoren: [2, 10],
      stufe: { zeit: 8, minZeit: 4.5, start: 25, antworten: 4, maxAntworten: 5 },
    },
  },
};

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function mische<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fmtZ(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function fmtK(n: number): string {
  return n < 0 ? `(−${Math.abs(n)})` : String(n);
}

function baueZahlAufgabe(
  schluessel: string,
  frage: string,
  loesung: string,
  zielNum: number,
  kandidaten: number[],
  anzahlAntworten: number,
  nurPositiv = true
): Aufgabe {
  const ziel = fmtZ(zielNum);
  const falsch: string[] = [];
  const seen = new Set<string>([ziel]);
  for (const k of mische(kandidaten)) {
    if (nurPositiv && k <= 0) continue;
    const s = fmtZ(k);
    if (seen.has(s)) continue;
    seen.add(s);
    falsch.push(s);
  }
  let offset = 1;
  while (falsch.length < anzahlAntworten - 1) {
    for (const d of [offset, -offset]) {
      const val = zielNum + d;
      if (nurPositiv && val <= 0) continue;
      const s = fmtZ(val);
      if (!seen.has(s)) {
        seen.add(s);
        falsch.push(s);
      }
    }
    offset++;
  }
  const antworten = mische([ziel, ...falsch.slice(0, anzahlAntworten - 1)]);
  return { schluessel, frage, loesung, antworten, richtig: antworten.indexOf(ziel) };
}

/** Erzeugt eine Einmaleins-Aufgabenquelle mit Wiederholungssperre und plausiblen Fehlantworten. */
export function erstelleQuelle(
  bereich: Einmaleins,
  reihen: number[],
  faktoren: [number, number] = [2, 10],
  kern = false
): AufgabenQuelle {
  const verlauf: string[] = [];
  const pool =
    reihen.length > 0
      ? reihen
      : bereich === 'klein'
        ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
        : [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let a = 1;
      let b = 1;
      let schluessel = '';

      for (let versuch = 0; versuch < 25; versuch++) {
        if (kern) {
          a = Math.random() < 0.85 ? randInt(6, 9) : randInt(3, 4);
          b = Math.random() < 0.8 ? randInt(6, 9) : randInt(3, 5);
        } else {
          a = pool[Math.floor(Math.random() * pool.length)];
          b = Math.random() < 0.06 ? 1 : randInt(faktoren[0], faktoren[1]);
        }
        schluessel = `${Math.min(a, b)}x${Math.max(a, b)}`;
        if (!verlauf.includes(schluessel)) break;
      }

      verlauf.push(schluessel);
      if (verlauf.length > (kern ? 3 : 6)) verlauf.shift();

      const [links, rechts] = Math.random() < 0.5 ? [a, b] : [b, a];
      const produkt = a * b;
      const kandidaten = [
        (a + 1) * b,
        (a - 1) * b,
        a * (b + 1),
        a * (b - 1),
        produkt + 10,
        produkt - 10,
        produkt + 1,
        produkt - 1,
        produkt + 2,
        a + b,
        produkt + a,
        produkt - b,
      ];
      if (produkt >= 10 && produkt < 100 && produkt % 11 !== 0) {
        kandidaten.push(Number(String(produkt).split('').reverse().join('')));
      }

      return baueZahlAufgabe(
        schluessel,
        `${links} · ${rechts} = ?`,
        `${links} · ${rechts} = ${produkt}`,
        produkt,
        kandidaten,
        anzahlAntworten,
        true
      );
    },
  };
}

function erstelleDivisionQuelle(schwierigkeit: Schwierigkeit): AufgabenQuelle {
  const teilerPool =
    schwierigkeit === 'leicht'
      ? [2, 3, 4, 5, 10]
      : schwierigkeit === 'mittel'
        ? [2, 3, 4, 5, 6, 7, 8, 9, 10]
        : [3, 4, 6, 7, 8, 9, 12, 15];
  const verlauf: string[] = [];

  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let teiler = 2;
      let erg = 2;
      let schluessel = '';
      for (let i = 0; i < 25; i++) {
        teiler = teilerPool[Math.floor(Math.random() * teilerPool.length)];
        erg = randInt(2, schwierigkeit === 'schwer' ? 15 : 10);
        schluessel = `div:${teiler}x${erg}`;
        if (!verlauf.includes(schluessel)) break;
      }
      verlauf.push(schluessel);
      if (verlauf.length > 6) verlauf.shift();

      const dividend = teiler * erg;
      const kandidaten = [erg + 1, erg - 1, erg + 2, erg - 2, teiler, erg + 10, erg * 2];
      return baueZahlAufgabe(
        schluessel,
        `${dividend} : ${teiler} = ?`,
        `${dividend} : ${teiler} = ${erg}`,
        erg,
        kandidaten,
        anzahlAntworten,
        true
      );
    },
  };
}

function erstelleQuadratQuelle(schwierigkeit: Schwierigkeit): AufgabenQuelle {
  const eintraege: Array<{ key: string; frage: string; ziel: number; falsch: number[] }> = [];
  const maxN = schwierigkeit === 'leicht' ? 12 : schwierigkeit === 'mittel' ? 20 : 25;
  const minN = schwierigkeit === 'schwer' ? 6 : 2;
  for (let n = minN; n <= maxN; n++) {
    const q = n * n;
    eintraege.push({
      key: `sq:${n}`,
      frage: `${n}² = ?`,
      ziel: q,
      falsch: [n * 2, (n + 1) * (n + 1), (n - 1) * (n - 1), q + 10, q - 10, q + n],
    });
  }
  if (schwierigkeit !== 'leicht') {
    const potenzen: Array<[number, number]> = [
      [2, 3], [2, 4], [2, 5], [2, 6], [3, 3], [10, 3],
      ...(schwierigkeit === 'schwer' ? ([[2, 7], [2, 8], [3, 4], [5, 3], [10, 4]] as [number, number][]) : []),
    ];
    const sup: Record<number, string> = { 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸' };
    for (const [b, e] of potenzen) {
      const val = b ** e;
      eintraege.push({
        key: `pow:${b}^${e}`,
        frage: `${b}${sup[e]} = ?`,
        ziel: val,
        falsch: [b * e, b ** (e - 1), b ** (e + 1), val + b, val - b, val + 10],
      });
    }
  }
  const verlauf: string[] = [];
  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let wahl = eintraege[0];
      for (let i = 0; i < 20; i++) {
        const cand = eintraege[Math.floor(Math.random() * eintraege.length)];
        wahl = cand;
        if (!verlauf.includes(cand.key)) break;
      }
      verlauf.push(wahl.key);
      if (verlauf.length > 6) verlauf.shift();
      return baueZahlAufgabe(
        wahl.key,
        wahl.frage,
        wahl.frage.replace('?', String(wahl.ziel)),
        wahl.ziel,
        wahl.falsch,
        anzahlAntworten,
        true
      );
    },
  };
}

function erstelleGanzeQuelle(schwierigkeit: Schwierigkeit): AufgabenQuelle {
  const verlauf: string[] = [];
  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let a = 0;
      let b = 0;
      let op: '+' | '-' | '*' = '-';
      let erg = 0;
      let frage = '';
      let key = '';

      for (let i = 0; i < 20; i++) {
        if (schwierigkeit === 'leicht') {
          a = randInt(-9, 12);
          b = randInt(2, 15);
          op = Math.random() < 0.5 ? '+' : '-';
          if (op === '+' && a >= 0) a = -randInt(2, 10);
          erg = op === '+' ? a + b : a - b;
          frage = `${fmtZ(a)} ${op === '+' ? '+' : '−'} ${b} = ?`;
        } else if (schwierigkeit === 'mittel') {
          a = randInt(-18, 16);
          b = randInt(-16, 16);
          if (b === 0) b = -4;
          op = Math.random() < 0.5 ? '+' : '-';
          erg = op === '+' ? a + b : a - b;
          frage = `${fmtZ(a)} ${op === '+' ? '+' : '−'} ${fmtK(b)} = ?`;
        } else {
          if (Math.random() < 0.55) {
            op = '*';
            a = randInt(-9, 9) || -4;
            b = randInt(-9, -2);
            if (Math.random() < 0.4) [a, b] = [b, Math.abs(a) || 3];
            erg = a * b;
            frage = `${fmtK(a)} · ${fmtK(b)} = ?`;
          } else {
            a = randInt(-25, 20);
            b = randInt(-20, -2);
            op = '-';
            erg = a - b;
            frage = `${fmtZ(a)} − ${fmtK(b)} = ?`;
          }
        }
        key = `ganz:${frage}`;
        if (!verlauf.includes(key)) break;
      }
      verlauf.push(key);
      if (verlauf.length > 6) verlauf.shift();

      const falsch = [
        -erg,
        erg + 2,
        erg - 2,
        erg + 10,
        erg - 10,
        op === '*' ? -(Math.abs(a) + Math.abs(b)) : a + b,
        erg + 1,
        erg - 1,
      ];
      return baueZahlAufgabe(
        key,
        frage,
        frage.replace('?', fmtZ(erg)),
        erg,
        falsch,
        anzahlAntworten,
        false
      );
    },
  };
}

interface BruchEintrag {
  id: string;
  stufe: 1 | 2 | 3;
  frage: string;
  richtig: string;
  falsch: string[];
}

const BRUCH_POOL: BruchEintrag[] = [
  { id: 'p1', stufe: 1, frage: '50 % von 40 = ?', richtig: '20', falsch: ['10', '25', '80', '15'] },
  { id: 'p2', stufe: 1, frage: '50 % von 60 = ?', richtig: '30', falsch: ['15', '20', '40', '12'] },
  { id: 'p3', stufe: 1, frage: '25 % von 40 = ?', richtig: '10', falsch: ['20', '15', '8', '5'] },
  { id: 'p4', stufe: 1, frage: '25 % von 80 = ?', richtig: '20', falsch: ['40', '16', '25', '10'] },
  { id: 'p5', stufe: 1, frage: '10 % von 90 = ?', richtig: '9', falsch: ['10', '18', '45', '81'] },
  { id: 'p6', stufe: 1, frage: '10 % von 150 = ?', richtig: '15', falsch: ['10', '30', '5', '25'] },
  { id: 'p7', stufe: 1, frage: '1/2 = ? %', richtig: '50 %', falsch: ['25 %', '20 %', '75 %', '40 %'] },
  { id: 'p8', stufe: 1, frage: '1/4 = ? %', richtig: '25 %', falsch: ['20 %', '40 %', '50 %', '15 %'] },
  { id: 'p9', stufe: 1, frage: '1/10 = ? %', richtig: '10 %', falsch: ['1 %', '20 %', '5 %', '25 %'] },
  { id: 'p10', stufe: 1, frage: '1/2 + 1/2 = ?', richtig: '1', falsch: ['1/4', '2/4', '2', '3/2'] },
  { id: 'p11', stufe: 2, frage: '75 % von 40 = ?', richtig: '30', falsch: ['20', '25', '35', '10'] },
  { id: 'p12', stufe: 2, frage: '20 % von 50 = ?', richtig: '10', falsch: ['20', '25', '5', '15'] },
  { id: 'p13', stufe: 2, frage: '20 % von 150 = ?', richtig: '30', falsch: ['20', '15', '40', '25'] },
  { id: 'p14', stufe: 2, frage: '3/4 = ? %', richtig: '75 %', falsch: ['60 %', '70 %', '80 %', '25 %'] },
  { id: 'p15', stufe: 2, frage: '1/5 = ? %', richtig: '20 %', falsch: ['25 %', '15 %', '50 %', '5 %'] },
  { id: 'p16', stufe: 2, frage: '1/2 + 1/4 = ?', richtig: '3/4', falsch: ['2/6', '1/6', '2/4', '1/8'] },
  { id: 'p17', stufe: 2, frage: '1 − 1/4 = ?', richtig: '3/4', falsch: ['1/4', '2/4', '1/2', '3/5'] },
  { id: 'p18', stufe: 2, frage: '0,5 als Bruch?', richtig: '1/2', falsch: ['1/5', '2/5', '1/4', '5/100'] },
  { id: 'p19', stufe: 3, frage: '15 % von 200 = ?', richtig: '30', falsch: ['15', '20', '40', '45'] },
  { id: 'p20', stufe: 3, frage: '30 % von 90 = ?', richtig: '27', falsch: ['30', '18', '24', '36'] },
  { id: 'p21', stufe: 3, frage: '2/5 = ? %', richtig: '40 %', falsch: ['20 %', '25 %', '50 %', '60 %'] },
  { id: 'p22', stufe: 3, frage: '3/5 = ? %', richtig: '60 %', falsch: ['35 %', '50 %', '75 %', '40 %'] },
  { id: 'p23', stufe: 3, frage: '0,25 als Bruch?', richtig: '1/4', falsch: ['1/2', '2/5', '1/5', '3/4'] },
  { id: 'p24', stufe: 3, frage: '1/3 + 1/6 = ?', richtig: '1/2', falsch: ['2/9', '1/9', '2/6', '3/6'] },
  { id: 'p25', stufe: 3, frage: '40 % von 120 = ?', richtig: '48', falsch: ['40', '36', '52', '24'] },
];

function erstelleProzentQuelle(schwierigkeit: Schwierigkeit): AufgabenQuelle {
  const maxS = schwierigkeit === 'leicht' ? 1 : schwierigkeit === 'mittel' ? 2 : 3;
  const pool = BRUCH_POOL.filter((e) => e.stufe <= maxS);
  const verlauf: string[] = [];

  return {
    naechste(anzahlAntworten: number): Aufgabe {
      let wahl = pool[0];
      for (let i = 0; i < 20; i++) {
        const cand = pool[Math.floor(Math.random() * pool.length)];
        wahl = cand;
        if (!verlauf.includes(cand.id)) break;
      }
      verlauf.push(wahl.id);
      if (verlauf.length > 6) verlauf.shift();

      const antworten = mische([
        wahl.richtig,
        ...mische(wahl.falsch).slice(0, Math.min(anzahlAntworten - 1, wahl.falsch.length)),
      ]);
      return {
        schluessel: wahl.id,
        frage: wahl.frage,
        loesung: wahl.frage.replace('?', wahl.richtig),
        antworten,
        richtig: antworten.indexOf(wahl.richtig),
      };
    },
  };
}

/** Wählt den passenden Mathe-Generator anhand der Thema-ID. */
export function erstelleMatheQuelle(themaId: string, schwierigkeit: Schwierigkeit): AufgabenQuelle {
  if (themaId === 'mathe-klein') {
    const cfg = STUFEN.klein[schwierigkeit];
    return erstelleQuelle('klein', cfg.reihen, cfg.faktoren, cfg.kern);
  }
  if (themaId === 'mathe-gross') {
    const cfg = STUFEN.gross[schwierigkeit];
    return erstelleQuelle('gross', cfg.reihen, cfg.faktoren, cfg.kern);
  }
  if (themaId === 'mathe-division') return erstelleDivisionQuelle(schwierigkeit);
  if (themaId === 'mathe-quadrate') return erstelleQuadratQuelle(schwierigkeit);
  if (themaId === 'mathe-ganze') return erstelleGanzeQuelle(schwierigkeit);
  if (themaId === 'mathe-prozent') return erstelleProzentQuelle(schwierigkeit);

  const unter = [
    erstelleMatheQuelle('mathe-klein', schwierigkeit),
    erstelleMatheQuelle('mathe-division', schwierigkeit),
    erstelleMatheQuelle('mathe-quadrate', schwierigkeit),
    erstelleMatheQuelle('mathe-ganze', schwierigkeit),
    erstelleMatheQuelle('mathe-prozent', schwierigkeit),
  ];
  return {
    naechste: (n: number) => unter[Math.floor(Math.random() * unter.length)].naechste(n),
  };
}

/** Mischt die Antwortoptionen einer Aufgabe für spätere Wiederholung neu. */
export function mischeAntworten(aufgabe: Aufgabe): Aufgabe {
  const ziel = aufgabe.antworten[aufgabe.richtig];
  const antworten = mische(aufgabe.antworten);
  return {
    ...aufgabe,
    antworten,
    richtig: antworten.indexOf(ziel),
  };
}
