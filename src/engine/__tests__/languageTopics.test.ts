import { describe, expect, it } from 'vitest';
import { erstelleSpielKonfig, themenFuerFach } from '../topics/registry';

describe('languageTopics', () => {
  it('erzeugt gültige Deutsch- und Englisch-Aufgaben in allen Schwierigkeitsstufen', () => {
    const sprachThemen = [...themenFuerFach('deutsch'), ...themenFuerFach('englisch')];
    expect(sprachThemen.length).toBeGreaterThanOrEqual(10);

    for (const thema of sprachThemen) {
      for (const schw of ['leicht', 'mittel', 'schwer'] as const) {
        const { stufe, quelle } = erstelleSpielKonfig(thema.id, schw);
        expect(stufe.zeit).toBeGreaterThanOrEqual(8);

        for (let i = 0; i < 15; i++) {
          const a = quelle.naechste(stufe.antworten);
          expect(a.frage.trim().length).toBeGreaterThan(2);
          expect(a.loesung.trim().length).toBeGreaterThan(2);
          expect(a.antworten.length).toBeGreaterThanOrEqual(2);
          expect(a.antworten.length).toBeLessThanOrEqual(stufe.antworten);
          expect(new Set(a.antworten).size).toBe(a.antworten.length);
          expect(a.richtig).toBeGreaterThanOrEqual(0);
          expect(a.richtig).toBeLessThan(a.antworten.length);
        }
      }
    }
  });

  it('nutzt bei binären das/dass-Aufgaben genau 2 breite Antwortspuren', () => {
    const { stufe, quelle } = erstelleSpielKonfig('de-fallen', 'leicht');
    let zweispurig = 0;
    for (let i = 0; i < 30; i++) {
      const a = quelle.naechste(stufe.antworten);
      if (a.antworten.length === 2) zweispurig++;
    }
    expect(zweispurig).toBeGreaterThan(0);
  });
});
