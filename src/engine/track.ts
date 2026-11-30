export interface StreckenPunkt {
  x: number;
  y: number;
  z: number;
}

interface StreckenForm {
  von: number;
  bis: number;
  f: (s: number) => number;
}

interface GeradeZone {
  von: number;
  bis: number;
}

function rampLin(s: number, span: number): number {
  return Math.min(1, Math.max(0, s / span));
}

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Prozedurale 3D-Rennstrecke mit Krümmung, Höhenprofil, Rampen-/Buckel-Zonen und Gelände. */
export class Strecke {
  readonly saat: number;
  private formen: StreckenForm[] = [];
  private gerade: GeradeZone[] = [];
  private xs = [0];
  private zs = [0];
  private ths = [0];

  constructor(saat = 100 * Math.random()) {
    this.saat = saat;
  }

  kruemmung(s: number): number {
    const t = this.saat;
    let faktor = 1;
    for (const g of this.gerade) {
      if (s < g.von - 40 || s > g.bis + 40) continue;
      const innen =
        s < g.von ? smooth((s - g.von + 40) / 40) : s > g.bis ? smooth((g.bis + 40 - s) / 40) : 1;
      faktor = Math.min(faktor, 1 - 0.88 * innen);
    }
    return (
      faktor *
      rampLin(s, 260) *
      (0.0058 * Math.sin(s / 150 + t) +
        0.0036 * Math.sin(s / 64 + 2.3 * t) +
        0.0016 * Math.sin(s / 27 + 0.7 * t))
    );
  }

  begradige(von: number, bis: number): void {
    this.gerade.push({ von, bis });
  }

  hoehe(s: number): number {
    const t = this.saat;
    let y =
      rampLin(s, 200) *
      (6.2 * Math.sin(s / 180 + 1.3 * t) +
        2.4 * Math.sin(s / 76 + 0.4 * t) +
        0.8 * Math.sin(s / 34 + 2.1 * t));
    for (const form of this.formen) {
      if (s > form.von && s < form.bis) y += form.f(s);
    }
    return y;
  }

  setzeHuegel(start: number, hoehe: number, anstieg: number, plateau: number, abfahrt: number): number {
    const p1 = start + anstieg;
    const p2 = p1 + plateau;
    const ende = p2 + abfahrt;
    this.formen.push({
      von: start,
      bis: ende,
      f: (s) =>
        s < p1
          ? (hoehe * (1 - Math.cos((Math.PI * (s - start)) / anstieg))) / 2
          : s < p2
            ? hoehe
            : (hoehe * (1 + Math.cos((Math.PI * (s - p2)) / abfahrt))) / 2,
    });
    return ende;
  }

  setzeBuckel(start: number, anzahl: number, laenge: number, hoehe: number): number {
    const ende = start + anzahl * laenge;
    this.formen.push({
      von: start,
      bis: ende,
      f: (s) => (hoehe * (1 - Math.cos((2 * Math.PI * (s - start)) / laenge))) / 2,
    });
    return ende;
  }

  raeume(s: number): void {
    if (this.formen.length > 0 && this.formen[0].bis < s - 300) {
      this.formen = this.formen.filter((f) => f.bis >= s - 300);
    }
  }

  steigung(s: number): number {
    return (this.hoehe(s + 1) - this.hoehe(s - 1)) / 2;
  }

  gelaende(s: number, q: number): number {
    const absQ = Math.abs(q);
    if (absQ >= 70) return -12;
    const basis = this.hoehe(s);
    if (absQ <= 9.2) return basis - 0.04;
    const t = Math.min(1, Math.max(0, (absQ - 12) / 38));
    const huegel =
      basis -
      0.04 +
      t *
        t *
        (3 - 2 * t) *
        (5 + 4 * Math.sin(0.021 * s + 1.7 * Math.sign(q)) + 3 * Math.sin(0.047 * s + 0.08 * q));
    if (absQ <= 55) return huegel;
    const abfall = (absQ - 55) / 15;
    return huegel + (-12 - huegel) * abfall * abfall;
  }

  private erweitere(s: number): void {
    while ((this.ths.length - 1) * 2 < s + 2) {
      const idx = this.ths.length - 1;
      const thNeu = this.ths[idx] + 2 * this.kruemmung((idx + 0.5) * 2);
      const thMitte = (this.ths[idx] + thNeu) / 2;
      this.xs.push(this.xs[idx] + 2 * Math.sin(thMitte));
      this.zs.push(this.zs[idx] - 2 * Math.cos(thMitte));
      this.ths.push(thNeu);
    }
  }

  richtung(s: number): number {
    if (s <= 0) return 0;
    this.erweitere(s);
    const pos = s / 2;
    const i = Math.floor(pos);
    return this.ths[i] + (this.ths[i + 1] - this.ths[i]) * (pos - i);
  }

  punkt(s: number, q: number, out: StreckenPunkt, yOverride?: number): StreckenPunkt {
    let x: number;
    let z: number;
    let th: number;
    if (s <= 0) {
      x = 0;
      z = -s;
      th = 0;
    } else {
      this.erweitere(s);
      const pos = s / 2;
      const i = Math.floor(pos);
      const frac = pos - i;
      x = this.xs[i] + (this.xs[i + 1] - this.xs[i]) * frac;
      z = this.zs[i] + (this.zs[i + 1] - this.zs[i]) * frac;
      th = this.ths[i] + (this.ths[i + 1] - this.ths[i]) * frac;
    }
    out.x = x + Math.cos(th) * q;
    out.z = z + Math.sin(th) * q;
    out.y = yOverride ?? this.hoehe(s);
    return out;
  }
}
