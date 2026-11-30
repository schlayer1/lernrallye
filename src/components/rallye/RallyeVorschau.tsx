import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { ladeNatur } from '../../engine/natureLoader';
import { RallyeEngine } from '../../engine/rallyeEngine';
import type { FahrzeugArt, LackId, WeltId } from '../../engine/types';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(cb: () => void): () => void {
  const mql = window.matchMedia(REDUCED_MOTION_QUERY);
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );
}

const LEERE_QUELLE = {
  naechste: () => ({ schluessel: '', frage: '', antworten: [], richtig: 0, loesung: '' }),
};

export const RallyeVorschau: React.FC<{
  fahrzeug: FahrzeugArt;
  welt: WeltId;
  lack: LackId;
}> = ({ fahrzeug, welt, lack }) => {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let aktiv = true;
    let engine: RallyeEngine | null = null;
    let timer = 0;

    ladeNatur().then((natur) => {
      if (!aktiv) return;
      engine = new RallyeEngine(
        el,
        {
          stufe: { zeit: 8, minZeit: 8, start: 24, antworten: 3, maxAntworten: 3 },
          quelle: LEERE_QUELLE,
          fahrzeug,
          welt,
          lack,
          vorschau: true,
          natur,
        },
        {},
        null
      );
      if (reducedMotion) {
        timer = window.setTimeout(() => engine?.pausiere(true), 400);
      }
    });

    return () => {
      aktiv = false;
      window.clearTimeout(timer);
      engine?.zerstoere();
    };
  }, [fahrzeug, welt, lack, reducedMotion]);

  return <div ref={ref} className="rallye-vorschauLeinwand" aria-hidden="true" />;
};
