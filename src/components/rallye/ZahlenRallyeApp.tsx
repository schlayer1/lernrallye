import React, { useEffect, useMemo, useState } from 'react';
import { RallyeAudio } from '../../engine/audio';
import { ladeNatur } from '../../engine/natureLoader';
import { parseEigenesSetText } from '../../engine/topics/customSet';
import { erstelleSpielKonfig, FAECHER, themenFuerFach } from '../../engine/topics/registry';
import type {
  EigenesSet,
  Fach,
  FahrzeugArt,
  GegnerStaerke,
  LackId,
  Modus,
  Schwierigkeit,
  SpielEinstellung,
  SpielStatistik,
  WeltId,
} from '../../engine/types';
import { LACK_LISTE, WELT_LISTE } from '../../engine/worlds';
import {
  abmeldenLehrer,
  ladeCloudSetPerCode,
  ladeCloudSets,
  leseLehrerSession,
  loescheCloudSet,
  speichereCloudSet,
  speichereLehrerSession,
  type LehrerKonto,
} from '../../services/firebaseSets';
import {
  loescheEigenesSet,
  speichereEigenesSet,
  speichereEinstellungen,
  speichereErgebnis,
  useRallyeRekorde,
} from '../../storage/rallyeStorage';
import '../../styles/rallye.css';
import { EigenesSetModal } from './EigenesSetModal';
import { LehrerLoginModal, SetTeilenModal } from './LehrerUndTeilenModale';
import { RallyeFahrt } from './RallyeFahrt';
import { RallyeVorschau } from './RallyeVorschau';

const SCHWIERIGKEIT_OPTIONEN: Array<{ id: Schwierigkeit; name: string }> = [
  { id: 'leicht', name: 'Leicht' },
  { id: 'mittel', name: 'Mittel' },
  { id: 'schwer', name: 'Schwer' },
];

const FAHRZEUG_OPTIONEN: Array<{ id: FahrzeugArt; name: string }> = [
  { id: 'kart', name: '🏎️ Kart' },
  { id: 'motorrad', name: '🏍️ Bike' },
];

const MODUS_OPTIONEN: Array<{ id: Modus; name: string }> = [
  { id: 'frei', name: '♾️ Frei' },
  { id: 'rennen', name: '🏁 Rennen' },
];

const GEGNER_OPTIONEN: Array<{ id: GegnerStaerke; name: string }> = [
  { id: 'leicht', name: '🐢 Leicht' },
  { id: 'mittel', name: '🚗 Mittel' },
  { id: 'stark', name: '🔥 Stark' },
];

function formatZeit(sekunden: number): string {
  const min = Math.floor(sekunden / 60);
  return `${min}:${String(sekunden % 60).padStart(2, '0')}`;
}

