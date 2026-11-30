import { describe, expect, it } from 'vitest';
import { parseRekorde } from '../../storage/rallyeStorage';

describe('rallyeStorage', () => {
  it('parst valide Rekorddaten inkl. neuer Fächer-Keys, Welt, Lackierung und eigener Sets', () => {
    const raw = JSON.stringify({
      zeit: {
        'r-klein-mittel-mittel': 142.8,
        'r-mathe-ganze-schwer-stark': 98.2,
        'r-invalid-key': 50,
        'r-klein-leicht-leicht': -10,
        'r-gross-schwer-stark': 999999,
      },
      punkte: {
        'f-klein-mittel': 12340.6,
        'f-en-vokabeln-leicht': 4200,
        __proto__: 999,
        'f-u': 500,
      },
      welt: 'neon',
      lack: 'amber-gold',
      eigeneSets: [
        { id: 'set1', name: 'Unit 4', rohText: 'cat ; Katze ; Hund', erstelltAm: 1700000000000 },
        { id: '', name: 'ungültig', rohText: 'x ; y', erstelltAm: 1700000000000 },
      ],
    });
    const parsed = parseRekorde(raw);
    expect(parsed.zeit).toEqual({
      'r-klein-mittel-mittel': 142,
      'r-mathe-ganze-schwer-stark': 98,
    });
    expect(parsed.punkte).toEqual({
      'f-klein-mittel': 12340,
      'f-en-vokabeln-leicht': 4200,
    });
    expect(parsed.welt).toBe('neon');
    expect(parsed.lack).toBe('amber-gold');
    expect(parsed.eigeneSets).toEqual([
      { id: 'set1', name: 'Unit 4', rohText: 'cat ; Katze ; Hund', erstelltAm: 1700000000000 },
    ]);
  });

  it('filtert unbekannte Welt-/Lack-IDs heraus und liefert leere Rekorde bei kaputtem JSON', () => {
    const fallback = parseRekorde(JSON.stringify({ welt: 'mars', lack: 'pink' }));
    expect(fallback.welt).toBeUndefined();
    expect(fallback.lack).toBeUndefined();
    expect(parseRekorde('{kaputt')).toEqual({ zeit: {}, punkte: {}, eigeneSets: [] });
    expect(parseRekorde('')).toEqual({ zeit: {}, punkte: {}, eigeneSets: [] });
  });
});
