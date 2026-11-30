import { erstelleMatheQuelle, STUFEN } from '../mathQuestions';
import type {
  AufgabenQuelle,
  EigenesSet,
  Fach,
  Schwierigkeit,
  StufenKonfig,
  ThemaMeta,
} from '../types';
import { erstelleEigeneQuelle } from './customSet';
import { erstelleEnglischQuelle } from './english';
import { erstelleDeutschQuelle } from './german';

export interface FachMeta {
  id: Fach;
  name: string;
  untertitel: string;
}

export const FAECHER: FachMeta[] = [
  { id: 'mathe', name: '📐 Mathe', untertitel: 'Rechnen, Gas geben, durchs richtige Tor.' },
  { id: 'deutsch', name: '📖 Deutsch', untertitel: 'Lesen, lenken, durchs richtige Tor.' },
  { id: 'englisch', name: '🇬🇧 Englisch', untertitel: 'Vokabeln & Grammatik bei Vollgas.' },
  { id: 'eigen', name: '✏️ Eigene Sets', untertitel: 'Deine eigenen Fragen & Wortlisten.' },
];

export const THEMEN: ThemaMeta[] = [
  { id: 'mathe-klein', fach: 'mathe', name: 'Kleines 1×1', kurz: '1×1', istSprache: false },
  { id: 'mathe-gross', fach: 'mathe', name: 'Großes 1×1', kurz: 'bis 20×10', istSprache: false },
  { id: 'mathe-division', fach: 'mathe', name: 'Division', kurz: 'Teilen', istSprache: false },
  { id: 'mathe-quadrate', fach: 'mathe', name: 'Quadrate & Potenzen', kurz: 'n² / 2ⁿ', istSprache: false },
  { id: 'mathe-ganze', fach: 'mathe', name: 'Ganze Zahlen', kurz: '± Minus', istSprache: false },
  { id: 'mathe-prozent', fach: 'mathe', name: 'Brüche & Prozent', kurz: '% / Bruch', istSprache: false },
  { id: 'mathe-mix', fach: 'mathe', name: 'Mathe-Mix', kurz: 'Alles', istSprache: false },

  { id: 'de-fallen', fach: 'deutsch', name: 'das / dass & s-Laute', kurz: 'Rechtschreibung', istSprache: true },
  { id: 'de-wortarten', fach: 'deutsch', name: 'Wortarten & Fälle', kurz: 'Grammatik', istSprache: true },
  { id: 'de-zeiten', fach: 'deutsch', name: 'Zeitformen', kurz: 'Präteritum & Perfekt', istSprache: true },
  { id: 'de-gross', fach: 'deutsch', name: 'Groß / Dehnung', kurz: 'Schreibung', istSprache: true },
  { id: 'de-mix', fach: 'deutsch', name: 'Deutsch-Mix', kurz: 'Alles', istSprache: true },

  { id: 'en-vokabeln', fach: 'englisch', name: 'Vokabeln DE ↔ EN', kurz: 'Wortschatz', istSprache: true },
  { id: 'en-verbs', fach: 'englisch', name: 'Irregular Verbs', kurz: 'Past / 3. Form', istSprache: true },
  { id: 'en-grammar', fach: 'englisch', name: 'Grammar Gaps', kurz: 'Lücken', istSprache: true },
  { id: 'en-opposites', fach: 'englisch', name: 'Opposites & Tricks', kurz: 'Gegenteile', istSprache: true },
  { id: 'en-mix', fach: 'englisch', name: 'Englisch-Mix', kurz: 'Alles', istSprache: true },
];

const SPRACH_STUFEN: Record<Schwierigkeit, StufenKonfig> = {
  leicht: { zeit: 11.5, minZeit: 7.2, start: 18, antworten: 3, maxAntworten: 3 },
  mittel: { zeit: 9.5, minZeit: 6, start: 21, antworten: 3, maxAntworten: 3 },
  schwer: { zeit: 8, minZeit: 5, start: 24, antworten: 3, maxAntworten: 3 },
};

export function themenFuerFach(fach: Fach): ThemaMeta[] {
  return THEMEN.filter((t) => t.fach === fach);
}

export function findeThema(id: string): ThemaMeta | undefined {
  return THEMEN.find((t) => t.id === id);
}

/** Erzeugt die passende Stufen- und Aufgabenkonfiguration für Mathe, Deutsch, Englisch oder eigene Sets. */
export function erstelleSpielKonfig(
  themaId: string,
  schwierigkeit: Schwierigkeit,
  eigenesSet?: EigenesSet
): { stufe: StufenKonfig; quelle: AufgabenQuelle } {
  if (eigenesSet || themaId.startsWith('eigen:')) {
    return {
      stufe: SPRACH_STUFEN[schwierigkeit],
      quelle: erstelleEigeneQuelle(eigenesSet?.rohText ?? ''),
    };
  }

  const meta = findeThema(themaId);
  if (meta?.fach === 'deutsch') {
    return {
      stufe: SPRACH_STUFEN[schwierigkeit],
      quelle: erstelleDeutschQuelle(themaId, schwierigkeit),
    };
  }
  if (meta?.fach === 'englisch') {
    return {
      stufe: SPRACH_STUFEN[schwierigkeit],
      quelle: erstelleEnglischQuelle(themaId, schwierigkeit),
    };
  }

  const stufe =
    themaId === 'mathe-gross'
      ? STUFEN.gross[schwierigkeit].stufe
      : STUFEN.klein[schwierigkeit].stufe;
  return {
    stufe,
    quelle: erstelleMatheQuelle(themaId, schwierigkeit),
  };
}
