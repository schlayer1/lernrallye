import type { FahrzeugArt } from './types';

const GAENGE = [0, 11, 22, 34, 47, 61];

function setzeAudioSessionPlayback(): void {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) nav.audioSession.type = 'playback';
}

function weckeAudioContext(ctx: AudioContext): void {
  if (ctx.state === 'running' || ctx.state === 'closed') return;
  ctx.resume().catch(() => {});
  const src = ctx.createBufferSource();
  src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
  src.connect(ctx.destination);
  src.start();
}

/** Prozedurale Web-Audio-Synthese für 6-Gang-Motorgeräusch und Spiel-Effekte. */
export class RallyeAudio {
  private ctx: AudioContext | null = null;
  private haupt: GainNode | null = null;
  private motorLaut: GainNode | null = null;
  private osz: OscillatorNode[] = [];
  private filter: BiquadFilterNode | null = null;
  private roarFilter: BiquadFilterNode | null = null;
  private roarLaut: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windLaut: GainNode | null = null;
  private rauschen: AudioBuffer | null = null;
  private gangZuletzt = 0;
  private art: FahrzeugArt = 'kart';
  private an = false;

  setzeArt(art: FahrzeugArt): void {
    this.art = art;
  }

  start(): void {
    if (!this.an) return;
    if (this.ctx) {
      weckeAudioContext(this.ctx);
      return;
    }
    try {
      setzeAudioSessionPlayback();
      const AudioCtor =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = new AudioCtor();
      this.ctx = ctx;

      const haupt = ctx.createGain();
      haupt.gain.value = 0.6 * (this.an ? 1 : 0);
      const komp = ctx.createDynamicsCompressor();
      komp.threshold.value = -14;
      komp.ratio.value = 4;
      haupt.connect(komp).connect(ctx.destination);
      this.haupt = haupt;

      const rLen = 2 * ctx.sampleRate;
      const rBuf = ctx.createBuffer(1, rLen, ctx.sampleRate);
      const rData = rBuf.getChannelData(0);
      for (let i = 0; i < rLen; i++) rData[i] = 2 * Math.random() - 1;
      this.rauschen = rBuf;

      const motorLaut = ctx.createGain();
      motorLaut.gain.value = 0;
      motorLaut.connect(haupt);
      this.motorLaut = motorLaut;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      lp.Q.value = 1.4;
      this.filter = lp;

      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.value = 180;
      peak.gain.value = 7;
      peak.Q.value = 1.2;

      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = (i / 1023) * 2 - 1;
        curve[i] = Math.tanh(2.6 * x) / Math.tanh(2.6);
      }
      shaper.curve = curve;
      shaper.oversample = '2x';

      const preGain = ctx.createGain();
      preGain.gain.value = 0.55;
      preGain.connect(shaper).connect(peak).connect(lp).connect(motorLaut);

      const real = new Float32Array(24);
      const imag = new Float32Array(24);
      for (let i = 1; i < 24; i++) {
        const basis = i % 2 === 1 ? 1 : 0.55;
        imag[i] = (basis / Math.pow(i, 0.9)) * (i === 2 ? 1.3 : 1);
      }
      const welle = ctx.createPeriodicWave(real, imag);

      for (const [mult, detune, gainVal] of [
        [1, 0, 0.9],
        [0.5, 4, 0.7],
        [1, 9, 0.35],
      ] as const) {
        const osc = ctx.createOscillator();
        osc.setPeriodicWave(welle);
        osc.frequency.value = 40 * mult;
        osc.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = gainVal;
        osc.connect(g).connect(preGain);
        osc.start();
        this.osz.push(osc);
      }

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 9;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.12;
      lfo.connect(lfoGain).connect(preGain.gain);
      lfo.start();
      this.osz.push(lfo);

      const roarSrc = ctx.createBufferSource();
      roarSrc.buffer = rBuf;
      roarSrc.loop = true;
      const roarFilter = ctx.createBiquadFilter();
      roarFilter.type = 'bandpass';
      roarFilter.frequency.value = 400;
      roarFilter.Q.value = 0.9;
      const roarLaut = ctx.createGain();
      roarLaut.gain.value = 0;
      roarSrc.connect(roarFilter).connect(roarLaut).connect(motorLaut);
      roarSrc.start();
      this.roarFilter = roarFilter;
      this.roarLaut = roarLaut;

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = rBuf;
      windSrc.loop = true;
      windSrc.playbackRate.value = 0.7;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 900;
      windFilter.Q.value = 0.5;
      const windLaut = ctx.createGain();
      windLaut.gain.value = 0;
      windSrc.connect(windFilter).connect(windLaut).connect(haupt);
      windSrc.start();
      this.windFilter = windFilter;
      this.windLaut = windLaut;

      weckeAudioContext(ctx);
    } catch {
      this.ctx = null;
    }
  }

  wecke(): void {
    if (this.an && this.ctx) weckeAudioContext(this.ctx);
  }

  setzeAn(an: boolean): void {
    this.an = an;
    if (an) {
      this.start();
      this.wecke();
    }
    if (this.haupt && this.ctx) {
      this.haupt.gain.setTargetAtTime(0.6 * (an ? 1 : 0), this.ctx.currentTime, 0.05);
    }
    if (!an && this.ctx) {
      const ctx = this.ctx;
      window.setTimeout(() => {
        if (!this.an && this.ctx === ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 250);
    }
  }

  motor(v: number, boost: number, an: boolean, luft = false): void {
    if (
      !this.ctx ||
      !this.motorLaut ||
      !this.filter ||
      !this.roarFilter ||
      !this.roarLaut ||
      !this.windLaut ||
      !this.windFilter
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    let gang = 0;
    while (gang < GAENGE.length - 1 && v >= GAENGE[gang + 1]) gang++;
    const von = GAENGE[gang];
    const bis = gang < GAENGE.length - 1 ? GAENGE[gang + 1] : von + 40;
    let drehzahl = 0.22 + 0.78 * Math.min(1, (v - von) / (bis - von));
    if (gang === GAENGE.length - 1) drehzahl = Math.min(1.2, 0.3 + (v - von) / 45);
    if (luft) drehzahl = Math.min(1.25, drehzahl + 0.25);
    drehzahl += 0.15 * boost;

    if (gang !== this.gangZuletzt) {
      if (gang > this.gangZuletzt && an) this.schalten();
      this.gangZuletzt = gang;
    }

    const istMoto = this.art === 'motorrad';
    const grund = (istMoto ? 46 : 32) + drehzahl * (istMoto ? 150 : 95);
    for (let i = 0; i < 3; i++) {
      this.osz[i]?.frequency.setTargetAtTime(grund * (i === 1 ? 0.5 : 1), now, 0.04);
    }
    this.osz[3]?.frequency.setTargetAtTime(grund / 4, now, 0.05);
    this.filter.frequency.setTargetAtTime(
      (istMoto ? 420 : 300) + drehzahl * (istMoto ? 2200 : 1500) + 500 * boost,
      now,
      0.05
    );
    this.roarFilter.frequency.setTargetAtTime(280 + 900 * drehzahl, now, 0.06);
    this.roarLaut.gain.setTargetAtTime(an ? 0.12 + 0.25 * drehzahl + 0.2 * boost : 0, now, 0.08);
    this.motorLaut.gain.setTargetAtTime(an ? 0.085 + 0.03 * drehzahl + 0.03 * boost : 0, now, 0.1);

    const windAnteil = Math.min(1, v / 70);
    this.windLaut.gain.setTargetAtTime(
      an ? windAnteil * windAnteil * 0.09 + 0.03 * (luft ? 1 : 0) : 0,
      now,
      0.2
    );
    this.windFilter.frequency.setTargetAtTime(500 + 1300 * windAnteil, now, 0.2);
  }

  private schalten(): void {
    if (!this.ctx || !this.motorLaut) return;
    const now = this.ctx.currentTime;
    this.motorLaut.gain.cancelScheduledValues(now);
    this.motorLaut.gain.setValueAtTime(this.motorLaut.gain.value, now);
    this.motorLaut.gain.linearRampToValueAtTime(0.03, now + 0.05);
    this.motorLaut.gain.linearRampToValueAtTime(0.11, now + 0.16);
    this.zisch(0.12, 0.05, 2500, 900);
  }

  private ton(
    freq: number,
    dauer: number,
    typ: OscillatorType,
    delay: number,
    laut: number,
    zielFreq?: number
  ): void {
    if (!this.an || !this.ctx || !this.haupt) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = typ;
    osc.frequency.setValueAtTime(freq, t0);
    if (zielFreq) osc.frequency.exponentialRampToValueAtTime(zielFreq, t0 + dauer);
    g.gain.setValueAtTime(1e-4, t0);
    g.gain.exponentialRampToValueAtTime(laut, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + dauer);
    osc.connect(g).connect(this.haupt);
    osc.start(t0);
    osc.stop(t0 + dauer + 0.05);
  }

  private zisch(dauer: number, laut: number, von: number, bis: number): void {
    if (!this.an || !this.ctx || !this.haupt || !this.rauschen) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.rauschen;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(von, t0);
    f.frequency.exponentialRampToValueAtTime(bis, t0 + dauer);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(laut, t0);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + dauer);
    src.connect(f).connect(g).connect(this.haupt);
    src.start(t0);
    src.stop(t0 + dauer);
  }

  richtig(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.ton(f, 0.18, 'triangle', 0.07 * i, 0.2));
    this.ton(1568, 0.3, 'sine', 0.3, 0.08);
  }

  falsch(): void {
    this.ton(330, 0.22, 'sawtooth', 0, 0.12, 200);
    this.ton(220, 0.4, 'sawtooth', 0.18, 0.12, 110);
    this.quietschen(0.8);
  }

  quietschen(dauer = 0.7): void {
    if (!this.an || !this.ctx || !this.haupt) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1150, t0);
    osc.frequency.linearRampToValueAtTime(880, t0 + dauer);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 23;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 45;
    lfo.connect(lfoG).connect(osc.frequency);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(1e-4, t0);
    g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.04);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + dauer);
    osc.connect(bp).connect(g).connect(this.haupt);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + dauer + 0.05);
    lfo.stop(t0 + dauer + 0.05);
    this.zisch(dauer, 0.12, 3200, 1800);
  }

  boing(): void {
    this.ton(180, 0.32, 'sine', 0, 0.3, 720);
    this.ton(360, 0.22, 'triangle', 0.04, 0.12, 1080);
  }

  bump(): void {
    this.ton(90, 0.2, 'square', 0, 0.22, 45);
    this.zisch(0.25, 0.3, 900, 200);
  }

  perfekt(): void {
    [784, 1047, 1319, 1568, 2093].forEach((f, i) => this.ton(f, 0.2, 'triangle', 0.06 * i, 0.12));
    this.ton(2637, 0.6, 'sine', 0.3, 0.06);
  }

  ring(): void {
    [1047, 1319, 1568, 2093].forEach((f, i) => this.ton(f, 0.16, 'triangle', 0.035 * i, 0.1));
    this.zisch(0.4, 0.15, 1500, 5000);
  }

  muenze(): void {
    this.ton(988, 0.07, 'square', 0, 0.06);
    this.ton(1319, 0.18, 'square', 0.06, 0.06);
  }

  tick(): void {
    this.ton(1200 + 400 * Math.random(), 0.04, 'square', 0, 0.03);
  }

  boost(): void {
    this.zisch(0.9, 0.35, 400, 3000);
    this.ton(220, 0.5, 'sawtooth', 0, 0.04, 660);
    this.ton(2200, 0.7, 'sine', 0.05, 0.035, 4200);
  }

  countdown(go: boolean): void {
    this.ton(go ? 880 : 440, go ? 0.5 : 0.25, 'square', 0, 0.1);
  }

  schild(): void {
    this.ton(600, 0.4, 'sine', 0, 0.15, 1200);
  }

  sprung(): void {
    this.zisch(0.45, 0.22, 700, 2600);
    this.ton(260, 0.35, 'triangle', 0, 0.1, 620);
  }

  landung(): void {
    this.ton(95, 0.28, 'sine', 0, 0.45, 38);
    this.ton(160, 0.12, 'triangle', 0, 0.18, 70);
    this.zisch(0.3, 0.3, 1400, 180);
  }

  trick(kombo = 1): void {
    const noten = [659, 880, 1175, 1568, 1976, 2349, 2637].slice(0, 4 + Math.min(3, kombo));
    noten.forEach((f, i) => this.ton(f, 0.12, 'square', 0.05 * i, 0.06));
    if (kombo >= 2) this.ton(1319, 0.5, 'triangle', 0.05 * noten.length, 0.12, 2637);
  }

  stil(): void {
    this.zisch(0.35, 0.18, 1800, 600);
    this.ton(520, 0.2, 'triangle', 0, 0.08, 1040);
  }

  bruch(): void {
    this.zisch(0.6, 0.45, 1600, 120);
    this.ton(110, 0.4, 'sawtooth', 0, 0.2, 40);
    this.ton(2400, 0.25, 'square', 0.05, 0.03, 900);
    this.quietschen(0.9);
  }

  level(): void {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
      this.ton(f, 0.2, 'triangle', 0.09 * i, 0.18)
    );
  }

  ziel(): void {
    [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) =>
      this.ton(f, 0.24, 'triangle', 0.12 * i, 0.18)
    );
  }

  aus(): void {
    [440, 392, 349, 262].forEach((f, i) => this.ton(f, 0.32, 'triangle', 0.2 * i, 0.16));
  }

  stopp(): void {
    this.motor(0, 0, false);
  }

  schliessen(): void {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.haupt = null;
    this.motorLaut = null;
    this.filter = null;
    this.roarFilter = null;
    this.roarLaut = null;
    this.windFilter = null;
    this.windLaut = null;
    this.rauschen = null;
    this.gangZuletzt = 0;
    this.osz = [];
  }
}
