import React, { useEffect, useMemo, useState } from 'react';
import {
  BEISPIEL_AUFGABEN,
  parseEigenesSetText,
  parseRohAufgaben,
  serialisiereAufgaben,
} from '../../engine/topics/customSet';
import type { EigenesSet, SetFach } from '../../engine/types';

interface KartenZeile {
  uid: number;
  frage: string;
  richtig: string;
  falsch1: string;
  falsch2: string;
}

interface EigenesSetModalProps {
  offen: boolean;
  initial: EigenesSet | null;
  istLehrer: boolean;
  speichert?: boolean;
  fehler?: string;
  onSave: (set: EigenesSet, anzahlAufgaben: number) => Promise<void> | void;
  onDelete?: (set: EigenesSet) => Promise<void> | void;
  onClose: () => void;
}

const FACH_WAHL: Array<{ id: SetFach; label: string }> = [
  { id: 'mathe', label: '📐 Mathe' },
  { id: 'deutsch', label: '📖 Deutsch' },
  { id: 'englisch', label: '🇬🇧 Englisch' },
  { id: 'sonstiges', label: '✨ Sonstiges' },
];

let uidZaehler = 1;
function neueZeile(frage = '', richtig = '', falsch1 = '', falsch2 = ''): KartenZeile {
  return { uid: uidZaehler++, frage, richtig, falsch1, falsch2 };
}

