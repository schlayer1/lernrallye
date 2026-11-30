import { describe, expect, it } from 'vitest';
import {
  erstelleMatheQuelle,
  erstelleQuelle,
  mischeAntworten,
  STUFEN,
} from '../mathQuestions';
import { erstelleSpielKonfig } from '../topics/registry';

describe('mathQuestions', () => {
  it('erzeugt korrekte Einmaleins-Aufgaben mit eindeutigen Antwortoptionen', () => {
    const cfg = STUFEN.klein.mittel;
    const quelle = erstelleQuelle('klein', cfg.reihen, cfg.faktoren, cfg.kern);

    for (let i = 0; i < 40; i++) {
      const a = quelle.naechste(4);
      expect(a.antworten).toHaveLength(4);
      expect(new Set(a.antworten).size).toBe(4);
      expect(a.richtig).toBeGreaterThanOrEqual(0);
      expect(a.richtig).toBeLessThan(4);
      expect(a.frage.endsWith(' = ?')).toBe(true);

      const [x, y] = a.frage.replace(' = ?', '').split(' · ').map(Number);
      expect(a.antworten[a.richtig]).toBe(String(x * y));
      expect(a.loesung).toBe(`${x} · ${y} = ${x * y}`);
    }
  });

  it('unterstützt 5 Antwortspuren im Großen 1x1 Schwer', () => {
    const cfg = STUFEN.gross.schwer;
    const quelle = erstelleQuelle('gross', cfg.reihen, cfg.faktoren, cfg.kern);
    const a = quelle.naechste(5);
    expect(a.antworten).toHaveLength(5);
    expect(new Set(a.antworten).size).toBe(5);
  });

  it('behält bei mischeAntworten die korrekte Lösung und Index-Zuordnung bei', () => {
    const quelle = erstelleQuelle('klein', [6, 7], [2, 10], true);
    const original = quelle.naechste(4);
    const richtigText = original.antworten[original.richtig];
    const gemischt = mischeAntworten(original);
    expect(gemischt.antworten[gemischt.richtig]).toBe(richtigText);
    expect(gemischt.antworten).toHaveLength(original.antworten.length);
  });

  it('deckt alle erweiterten Sek-I-Mathe-Themen mit eindeutigen Antworten ab', () => {
    const themen = [
      'mathe-klein',
      'mathe-gross',
      'mathe-division',
      'mathe-quadrate',
      'mathe-ganze',
      'mathe-prozent',
      'mathe-mix',
    ] as const;

    for (const thema of themen) {
      for (const schw of ['leicht', 'mittel', 'schwer'] as const) {
        const { stufe } = erstelleSpielKonfig(thema, schw);
        const quelle = erstelleMatheQuelle(thema, schw);
        for (let i = 0; i < 12; i++) {
          const a = quelle.naechste(stufe.antworten);
          expect(a.frage.length).toBeGreaterThan(2);
          expect(a.loesung.length).toBeGreaterThan(2);
          expect(a.antworten).toHaveLength(stufe.antworten);
          expect(new Set(a.antworten).size).toBe(stufe.antworten);
          expect(a.richtig).toBeGreaterThanOrEqual(0);
          expect(a.richtig).toBeLessThan(a.antworten.length);
        }
      }
    }
  });
});