export const ZahlenRallyeApp: React.FC = () => {
  const rekorde = useRallyeRekorde();
  const [klang] = useState(() => new RallyeAudio());
  const [phase, setzePhase] = useState<'menue' | 'fahrt' | 'ende'>('menue');
  const [fach, setzeFach] = useState<Fach>('mathe');
  const [themaId, setzeThemaId] = useState<string>('mathe-klein');
  const [eigenesSetId, setzeEigenesSetId] = useState<string>(() => rekorde.eigeneSets[0]?.id ?? '');
  const [cloudSets, setzeCloudSets] = useState<EigenesSet[]>([]);
  const [codeEingabe, setzeCodeEingabe] = useState('');
  const [codeStatus, setzeCodeStatus] = useState('');
  const [lehrer, setzeLehrer] = useState<LehrerKonto | null>(() => leseLehrerSession());
  const [loginOffen, setzeLoginOffen] = useState(false);
  const [teilenSet, setzeTeilenSet] = useState<EigenesSet | null>(null);
  const [schwierigkeit, setzeSchwierigkeit] = useState<Schwierigkeit>('mittel');
  const [fahrzeug, setzeFahrzeug] = useState<FahrzeugArt>('kart');
  const [modus, setzeModus] = useState<Modus>('frei');
  const [gegner, setzeGegner] = useState<GegnerStaerke>('mittel');
  const [welt, setzeWelt] = useState<WeltId>(() => rekorde.welt ?? 'alpen');
  const [lack, setzeLack] = useState<LackId>(() => rekorde.lack ?? 'hbs-blau');
  const [tonAn, setzeTonAn] = useState(false);
  const [einst, setzeEinst] = useState<SpielEinstellung | null>(null);
  const [letztesEnde, setzeLetztesEnde] = useState<SpielStatistik | null>(null);
  const [laufId, setzeLaufId] = useState(0);
  const [modalOffen, setzeModalOffen] = useState(false);
  const [bearbeitetesSet, setzeBearbeitetesSet] = useState<EigenesSet | null>(null);
  const [speichertSet, setzeSpeichertSet] = useState(false);
  const [setFehler, setzeSetFehler] = useState('');
  const [rekordErgebnis, setzeRekordErgebnis] = useState<{ neu: boolean; alt: number | null }>({
    neu: false,
    alt: null,
  });

  useEffect(() => {
    ladeNatur();
  }, []);

  useEffect(() => () => klang.schliessen(), [klang]);

  useEffect(() => {
    let aktiv = true;
    const urlCode = new URLSearchParams(window.location.search).get('set')?.trim().toUpperCase() || '';

    ladeCloudSets().then(async (liste) => {
      if (!aktiv) return;
      let gesamt = liste;
      if (/^[A-Z0-9]{4,8}$/.test(urlCode) && !liste.some((s) => s.code === urlCode)) {
        const einzeln = await ladeCloudSetPerCode(urlCode);
        if (einzeln) gesamt = [einzeln, ...liste];
      }
      if (!aktiv) return;
      setzeCloudSets(gesamt);
      if (urlCode) {
        const treffer = gesamt.find((s) => s.code === urlCode);
        if (treffer) {
          setzeFach('eigen');
          setzeEigenesSetId(treffer.id);
        }
      }
    });

    return () => {
      aktiv = false;
    };
  }, []);

  const fachThemen = useMemo(() => themenFuerFach(fach), [fach]);

  const sichtbareEigeneSets = useMemo(() => {
    const cloud = cloudSets.filter((s) => {
      if (s.freigegeben !== false) return true;
      if (!lehrer) return false;
      return lehrer.role === 'admin' || s.authorId === lehrer.id || s.geteiltMitKollegium !== false;
    });
    return [...cloud, ...rekorde.eigeneSets];
  }, [cloudSets, rekorde.eigeneSets, lehrer]);

  const aktivesEigenesSet = useMemo(() => {
    if (fach !== 'eigen') return undefined;
    return sichtbareEigeneSets.find((s) => s.id === eigenesSetId) ?? sichtbareEigeneSets[0];
  }, [fach, sichtbareEigeneSets, eigenesSetId]);

  const kannAktivesSetBearbeiten = useMemo(() => {
    if (!aktivesEigenesSet) return false;
    if (!aktivesEigenesSet.istCloud) return true;
    if (!lehrer) return false;
    return (
      lehrer.role === 'admin' ||
      aktivesEigenesSet.authorId === lehrer.id ||
      aktivesEigenesSet.geteiltMitKollegium !== false
    );
  }, [aktivesEigenesSet, lehrer]);

  const eigenesSetGueltig = useMemo(
    () => (aktivesEigenesSet ? parseEigenesSetText(aktivesEigenesSet.rohText).length >= 2 : false),
    [aktivesEigenesSet]
  );

  const rekordBasis = useMemo(() => {
    if (fach === 'eigen' && aktivesEigenesSet) {
      const slug = aktivesEigenesSet.id.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
      return `custom-${slug || 'set'}`;
    }
    return themaId;
  }, [fach, aktivesEigenesSet, themaId]);

  const rekordKey =
    modus === 'rennen'
      ? `r-${rekordBasis}-${schwierigkeit}-${gegner}`
      : `f-${rekordBasis}-${schwierigkeit}`;
  const aktuellerRekord = modus === 'rennen' ? rekorde.zeit[rekordKey] : rekorde.punkte[rekordKey];

  const handleTon = (an: boolean) => {
    setzeTonAn(an);
    klang.setzeAn(an);
  };

  const waehleFach = (neuesFach: Fach) => {
    setzeFach(neuesFach);
    if (neuesFach !== 'eigen') {
      const erste = themenFuerFach(neuesFach)[0];
      if (erste) setzeThemaId(erste.id);
    } else if (!aktivesEigenesSet && sichtbareEigeneSets[0]) {
      setzeEigenesSetId(sichtbareEigeneSets[0].id);
    }
  };

  const waehleWelt = (neueWelt: WeltId) => {
    setzeWelt(neueWelt);
    speichereEinstellungen({ welt: neueWelt });
  };

  const waehleLack = (neuerLack: LackId) => {
    setzeLack(neuerLack);
    speichereEinstellungen({ lack: neuerLack });
  };

  const codeLaden = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeEingabe.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(clean)) {
      setzeCodeStatus('Bitte 4–8 Zeichen eingeben.');
      return;
    }
    setzeCodeStatus('Suche…');
    const lokalTreffer = cloudSets.find((s) => s.code === clean);
    const geladen = lokalTreffer ?? (await ladeCloudSetPerCode(clean));
    if (!geladen) {
      setzeCodeStatus('Code nicht gefunden.');
      return;
    }
    if (geladen.freigegeben === false && !lehrer) {
      setzeCodeStatus('Dieses Set ist noch nicht freigegeben.');
      return;
    }
    setzeCloudSets((prev) =>
      prev.some((s) => s.code === geladen.code)
        ? prev.map((s) => (s.code === geladen.code ? geladen : s))
        : [geladen, ...prev]
    );
    setzeEigenesSetId(geladen.id);
    setzeCodeEingabe('');
    setzeCodeStatus(`✓ „${geladen.name}“ geladen`);
  };

  const startbereit = fach !== 'eigen' || (Boolean(aktivesEigenesSet) && eigenesSetGueltig);

  const starteFahrt = async () => {
    if (!startbereit) {
      setzeBearbeitetesSet(aktivesEigenesSet ?? null);
      setzeSetFehler('');
      setzeModalOffen(true);
      return;
    }

    klang.setzeArt(fahrzeug);
    klang.setzeAn(tonAn);
    klang.start();

    const konfig = erstelleSpielKonfig(themaId, schwierigkeit, aktivesEigenesSet);
    let hash = 0x811c9dc5;
    for (const ch of `${rekordBasis}-${schwierigkeit}-${gegner}-${welt}`) {
      hash = Math.imul(hash ^ ch.charCodeAt(0), 0x1000193) >>> 0;
    }

    setzeEinst({
      stufe: konfig.stufe,
      quelle: konfig.quelle,
      fahrzeug,
      welt,
      lack,
      modus,
      gegner,
      streckenSaat: modus === 'rennen' ? hash : undefined,
      natur: await ladeNatur(),
    });
    setzeLaufId((n) => n + 1);
    setzePhase('fahrt');
  };

  if (phase === 'fahrt' && einst) {
    return (
      <RallyeFahrt
        key={laufId}
        einst={einst}
        klang={klang}
        tonAn={tonAn}
        setzeTon={handleTon}
        beiEnde={(stat) => {
          setzeLetztesEnde(stat);
          setzeRekordErgebnis(
            speichereErgebnis(stat.modus, rekordKey, stat.modus === 'rennen' ? stat.zeit : stat.punkte)
          );
          setzePhase('ende');
        }}
        beiAbbruch={() => {
          klang.stopp();
          setzePhase('menue');
        }}
      />
    );
  }

  return (
    <div className="rallye-kabinett w-full">
      <div className="rallye-vorschauBuehne">
        <RallyeVorschau fahrzeug={fahrzeug} welt={welt} lack={lack} />
      </div>

      <button
        type="button"
        className="rallye-tonEcke"
        aria-pressed={tonAn}
        onClick={() => handleTon(!tonAn)}
      >
        {tonAn ? '🔊 Ton an' : '🔇 Ton aus'}
      </button>

      {phase === 'ende' && letztesEnde ? (
        <div className="rallye-menue">
          {letztesEnde.modus === 'rennen' ? (
            <>
              <p className="rallye-marke">Rennen beendet · {formatZeit(letztesEnde.zeit)}</p>
              <h2 className="rallye-endePunkte">
                {letztesEnde.platz === 1 ? '🏆 ' : ''}Platz {letztesEnde.platz}
              </h2>
              <p className="rallye-unterzeile">
                von {letztesEnde.teilnehmer} · {letztesEnde.punkte.toLocaleString('de-DE')} Punkte
              </p>
            </>
          ) : (
            <>
              <p className="rallye-marke">Ausgeschieden in Level {letztesEnde.level}</p>
              <h2 className="rallye-endePunkte">{letztesEnde.punkte.toLocaleString('de-DE')}</h2>
              <p className="rallye-unterzeile">Punkte</p>
            </>
          )}

          {rekordErgebnis.neu ? (
            <p className="rallye-rekordNeu">
              {letztesEnde.modus === 'rennen' ? '⭐ Neue Bestzeit!' : '⭐ Neuer Rekord!'}
            </p>
          ) : (
            rekordErgebnis.alt !== null && (
              <p className="rallye-rekordAlt">
                🏆{' '}
                {letztesEnde.modus === 'rennen'
                  ? `Bestzeit ${formatZeit(rekordErgebnis.alt)}`
                  : `Rekord ${rekordErgebnis.alt.toLocaleString('de-DE')}`}
              </p>
            )
          )}

          <div className="rallye-statRaster">
            <div className="rallye-stat">
              <span className="rallye-statZahl">{letztesEnde.richtig}</span>
              <span className="rallye-statName">richtig</span>
            </div>
            <div className="rallye-stat">
              <span className="rallye-statZahl">{letztesEnde.besteSerie}</span>
              <span className="rallye-statName">beste Serie</span>
            </div>
            <div className="rallye-stat">
              <span className="rallye-statZahl">{letztesEnde.tricks}</span>
              <span className="rallye-statName">Tricks</span>
            </div>
            <div className="rallye-stat">
              <span className="rallye-statZahl">{letztesEnde.hoechstKmh}</span>
              <span className="rallye-statName">km/h Spitze</span>
            </div>
          </div>

          {letztesEnde.fehler.length > 0 && (
            <div className="rallye-fehlerBox">
              <p className="rallye-marke">Das üben wir noch</p>
              <ul className="rallye-fehlerListe">
                {letztesEnde.fehler.map((f) => (
                  <li key={f} className="rallye-fehlerEintrag">
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rallye-knoepfe">
            <button
              type="button"
              className="rallye-knopf rallye-haupt"
              onClick={() => void starteFahrt()}
            >
              Nochmal
            </button>
            <button type="button" className="rallye-knopf" onClick={() => setzePhase('menue')}>
              Menü
            </button>
          </div>
        </div>
      ) : (
        <div className="rallye-menue rallye-menueDicht">
          <div className="rallye-titelBlock">
            <h2 className="rallye-logo">
              <span className="rallye-logoZeile">HBS Lern-Rallye</span>
            </h2>
            <p className="rallye-unterzeile">
              {fach === 'eigen' && aktivesEigenesSet
                ? `${aktivesEigenesSet.name}${aktivesEigenesSet.code ? ` · Code ${aktivesEigenesSet.code}` : ' · Lokales Set'}`
                : 'Denken, lenken, Gas geben – ab durchs richtige Tor!'}
            </p>
          </div>

          <div className="rallye-wahl" role="group" aria-label="Fach">
            {FAECHER.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="rallye-chip rallye-chipKlein"
                aria-pressed={fach === opt.id}
                onClick={() => waehleFach(opt.id)}
              >
                {opt.name}
              </button>
            ))}
          </div>

          {fach === 'eigen' ? (
            <div className="rallye-eigenBereich">
              <div className="rallye-wahl rallye-codeLeiste">
                <form className="rallye-codeForm" onSubmit={(e) => void codeLaden(e)}>
                  <input
                    type="text"
                    className="rallye-codeInput"
                    maxLength={8}
                    placeholder="Code (z. B. HBS42K)"
                    aria-label="Set-Code eingeben"
                    value={codeEingabe}
                    onChange={(e) => {
                      setzeCodeEingabe(e.target.value.toUpperCase());
                      setzeCodeStatus('');
                    }}
                  />
                  <button type="submit" className="rallye-chip rallye-chipKlein rallye-chipFest">
                    Laden
                  </button>
                </form>
                {lehrer ? (
                  <div className="rallye-lehrerPill">
                    <button
                      type="button"
                      className="rallye-chip rallye-chipKlein rallye-chipFest"
                      onClick={() => {
                        setzeBearbeitetesSet(null);
                        setzeSetFehler('');
                        setzeModalOffen(true);
                      }}
                    >
                      + Neues Set
                    </button>
                    <button
                      type="button"
                      className="rallye-chip rallye-chipKlein rallye-chipFest"
                      title={`${lehrer.name} abmelden`}
                      onClick={() => {
                        abmeldenLehrer();
                        setzeLehrer(null);
                      }}
                    >
                      👤 {lehrer.name} ✕
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="rallye-chip rallye-chipKlein rallye-chipFest"
                    onClick={() => setzeLoginOffen(true)}
                  >
                    🔑 Lehrkraft
                  </button>
                )}
              </div>

              {codeStatus && <p className="rallye-codeStatus">{codeStatus}</p>}

              <div className="rallye-wahl" role="group" aria-label="Eigene Lernsets">
                {sichtbareEigeneSets.map((set) => (
                  <button
                    key={set.id}
                    type="button"
                    className="rallye-chip rallye-chipKlein"
                    aria-pressed={aktivesEigenesSet?.id === set.id}
                    onClick={() => setzeEigenesSetId(set.id)}
                  >
                    {set.freigegeben === false ? '🔒 ' : set.istCloud ? '☁️ ' : ''}
                    {set.name}
                  </button>
                ))}
                {!lehrer && (
                  <button
                    type="button"
                    className="rallye-chip rallye-chipKlein"
                    onClick={() => {
                      setzeBearbeitetesSet(null);
                      setzeSetFehler('');
                      setzeModalOffen(true);
                    }}
                  >
                    + Lokal
                  </button>
                )}
              </div>

              {aktivesEigenesSet && (
                <div className="rallye-wahl">
                  {aktivesEigenesSet.istCloud && (
                    <button
                      type="button"
                      className="rallye-chip rallye-chipKlein"
                      onClick={() => setzeTeilenSet(aktivesEigenesSet)}
                    >
                      📱 Code / QR ({aktivesEigenesSet.code})
                    </button>
                  )}
                  {kannAktivesSetBearbeiten && (
                    <button
                      type="button"
                      className="rallye-chip rallye-chipKlein"
                      onClick={() => {
                        setzeBearbeitetesSet(aktivesEigenesSet);
                        setzeSetFehler('');
                        setzeModalOffen(true);
                      }}
                    >
                      ✏️ Bearbeiten
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rallye-wahl" role="group" aria-label="Thema">
              {fachThemen.map((thema) => (
                <button
                  key={thema.id}
                  type="button"
                  className="rallye-chip rallye-chipKlein"
                  aria-pressed={themaId === thema.id}
                  onClick={() => setzeThemaId(thema.id)}
                >
                  {thema.name}
                </button>
              ))}
            </div>
          )}

          <div className="rallye-zeile">
            <div className="rallye-wahl" role="group" aria-label="Schwierigkeit">
              {SCHWIERIGKEIT_OPTIONEN.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="rallye-chip rallye-chipKlein"
                  aria-pressed={schwierigkeit === opt.id}
                  onClick={() => setzeSchwierigkeit(opt.id)}
                >
                  {opt.name}
                </button>
              ))}
            </div>

            <div className="rallye-wahl" role="group" aria-label="Modus">
              {MODUS_OPTIONEN.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="rallye-chip rallye-chipKlein"
                  aria-pressed={modus === opt.id}
                  onClick={() => setzeModus(opt.id)}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          </div>

          {modus === 'rennen' && (
            <div className="rallye-wahl" role="group" aria-label="Gegner">
              {GEGNER_OPTIONEN.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="rallye-chip rallye-chipKlein"
                  aria-pressed={gegner === opt.id}
                  onClick={() => setzeGegner(opt.id)}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          )}

          <div className="rallye-zeile">
            <div className="rallye-wahl" role="group" aria-label="Fahrzeug">
              {FAHRZEUG_OPTIONEN.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="rallye-chip rallye-chipKlein"
                  aria-pressed={fahrzeug === opt.id}
                  onClick={() => setzeFahrzeug(opt.id)}
                >
                  {opt.name}
                </button>
              ))}
            </div>

            <div className="rallye-wahl rallye-lackLeiste" role="group" aria-label="Lackierung">
              {LACK_LISTE.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className="rallye-lackPunkt"
                  aria-label={`Lackierung ${l.name}`}
                  title={l.name}
                  aria-pressed={lack === l.id}
                  style={{ '--lack': l.hex } as React.CSSProperties}
                  onClick={() => waehleLack(l.id)}
                />
              ))}
            </div>
          </div>

          <div className="rallye-wahl" role="group" aria-label="Streckenwelt">
            {WELT_LISTE.map((w) => (
              <button
                key={w.id}
                type="button"
                className="rallye-chip rallye-chipKlein"
                aria-pressed={welt === w.id}
                onClick={() => waehleWelt(w.id)}
              >
                {w.name}
              </button>
            ))}
          </div>

          <div className="rallye-knoepfe">
            <button
              type="button"
              className="rallye-knopf rallye-haupt"
              onClick={() => void starteFahrt()}
            >
              {startbereit ? 'Los!' : 'Set anlegen'}
            </button>
            {aktuellerRekord !== undefined && (
              <span className="rallye-rekordAlt">
                🏆{' '}
                {modus === 'rennen'
                  ? `Bestzeit ${formatZeit(aktuellerRekord)}`
                  : `Rekord ${aktuellerRekord.toLocaleString('de-DE')}`}
              </span>
            )}
          </div>
        </div>
      )}

      <EigenesSetModal
        offen={modalOffen}
        initial={bearbeitetesSet}
        istLehrer={Boolean(lehrer && (bearbeitetesSet === null || bearbeitetesSet.istCloud))}
        speichert={speichertSet}
        fehler={setFehler}
        onClose={() => {
          if (!speichertSet) setzeModalOffen(false);
        }}
        onSave={async (gespeichert, anzahl) => {
          setzeSetFehler('');
          if (lehrer && (bearbeitetesSet === null || bearbeitetesSet.istCloud)) {
            const warNeu = !bearbeitetesSet;
            setzeSpeichertSet(true);
            try {
              const cloud = await speichereCloudSet(gespeichert, anzahl, lehrer);
              setzeCloudSets((prev) =>
                prev.some((s) => s.code === cloud.code)
                  ? prev.map((s) => (s.code === cloud.code ? cloud : s))
                  : [cloud, ...prev]
              );
              setzeEigenesSetId(cloud.id);
              setzeFach('eigen');
              setzeModalOffen(false);
              if (warNeu) setzeTeilenSet(cloud);
            } catch (err: any) {
              setzeSetFehler(err?.message || 'Speichern in der Cloud fehlgeschlagen.');
            } finally {
              setzeSpeichertSet(false);
            }
          } else {
            speichereEigenesSet(gespeichert);
            setzeEigenesSetId(gespeichert.id);
            setzeFach('eigen');
            setzeModalOffen(false);
          }
        }}
        onDelete={async (zuLoeschen) => {
          if (zuLoeschen.istCloud && zuLoeschen.code) {
            setzeSpeichertSet(true);
            try {
              await loescheCloudSet(zuLoeschen.code);
              setzeCloudSets((prev) => prev.filter((s) => s.code !== zuLoeschen.code));
              setzeEigenesSetId('');
              setzeModalOffen(false);
            } catch (err: any) {
              setzeSetFehler(err?.message || 'Löschen in der Cloud fehlgeschlagen.');
            } finally {
              setzeSpeichertSet(false);
            }
          } else {
            loescheEigenesSet(zuLoeschen.id);
            setzeEigenesSetId('');
            setzeModalOffen(false);
          }
        }}
      />

      <LehrerLoginModal
        offen={loginOffen}
        onClose={() => setzeLoginOffen(false)}
        onSuccess={(konto) => {
          speichereLehrerSession(konto);
          setzeLehrer(konto);
          setzeLoginOffen(false);
        }}
      />

      <SetTeilenModal
        offen={Boolean(teilenSet)}
        set={teilenSet}
        kannBearbeiten={Boolean(
          lehrer &&
            teilenSet &&
            (lehrer.role === 'admin' ||
              teilenSet.authorId === lehrer.id ||
              teilenSet.geteiltMitKollegium !== false)
        )}
        onToggleFreigabe={async (target) => {
          if (!lehrer || !target.code) return;
          const neu = await speichereCloudSet(
            { ...target, freigegeben: target.freigegeben === false },
            parseEigenesSetText(target.rohText).length || 2,
            lehrer
          );
          setzeCloudSets((prev) => prev.map((s) => (s.code === neu.code ? neu : s)));
          setzeTeilenSet(neu);
        }}
        onClose={() => setzeTeilenSet(null)}
      />
    </div>
  );
};