export const EigenesSetModal: React.FC<EigenesSetModalProps> = ({
  offen,
  initial,
  istLehrer,
  speichert = false,
  fehler = '',
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setzeName] = useState('');
  const [fach, setzeFach] = useState<SetFach>('sonstiges');
  const [freigegeben, setzeFreigegeben] = useState(true);
  const [geteilt, setzeGeteilt] = useState(true);
  const [zeilen, setzeZeilen] = useState<KartenZeile[]>([neueZeile(), neueZeile()]);
  const [importOffen, setzeImportOffen] = useState(false);
  const [importText, setzeImportText] = useState('');

  useEffect(() => {
    if (!offen) return;
    setzeName(initial?.name ?? '');
    setzeFach(initial?.fach ?? 'sonstiges');
    setzeFreigegeben(initial?.freigegeben !== false);
    setzeGeteilt(initial?.geteiltMitKollegium !== false);
    setzeImportOffen(false);
    setzeImportText('');

    if (initial?.rohText) {
      const geparst = parseRohAufgaben(initial.rohText);
      if (geparst.length > 0) {
        setzeZeilen(
          geparst.map((a) => neueZeile(a.frage, a.richtig, a.falsch[0] ?? '', a.falsch[1] ?? ''))
        );
        return;
      }
    }
    setzeZeilen([neueZeile(), neueZeile()]);
  }, [offen, initial]);

  useEffect(() => {
    if (!offen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !speichert) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [offen, speichert, onClose]);

  const rohText = useMemo(
    () =>
      serialisiereAufgaben(
        zeilen.map((z) => ({
          frage: z.frage,
          richtig: z.richtig,
          falsch: [z.falsch1, z.falsch2],
        }))
      ),
    [zeilen]
  );

  const spielbareAnzahl = useMemo(() => parseEigenesSetText(rohText).length, [rohText]);

  if (!offen) return null;

  const kannSpeichern = !speichert && name.trim().length > 0 && spielbareAnzahl >= 2;

  const updateZeile = (uid: number, feld: keyof Omit<KartenZeile, 'uid'>, wert: string) => {
    setzeZeilen((prev) => prev.map((z) => (z.uid === uid ? { ...z, [feld]: wert } : z)));
  };

  const entferneZeile = (uid: number) => {
    setzeZeilen((prev) => (prev.length > 1 ? prev.filter((z) => z.uid !== uid) : prev));
  };

  const beispielLaden = () => {
    setzeZeilen(
      BEISPIEL_AUFGABEN.map((b) =>
        neueZeile(b.frage, b.richtig, b.falsch[0] ?? '', b.falsch[1] ?? '')
      )
    );
    if (!name.trim()) setzeName('Beispiel-Mix');
  };

  const importUebernehmen = () => {
    const neu = parseRohAufgaben(importText);
    if (neu.length === 0) return;
    setzeZeilen((prev) => {
      const gefuellte = prev.filter((z) => z.frage.trim() || z.richtig.trim());
      return [
        ...gefuellte,
        ...neu.map((a) => neueZeile(a.frage, a.richtig, a.falsch[0] ?? '', a.falsch[1] ?? '')),
      ];
    });
    setzeImportText('');
    setzeImportOffen(false);
  };

  const speichern = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kannSpeichern) return;
    const id = initial?.id ?? `set_${Date.now().toString(36)}`;
    void onSave(
      {
        ...initial,
        id,
        name: name.trim(),
        fach,
        rohText,
        freigegeben,
        geteiltMitKollegium: geteilt,
        erstelltAm: initial?.erstelltAm ?? Date.now(),
      },
      spielbareAnzahl
    );
  };

  return (
    <div
      className="rallye-modalBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eigenes-set-titel"
      onClick={(e) => {
        if (e.target === e.currentTarget && !speichert) onClose();
      }}
    >
      <form className="rallye-modal rallye-modalBreit" onSubmit={speichern}>
        <div className="rallye-modalKopf">
          <div>
            <h3 id="eigenes-set-titel" className="rallye-modalTitel">
              {initial ? 'Lernset bearbeiten' : 'Neues Lernset anlegen'}
            </h3>
            <p className="rallye-modalHinweis">
              {istLehrer
                ? '☁️ Wird dauerhaft in der Schul-Cloud (Firebase + R2 Backup) gespeichert.'
                : '💾 Wird lokal im Browser gespeichert (für Freigabe an Kinder bitte als Lehrkraft anmelden).'}
            </p>
          </div>
          <button
            type="button"
            className="rallye-modalSchliessen"
            onClick={onClose}
            disabled={speichert}
            aria-label="Schließen"
          >
            ✕
          </button>
        </div>

        <div className="rallye-editorKopfGrid">
          <div>
            <label className="rallye-modalLabel" htmlFor="set-name-input">
              Name des Sets
            </label>
            <input
              id="set-name-input"
              type="text"
              className="rallye-modalInput"
              maxLength={80}
              placeholder="z. B. Englisch Unit 3 – Tiere"
              value={name}
              onChange={(e) => setzeName(e.target.value)}
            />
          </div>

          <div>
            <span className="rallye-modalLabel">Fach</span>
            <div className="rallye-fachPills">
              {FACH_WAHL.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="rallye-chip rallye-chipKlein"
                  aria-pressed={fach === f.id}
                  onClick={() => setzeFach(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {istLehrer && (
          <div className="rallye-schalterLeiste">
            <label className="rallye-schalter">
              <input
                type="checkbox"
                checked={freigegeben}
                onChange={(e) => setzeFreigegeben(e.target.checked)}
              />
              <span>Für Schüler:innen freigeben (Code / QR-Link)</span>
            </label>
            <label className="rallye-schalter">
              <input
                type="checkbox"
                checked={geteilt}
                onChange={(e) => setzeGeteilt(e.target.checked)}
              />
              <span>Im Kollegium sichtbar teilen</span>
            </label>
          </div>
        )}

        <div className="rallye-modalZeile">
          <span className="rallye-modalLabel">
            Aufgaben ({zeilen.length}) · <span className="rallye-hint">Falsche Antworten sind optional</span>
          </span>
          <div className="rallye-modalAktionen">
            <button
              type="button"
              className="rallye-modalLink"
              onClick={() => setzeImportOffen((v) => !v)}
            >
              {importOffen ? 'Import schließen' : '📋 Liste einfügen'}
            </button>
            <button type="button" className="rallye-modalLink" onClick={beispielLaden}>
              ✨ Beispiel laden
            </button>
          </div>
        </div>

        {importOffen && (
          <div className="rallye-importBox">
            <p className="rallye-modalHinweis">
              Einfach aus Excel, Word oder einer Vokabelliste kopieren (z. B. <code>Hund = dog</code> oder Tab-getrennt) – pro Zeile eine Aufgabe:
            </p>
            <textarea
              className="rallye-modalTextarea"
              rows={4}
              placeholder={'der Hund = dog\ndie Katze = cat\nder Vogel = bird'}
              value={importText}
              onChange={(e) => setzeImportText(e.target.value)}
            />
            <div className="rallye-modalRechts">
              <button
                type="button"
                className="rallye-knopf rallye-knopfKlein"
                onClick={importUebernehmen}
                disabled={!importText.trim()}
              >
                Als Karten übernehmen
              </button>
            </div>
          </div>
        )}

        <div className="rallye-kartenListe">
          {zeilen.map((z, idx) => (
            <div key={z.uid} className="rallye-aufgabeKarte">
              <span className="rallye-aufgabeNr">{idx + 1}</span>
              <input
                type="text"
                className="rallye-karteInput"
                placeholder="Frage / Wort (z. B. der Hund)"
                value={z.frage}
                onChange={(e) => updateZeile(z.uid, 'frage', e.target.value)}
              />
              <input
                type="text"
                className="rallye-karteInput rallye-karteRichtig"
                placeholder="Richtig ✓ (z. B. dog)"
                value={z.richtig}
                onChange={(e) => updateZeile(z.uid, 'richtig', e.target.value)}
              />
              <input
                type="text"
                className="rallye-karteInput"
                placeholder="Falsch 1 (optional)"
                value={z.falsch1}
                onChange={(e) => updateZeile(z.uid, 'falsch1', e.target.value)}
              />
              <input
                type="text"
                className="rallye-karteInput"
                placeholder="Falsch 2 (optional)"
                value={z.falsch2}
                onChange={(e) => updateZeile(z.uid, 'falsch2', e.target.value)}
              />
              <button
                type="button"
                className="rallye-karteWeg"
                onClick={() => entferneZeile(z.uid)}
                disabled={zeilen.length <= 1}
                aria-label={`Aufgabe ${idx + 1} entfernen`}
                title="Aufgabe entfernen"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="rallye-knopf rallye-knopfKlein rallye-aufgabePlus"
          onClick={() => setzeZeilen((prev) => [...prev, neueZeile()])}
        >
          + Weitere Aufgabe hinzufügen
        </button>

        {fehler && <p className="rallye-modalFehler">{fehler}</p>}

        <p className="rallye-modalZaehler" data-gueltig={spielbareAnzahl >= 2 ? 'ja' : 'nein'}>
          {spielbareAnzahl} spielbare Aufgabe{spielbareAnzahl === 1 ? '' : 'n'} erkannt{' '}
          {spielbareAnzahl < 2 ? '(mind. 2 nötig — bei leeren Falschfeldern ab 2 Zeilen automatisch gemischt)' : '✓'}
        </p>

        <div className="rallye-modalFuss">
          {initial && onDelete && (
            <button
              type="button"
              className="rallye-knopf rallye-knopfGefahr"
              disabled={speichert}
              onClick={() => void onDelete(initial)}
            >
              Löschen
            </button>
          )}
          <div className="rallye-modalRechts">
            <button type="button" className="rallye-knopf" onClick={onClose} disabled={speichert}>
              Abbrechen
            </button>
            <button type="submit" className="rallye-knopf rallye-hauptSm" disabled={!kannSpeichern}>
              {speichert ? 'Speichert…' : 'Speichern'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
