import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { EigenesSet } from '../../engine/types';
import {
  ladeLehrkraefte,
  pruefeLehrerLogin,
  SEED_LEHRER,
  type LehrerKonto,
} from '../../services/firebaseSets';

interface LehrerLoginModalProps {
  offen: boolean;
  onSuccess: (lehrer: LehrerKonto) => void;
  onClose: () => void;
}

export const LehrerLoginModal: React.FC<LehrerLoginModalProps> = ({
  offen,
  onSuccess,
  onClose,
}) => {
  const [lehrerListe, setzeLehrerListe] = useState<LehrerKonto[]>(SEED_LEHRER);
  const [auswahlId, setzeAuswahlId] = useState(SEED_LEHRER[0]?.id ?? '');
  const [pin, setzePin] = useState('');
  const [fehler, setzeFehler] = useState('');

  useEffect(() => {
    if (!offen) return;
    setzePin('');
    setzeFehler('');
    let aktiv = true;
    ladeLehrkraefte().then((liste) => {
      if (!aktiv || liste.length === 0) return;
      setzeLehrerListe(liste);
      setzeAuswahlId((prev) => (liste.some((l) => l.id === prev) ? prev : liste[0].id));
    });
    return () => {
      aktiv = false;
    };
  }, [offen]);

  useEffect(() => {
    if (!offen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [offen, onClose]);

  if (!offen) return null;

  const anmelden = (e: React.FormEvent) => {
    e.preventDefault();
    const konto = pruefeLehrerLogin(lehrerListe, auswahlId, pin);
    if (!konto) {
      setzeFehler('PIN stimmt leider nicht.');
      return;
    }
    onSuccess(konto);
  };

  return (
    <div
      className="rallye-modalBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lehrer-login-titel"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="rallye-modal rallye-modalSchmal" onSubmit={anmelden}>
        <div className="rallye-modalKopf">
          <h3 id="lehrer-login-titel" className="rallye-modalTitel">
            Lehrkraft anmelden
          </h3>
          <button type="button" className="rallye-modalSchliessen" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </div>
        <p className="rallye-modalHinweis">
          Nutze deinen bekannten Namen und deine Appportal-PIN, um eigene Lernsets in der Cloud zu speichern und freizugeben.
        </p>

        <label className="rallye-modalLabel" htmlFor="lehrer-select">
          Name / Kürzel
        </label>
        <select
          id="lehrer-select"
          className="rallye-modalInput"
          value={auswahlId}
          onChange={(e) => setzeAuswahlId(e.target.value)}
        >
          {lehrerListe.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>

        <label className="rallye-modalLabel" htmlFor="lehrer-pin">
          Appportal-PIN
        </label>
        <input
          id="lehrer-pin"
          type="password"
          inputMode="numeric"
          className="rallye-modalInput"
          placeholder="4-stellige PIN"
          value={pin}
          onChange={(e) => {
            setzePin(e.target.value);
            setzeFehler('');
          }}
        />

        {fehler && <p className="rallye-modalFehler">{fehler}</p>}

        <div className="rallye-modalFuss">
          <div className="rallye-modalRechts">
            <button type="button" className="rallye-knopf" onClick={onClose}>
              Abbrechen
            </button>
            <button type="submit" className="rallye-knopf rallye-hauptSm" disabled={!pin.trim()}>
              Anmelden
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface SetTeilenModalProps {
  offen: boolean;
  set: EigenesSet | null;
  kannBearbeiten: boolean;
  onToggleFreigabe?: (set: EigenesSet) => void;
  onClose: () => void;
}

export const SetTeilenModal: React.FC<SetTeilenModalProps> = ({
  offen,
  set,
  kannBearbeiten,
  onToggleFreigabe,
  onClose,
}) => {
  const [kopiert, setzeKopiert] = useState(false);

  useEffect(() => {
    setzeKopiert(false);
  }, [offen, set?.code]);

  useEffect(() => {
    if (!offen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [offen, onClose]);

  if (!offen || !set?.code) return null;

  const shareUrl = `${window.location.origin}/?set=${encodeURIComponent(set.code)}`;

  const kopiereLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setzeKopiert(true);
      window.setTimeout(() => setzeKopiert(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div
      className="rallye-modalBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-teilen-titel"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="rallye-modal rallye-modalSchmal rallye-teilenModal">
        <div className="rallye-modalKopf">
          <h3 id="set-teilen-titel" className="rallye-modalTitel">
            Für Kinder freigeben
          </h3>
          <button type="button" className="rallye-modalSchliessen" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </div>

        <p className="rallye-teilenName">{set.name}</p>

        <div className="rallye-qrBox">
          <QRCodeSVG value={shareUrl} size={184} level="M" />
        </div>

        <div className="rallye-codeAnzeige">
          <span className="rallye-modalLabel">Tafel-Code</span>
          <strong className="rallye-codeGross">{set.code}</strong>
        </div>

        <p className="rallye-modalHinweis">{shareUrl}</p>

        {kannBearbeiten && onToggleFreigabe && (
          <label className="rallye-schalter">
            <input
              type="checkbox"
              checked={set.freigegeben !== false}
              onChange={() => onToggleFreigabe(set)}
            />
            <span>
              {set.freigegeben !== false
                ? 'Freigegeben (Schüler können mit Code & Liste spielen)'
                : 'Gesperrt (nur für dich sichtbar)'}
            </span>
          </label>
        )}

        <div className="rallye-modalFuss">
          <button type="button" className="rallye-knopf rallye-hauptSm" onClick={() => void kopiereLink()}>
            {kopiert ? 'Link kopiert ✓' : 'Direktlink kopieren'}
          </button>
          <button type="button" className="rallye-knopf" onClick={onClose}>
            Fertig
          </button>
        </div>
      </div>
    </div>
  );
};
