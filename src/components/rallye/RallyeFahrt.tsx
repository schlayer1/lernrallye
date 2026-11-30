import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { RallyeAudio } from '../../engine/audio';
import { RallyeEngine, TOR_FARBEN } from '../../engine/rallyeEngine';
import type { Aufgabe, ErgebnisInfo, SpielEinstellung, SpielStatistik } from '../../engine/types';

const LOB_WORTE = ['Richtig!', 'Super!', 'Klasse!', 'Stark!', 'Spitze!'];

function stickKurve(val: number): number {
  const t = Math.min(1, Math.max(0, (Math.abs(val) - 5) / 38.5));
  return Math.sign(val) * Math.pow(t, 1.5);
}

interface RallyeFahrtProps {
  einst: SpielEinstellung;
  klang: RallyeAudio;
  tonAn: boolean;
  setzeTon: (an: boolean) => void;
  beiEnde: (stat: SpielStatistik) => void;
  beiAbbruch: () => void;
}

interface HinweisState {
  id: number;
  text: string;
  punkte: number;
  kombo: number;
  art: 'schild' | 'bruch' | 'trick';
}

export const RallyeFahrt: React.FC<RallyeFahrtProps> = ({
  einst,
  klang,
  tonAn,
  setzeTon,
  beiEnde,
  beiAbbruch,
}) => {
  const leinwandRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RallyeEngine | null>(null);
  const ankerRef = useRef<HTMLDivElement>(null);
  const kmhRef = useRef<HTMLSpanElement>(null);
  const zeitRef = useRef<HTMLDivElement>(null);
  const tempoRef = useRef<HTMLDivElement>(null);
  const stickPunktRef = useRef<HTMLDivElement>(null);
  const stickBasisRef = useRef<HTMLDivElement>(null);
  const restMeterRef = useRef<HTMLSpanElement>(null);
  const spurenRef = useRef<HTMLDivElement>(null);
  const letzteSpurRef = useRef(-1);
  const luftRef = useRef(false);
  const endeCbRef = useRef(beiEnde);

  const steuerungRef = useRef<{
    tasten: number;
    knopf: number | null;
    tastenHoch: number;
    knopfHoch: number;
  }>({ tasten: 0, knopf: null, tastenHoch: 0, knopfHoch: 0 });
  const stickUpdateRef = useRef<() => void>(() => {});
  const pointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const stickStateRef = useRef<{
    dx: number;
    dy: number;
    achse: 'x' | 'y' | null;
    sperreHoch: boolean;
    verlauf: Array<{ t: number; dy: number }>;
  }>({ dx: 0, dy: 0, achse: null, sperreHoch: false, verlauf: [] });
  const wischRef = useRef(new Map<number, { x: number; y: number; t: number; fertig: boolean }>());

  const [istTouch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [frage, setzeFrage] = useState<{ aufgabe: Aufgabe; nummer: number } | null>(null);
  const [ergebnis, setzeErgebnis] = useState<ErgebnisInfo | null>(null);
  const [punkte, setzePunkte] = useState(0);
  const [serie, setzeSerie] = useState(0);
  const [leben, setzeLeben] = useState(3);
  const [level, setzeLevel] = useState(1);
  const [platz, setzePlatz] = useState<{ platz: number; von: number } | null>(null);
  const [levelMeldung, setzeLevelMeldung] = useState<number | null>(null);
  const [countdown, setzeCountdown] = useState<number | null>(null);
  const [schild, setzeSchild] = useState(false);
  const [hinweis, setzeHinweis] = useState<HinweisState | null>(null);
  const [ketteText, setzeKetteText] = useState('');
  const [pausiert, setzePausiert] = useState(false);

  useEffect(() => {
    endeCbRef.current = beiEnde;
  }, [beiEnde]);

  useEffect(() => {
    const el = leinwandRef.current;
    if (!el) return;
    let hinweisId = 0;
    const dim = { b: el.clientWidth, h: el.clientHeight };
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        dim.b = rect.width;
        dim.h = rect.height;
      }
    });
    ro.observe(el);

    const eng = new RallyeEngine(
      el,
      einst,
      {
        frage: (aufgabe, nummer) => {
          setzeFrage({ aufgabe, nummer });
          setzeErgebnis(null);
        },
        ergebnis: (info) => {
          setzeErgebnis(info);
          setzeSerie(info.serie);
        },
        punkte: (p) => setzePunkte(p),
        countdown: (c) => setzeCountdown(c),
        schild: (aktiv) => {
          setzeSchild(aktiv);
          if (aktiv) setzeHinweis({ id: ++hinweisId, text: 'Schild!', punkte: 0, kombo: 1, art: 'schild' });
        },
        leben: (l) => setzeLeben(l),
        level: (lvl) => {
          setzeLevel(lvl);
          setzeLevelMeldung(lvl);
        },
        trick: (text, pkt, kombo) => {
          setzeKetteText('');
          setzeHinweis({ id: ++hinweisId, text, punkte: pkt, kombo, art: 'trick' });
        },
        trickTeil: (text) => setzeKetteText(text),
        bruch: () => {
          setzeKetteText('');
          setzeHinweis({ id: ++hinweisId, text: 'Bruchlandung!', punkte: 0, kombo: 1, art: 'bruch' });
        },
        ende: (stat) => endeCbRef.current(stat),
        platz: (p, von) => setzePlatz({ platz: p, von }),
        meldung: (text, positiv) =>
          setzeHinweis({ id: ++hinweisId, text, punkte: 0, kombo: 1, art: positiv ? 'trick' : 'bruch' }),
        bild: (b) => {
          if (kmhRef.current) kmhRef.current.textContent = String(b.kmh);
          if (restMeterRef.current && b.restMeter !== null) {
            restMeterRef.current.textContent =
              b.restMeter > 999
                ? `${(b.restMeter / 1000).toFixed(1).replace('.', ',')} km`
                : `${Math.round(b.restMeter)} m`;
          }
          if (b.spur !== letzteSpurRef.current || (spurenRef.current && spurenRef.current.dataset.frisch !== 'nein')) {
            letzteSpurRef.current = b.spur ?? -1;
            if (spurenRef.current) {
              spurenRef.current.dataset.frisch = 'nein';
              spurenRef.current.querySelectorAll<HTMLElement>('[data-spur]').forEach((chip) => {
                chip.dataset.aktiv = String(Number(chip.dataset.spur) === b.spur);
              });
            }
          }
          if (zeitRef.current) {
            zeitRef.current.style.transform = `scaleX(${b.rest ?? 0})`;
            zeitRef.current.dataset.knapp = b.sekunden !== null && b.sekunden < 2.5 ? 'ja' : 'nein';
          }
          if (tempoRef.current) {
            tempoRef.current.style.opacity = String(Math.min(1, 1.2 * b.boost));
          }
          if (luftRef.current !== b.luft) {
            luftRef.current = b.luft;
            if (!b.luft) setzeKetteText('');
            stickUpdateRef.current();
          }
          if (ankerRef.current) {
            const halb =
              ((ankerRef.current.firstElementChild as HTMLElement | null)?.offsetWidth ?? 240) / 2 +
              12;
            const pad = Math.min(dim.b * 0.48, Math.max(110, halb));
            const x = Math.max(pad, Math.min(dim.b - pad, b.hx));
            const y = Math.max(170, Math.min(dim.h - 70, b.hy));
            ankerRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          }
        },
      },
      klang
    );

    engineRef.current = eng;
    return () => {
      ro.disconnect();
      eng.zerstoere();
      engineRef.current = null;
    };
  }, [einst, klang]);

  useEffect(() => {
    if (!ergebnis) return;
    const t = window.setTimeout(() => setzeFrage(null), ergebnis.richtig ? 1300 : 1900);
    return () => window.clearTimeout(t);
  }, [ergebnis]);

  useEffect(() => {
    if (!hinweis) return;
    const t = window.setTimeout(() => setzeHinweis(null), hinweis.kombo >= 2 ? 1700 : 1300);
    return () => window.clearTimeout(t);
  }, [hinweis]);

  useEffect(() => {
    if (levelMeldung === null) return;
    const t = window.setTimeout(() => setzeLevelMeldung(null), 1800);
    return () => window.clearTimeout(t);
  }, [levelMeldung]);

  useEffect(() => {
    engineRef.current?.pausiere(pausiert);
  }, [pausiert]);

  useEffect(() => {
    const gedrueckt = new Set<string>();
    const aktualisiereTasten = () => {
      const l = gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA');
      const r = gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD');
      const o = gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW');
      const u = gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS');
      steuerungRef.current.tasten = (r ? 1 : 0) - (l ? 1 : 0);
      steuerungRef.current.tastenHoch = (o ? 1 : 0) - (u ? 1 : 0);
      const st = steuerungRef.current;
      if (engineRef.current) {
        engineRef.current.lenkZiel = st.knopf ?? st.tasten;
        engineRef.current.hochZiel = st.knopf !== null ? st.knopfHoch : st.tastenHoch;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
        e.preventDefault();
        gedrueckt.add(e.code);
        aktualisiereTasten();
      } else if (e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) engineRef.current?.aktion();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        setzePausiert((p) => !p);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      gedrueckt.delete(e.code);
      aktualisiereTasten();
    };

    const onVisibility = () => {
      if (document.hidden) setzePausiert(true);
    };

    stickUpdateRef.current = () => {
      if (!pointerRef.current) return;
      const st = stickStateRef.current;
      const inLuft = luftRef.current;
      let dy = st.dy;
      if (st.sperreHoch && -dy < 12) st.sperreHoch = false;
      if (st.sperreHoch && dy < 0) dy = 0;
      let lenk = stickKurve(st.dx);
      let hoch = stickKurve(-dy);
      if (!inLuft) {
        st.achse = null;
        hoch = 0;
      } else {
        const ax = Math.abs(st.dx);
        const ay = Math.abs(dy);
        if (st.achse === null) {
          if (Math.max(ax, ay) > 14) st.achse = ax >= ay ? 'x' : 'y';
        } else if (Math.max(ax, ay) < 9) {
          st.achse = null;
        } else if (st.achse === 'x' && ay > 1.7 * ax + 8) {
          st.achse = 'y';
        } else if (st.achse === 'y' && ax > 1.7 * ay + 8) {
          st.achse = 'x';
        }
        if (st.achse === 'x') hoch = 0;
        else if (st.achse === 'y') lenk = 0;
      }
      steuerungRef.current.knopf = lenk;
      steuerungRef.current.knopfHoch = hoch;
      if (engineRef.current) {
        engineRef.current.lenkZiel = lenk;
        engineRef.current.hochZiel = hoch;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const markiereTouch = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' && engineRef.current) engineRef.current.beruehrung = true;
  };

  const stickLoslassen = (e: React.PointerEvent) => {
    if (pointerRef.current?.id !== e.pointerId) return;
    pointerRef.current = null;
    stickStateRef.current = { dx: 0, dy: 0, achse: null, sperreHoch: false, verlauf: [] };
    steuerungRef.current.knopf = null;
    steuerungRef.current.knopfHoch = 0;
    if (stickPunktRef.current) stickPunktRef.current.style.transform = 'translate(0px, 0px)';
    if (stickBasisRef.current) {
      stickBasisRef.current.style.removeProperty('--x');
      stickBasisRef.current.style.removeProperty('--y');
      stickBasisRef.current.dataset.aktiv = 'nein';
    }
    const st = steuerungRef.current;
    if (engineRef.current) {
      engineRef.current.lenkZiel = st.tasten;
      engineRef.current.hochZiel = st.tastenHoch;
    }
  };

  const wischAbbrechen = (e: React.PointerEvent) => {
    wischRef.current.delete(e.pointerId);
  };

  const ergebnisKlasse = ergebnis
    ? ergebnis.richtig
      ? 'rallye-frageGut'
      : ergebnis.geschuetzt
        ? 'rallye-frageSchild'
        : 'rallye-frageSchlecht'
    : '';
  const ergebnisTitel = ergebnis
    ? ergebnis.richtig
      ? ergebnis.serie >= 3
        ? `${ergebnis.serie}er-Serie!`
        : LOB_WORTE[ergebnis.aufgabe.loesung.length % LOB_WORTE.length]
      : ergebnis.geschuetzt
        ? 'Schild hat dich gerettet'
        : ergebnis.verpasst
          ? 'Daneben gefahren'
          : 'Leider falsch'
    : '';

  return createPortal(
    <div className="rallye-buehne">
      <div ref={leinwandRef} className="rallye-leinwand" />
      <div ref={tempoRef} className="rallye-tempoLinien" aria-hidden="true" />

      <div
        className="rallye-tippZone"
        onPointerDown={(e) => {
          markiereTouch(e);
          if (e.pointerType === 'mouse') {
            engineRef.current?.aktion();
          } else {
            e.currentTarget.setPointerCapture(e.pointerId);
            wischRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, fertig: false });
          }
        }}
        onPointerMove={(e) => {
          const w = wischRef.current.get(e.pointerId);
          if (!w || w.fertig) return;
          const dx = e.clientX - w.x;
          const dy = e.clientY - w.y;
          if (Math.hypot(dx, dy) < 40) return;
          w.fertig = true;
          if (e.timeStamp - w.t <= 600) {
            engineRef.current?.wischTrick(
              Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'links' : 'rechts') : dy < 0 ? 'hoch' : 'runter'
            );
          }
        }}
        onPointerUp={(e) => {
          klang.wecke();
          const w = wischRef.current.get(e.pointerId);
          wischRef.current.delete(e.pointerId);
          if (w && !w.fertig && e.timeStamp - w.t <= 600 && Math.hypot(e.clientX - w.x, e.clientY - w.y) < 40) {
            engineRef.current?.aktion();
          }
        }}
        onPointerCancel={wischAbbrechen}
        onLostPointerCapture={wischAbbrechen}
        aria-hidden="true"
      />

      <div
        className="rallye-steuerZone"
        onPointerDown={(e) => {
          markiereTouch(e);
          if (pointerRef.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          stickStateRef.current = {
            dx: 0,
            dy: 0,
            achse: null,
            sperreHoch: false,
            verlauf: [{ t: e.timeStamp, dy: 0 }],
          };
          steuerungRef.current.knopf = 0;
          if (stickBasisRef.current) {
            stickBasisRef.current.style.setProperty('--x', `${e.clientX - rect.left}px`);
            stickBasisRef.current.style.setProperty('--y', `${e.clientY - rect.top}px`);
            stickBasisRef.current.dataset.aktiv = 'ja';
          }
        }}
        onPointerMove={(e) => {
          const p = pointerRef.current;
          if (p?.id !== e.pointerId) return;
          let dx = e.clientX - p.x;
          let dy = e.clientY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 58) {
            dx = (dx / dist) * 58;
            dy = (dy / dist) * 58;
          }
          if (stickPunktRef.current) stickPunktRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
          const st = stickStateRef.current;
          st.dx = dx;
          st.dy = dy;
          if (!luftRef.current && !st.sperreHoch) {
            st.verlauf.push({ t: e.timeStamp, dy });
            st.verlauf = st.verlauf.filter((v) => e.timeStamp - v.t <= 180);
            const hub = st.verlauf[0].dy - dy;
            if (-dy >= 26 && hub >= 22 && -dy > 1.8 * Math.abs(dx)) {
              st.sperreHoch = true;
              engineRef.current?.wischTrick('hoch');
            }
          }
          stickUpdateRef.current();
        }}
        onPointerUp={(e) => {
          klang.wecke();
          stickLoslassen(e);
        }}
        onPointerCancel={stickLoslassen}
        onLostPointerCapture={stickLoslassen}
      >
        <div ref={stickBasisRef} className="rallye-stickBasis" data-aktiv="nein">
          <div ref={stickPunktRef} className="rallye-stickPunkt" />
        </div>
      </div>

      <div className="rallye-oben">
        <div className="rallye-lebenKarte">
          {einst.modus === 'rennen' ? (
            <div className="rallye-platzAnzeige">
              <span key={platz?.platz} className="rallye-platzZahl">
                {platz?.platz ?? '–'}.
              </span>
              <span className="rallye-platzVon">
                von {platz?.von ?? 6}
                <span ref={restMeterRef} className="rallye-platzRest" />
              </span>
            </div>
          ) : (
            <div className="rallye-herzen" aria-label={`${leben} von 3 Leben`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={i < leben ? 'rallye-herz' : 'rallye-herzWeg'}>
                  ♥
                </span>
              ))}
            </div>
          )}
          <span className="rallye-levelChip">Level {level}</span>
          {schild && <span className="rallye-schildChip">🛡️</span>}
        </div>

        <div />

        <div className="rallye-rechtsOben">
          <div className="rallye-punkteKarte">
            <span className="rallye-punkteZahl">{punkte.toLocaleString('de-DE')}</span>
            {serie >= 2 && <span className="rallye-serie">×{serie}</span>}
          </div>
          <button
            type="button"
            className="rallye-rundKnopf"
            onClick={() => setzePausiert(true)}
            aria-label="Pause"
          >
            ❚❚
          </button>
        </div>
      </div>

      <div className="rallye-ticker">
        {hinweis && (
          <div
            key={`h${hinweis.id}`}
            className={`rallye-hinweis ${
              hinweis.art === 'schild'
                ? 'rallye-hinweisSchild'
                : hinweis.art === 'bruch'
                  ? 'rallye-hinweisBruch'
                  : hinweis.kombo >= 2
                    ? 'rallye-hinweisKombo'
                    : ''
            }`}
          >
            {hinweis.kombo >= 2 && <span className="rallye-komboZahl">Kombo ×{hinweis.kombo}</span>}
            <span className="rallye-hinweisText2">{hinweis.text}</span>
            {hinweis.punkte > 0 && (
              <span className="rallye-hinweisPunkte">+{hinweis.punkte.toLocaleString('de-DE')}</span>
            )}
          </div>
        )}
        {ketteText && !hinweis && (
          <div key={ketteText} className="rallye-kette">
            {ketteText}
          </div>
        )}
        {levelMeldung !== null && (
          <div key={`l${levelMeldung}`} className="rallye-levelMeldung">
            Level {levelMeldung} · schneller!
          </div>
        )}
      </div>

      <div ref={ankerRef} className="rallye-anker">
        <div className="rallye-heckInnen">
          {frage && (
            <div
              key={`f${frage.nummer}`}
              className={`rallye-frageKarte ${ergebnisKlasse}`}
              data-lang={
                frage.aufgabe.frage.length > 10 ||
                frage.aufgabe.antworten.some((a) => a.length > 4) ||
                (ergebnis?.aufgabe.loesung.length ?? 0) > 12
                  ? 'ja'
                  : 'nein'
              }
            >
              {ergebnis ? (
                <>
                  <span className="rallye-frageTitel">{ergebnisTitel}</span>
                  <span className="rallye-frageText">{ergebnis.aufgabe.loesung}</span>
                  {ergebnis.punkte > 0 && <span className="rallye-fragePunkte">+{ergebnis.punkte}</span>}
                </>
              ) : (
                <>
                  <span className="rallye-frageText">{frage.aufgabe.frage}</span>
                  <div
                    ref={spurenRef}
                    className="rallye-spurReihe"
                    data-frisch="ja"
                    data-wort={frage.aufgabe.antworten.some((a) => a.length > 4) ? 'ja' : 'nein'}
                  >
                    {frage.aufgabe.antworten.map((ant, idx) => (
                      <span
                        key={ant}
                        data-spur={idx}
                        data-aktiv="false"
                        className="rallye-spurChip"
                        style={{ background: TOR_FARBEN[idx % TOR_FARBEN.length] }}
                      >
                        {ant}
                      </span>
                    ))}
                  </div>
                  <div className="rallye-zeitLeiste">
                    <div ref={zeitRef} className="rallye-zeitBalken" />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {countdown !== null && (
        <div key={countdown} className="rallye-countdown">
          {countdown === 0 ? 'LOS!' : countdown}
        </div>
      )}

      {countdown !== null && countdown > 0 && (
        <div className="rallye-hilfe">
          <span className="rallye-hilfeEintrag">↔ Lenken</span>
          {istTouch ? (
            <>
              <span className="rallye-hilfeEintrag">👆 Tippen: Springen</span>
              <span className="rallye-hilfeEintrag">👉 Wischen: Trick</span>
            </>
          ) : (
            <>
              <span className="rallye-hilfeEintrag">↑ Springen</span>
              <span className="rallye-hilfeEintrag">👆 Trick</span>
            </>
          )}
        </div>
      )}

      <div className="rallye-tacho">
        <span ref={kmhRef} className="rallye-tachoZahl">
          0
        </span>
        <span className="rallye-klein">km/h</span>
      </div>

      {pausiert && (
        <div className="rallye-pauseSchicht">
          <div className="rallye-pauseKarte">
            <h2 className="rallye-pauseTitel">Pause</h2>
            <button
              type="button"
              className="rallye-knopf rallye-haupt"
              onClick={() => {
                klang.wecke();
                setzePausiert(false);
              }}
            >
              Weiter
            </button>
            <button type="button" className="rallye-knopf" onClick={() => setzeTon(!tonAn)}>
              Ton {tonAn ? 'aus' : 'an'}
            </button>
            <button type="button" className="rallye-knopf" onClick={beiAbbruch}>
              Beenden
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
