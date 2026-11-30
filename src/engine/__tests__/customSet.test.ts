import { describe, expect, it } from 'vitest';
import {
  BEISPIEL_SET_TEXT,
  erstelleEigeneQuelle,
  parseEigenesSetText,
  parseRohAufgaben,
  serialisiereAufgaben,
} from '../topics/customSet';

describe('customSet', () => {
  it('parst Beispieltext inkl. 2- und 3-Spalten-Zeilen und ignoriert Kommentare', () => {
    const eintraege = parseEigenesSetText(BEISPIEL_SET_TEXT);
    expect(eintraege).toHaveLength(6);
    expect(eintraege[0].frage).toBe('der Hund (EN)');
    expect(eintraege[0].richtig).toBe('dog');
    expect(eintraege[0].falsch).toEqual(['cat', 'bird']);
    expect(eintraege[2].falsch).toEqual(['das']);
  });

  it('ergänzt bei 2-Spalten-Sets automatische Distraktoren aus dem gleichen Set', () => {
    const roh = ['# Kommentar', 'Montag ; Monday', 'Dienstag ; Tuesday', 'Mittwoch ; Wednesday'].join(
      '\n'
    );
    const eintraege = parseEigenesSetText(roh);
    expect(eintraege).toHaveLength(3);
    for (const e of eintraege) {
      expect(e.falsch.length).toBeGreaterThanOrEqual(1);
      expect(e.falsch).not.toContain(e.richtig);
    }

    const quelle = erstelleEigeneQuelle(roh);
    const aufgabe = quelle.naechste(3);
    expect(aufgabe.antworten).toHaveLength(3);
    expect(new Set(aufgabe.antworten).size).toBe(3);
  });

  it('liefert auch bei ungültigem Input einen sicheren Fallback ohne Absturz', () => {
    const quelle = erstelleEigeneQuelle('nur eine spalte');
    const a = quelle.naechste(3);
    expect(a.antworten.length).toBeGreaterThanOrEqual(2);
    expect(a.antworten[a.richtig]).toBe('OK');
  });

  it('unterstützt einfaches =- und →-Format sowie Roundtrip für den Karten-Editor', () => {
    const karten = parseRohAufgaben('Hund = dog\nKatze → cat\n12 · 12 = ? ; 144 ; 124');
    expect(karten).toHaveLength(3);
    expect(karten[0]).toMatchObject({ frage: 'Hund', richtig: 'dog', falsch: [] });
    expect(karten[1]).toMatchObject({ frage: 'Katze', richtig: 'cat', falsch: [] });
    expect(karten[2]).toMatchObject({ frage: '12 · 12 = ?', richtig: '144', falsch: ['124'] });

    const serialisiert = serialisiereAufgaben(karten);
    expect(parseRohAufgaben(serialisiert)).toHaveLength(3);
  });
});
