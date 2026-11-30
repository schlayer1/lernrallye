import { describe, expect, it } from 'vitest';
import { Strecke } from '../track';

describe('Strecke', () => {
  it('berechnet stetige Startpunkte bei s <= 0 und s > 0', () => {
    const s = new Strecke(42);
    const p0 = s.punkt(0, 0, { x: 0, y: 0, z: 0 });
    const p1 = s.punkt(10, 0, { x: 0, y: 0, z: 0 });
    expect(p0.x).toBe(0);
    expect(p0.z).toBe(0);
    expect(Number.isFinite(p1.x)).toBe(true);
    expect(Number.isFinite(p1.y)).toBe(true);
    expect(p1.z).toBeLessThan(0);
  });

  it('reduziert Krümmung in begradigten Tor-Zonen', () => {
    const s = new Strecke(17);
    const ungerade = Math.abs(s.kruemmung(500));
    s.begradige(460, 540);
    const begradigt = Math.abs(s.kruemmung(500));
    expect(begradigt).toBeLessThanOrEqual(ungerade * 0.2 + 1e-9);
  });

  it('addiert Hügel und Buckel sauber auf das Höhenprofil', () => {
    const basis = new Strecke(12);
    const mitHuegel = new Strecke(12);
    const endeH = mitHuegel.setzeHuegel(300, 12, 40, 20, 40);
    expect(endeH).toBe(400);
    expect(mitHuegel.hoehe(350) - basis.hoehe(350)).toBeCloseTo(12, 5);

    const endeB = mitHuegel.setzeBuckel(600, 3, 20, 2);
    expect(endeB).toBe(660);
    expect(mitHuegel.hoehe(610) - basis.hoehe(610)).toBeCloseTo(2, 5);
  });
});
