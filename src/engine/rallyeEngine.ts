import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RallyeAudio } from './audio';
import {
  type BatchEintrag,
  faerbeGeometrie,
  InstanzDeko,
  KonfettiFeld,
  NaturStreu,
  PartikelFeld,
} from './effects';
import { mischeAntworten } from './mathQuestions';
import { windUniform } from './natureLoader';
import { Strecke } from './track';
import type {
  Aufgabe,
  EngineEvents,
  GegnerStaerke,
  Modus,
  NaturModell,
  SpielEinstellung,
  SpielStatistik,
} from './types';
import { baueFahrzeug, type FahrzeugModell } from './vehicles';
import { LACKIERUNGEN, WELTEN, type WeltConfig } from './worlds';

const TAU = 2 * Math.PI;
const SPUREN = [-5, 0, 5];
export const TOR_FARBEN = ['#2f80ff', '#a855f7', '#ff8a00', '#14b8a6', '#e11d48'];
const KONFETTI_FARBEN = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b388ff', '#ff9f1c'];

const HINDERNIS_HOEHE = {
  fass: 1.4,
  stamm: 1.5,
  pylone: 1.1,
  sperre: 1.1,
  stroh: 1,
} as const;

type HindernisArt = keyof typeof HINDERNIS_HOEHE;

interface StilDef {
  id: string;
  name: string;
  punkte: number;
  dauer: number;
}

const STILE: StilDef[] = [
  { id: 'superman', name: 'Superman', punkte: 250, dauer: 0.75 },
  { id: 'handstand', name: 'Handstand', punkte: 350, dauer: 0.85 },
  { id: 'freihaendig', name: 'Freihändig', punkte: 200, dauer: 0.6 },
  { id: 'rolle', name: 'Fassrolle', punkte: 300, dauer: 0.6 },
  { id: 'heli', name: 'Helikopter', punkte: 400, dauer: 0.75 },
];

const STIL_RING: StilDef = { id: 'ring', name: 'Ring', punkte: 200, dauer: 0 };
const STIL_AIR: StilDef = { id: 'air', name: 'Big Air', punkte: 150, dauer: 0 };
const STIL_STAMPF: StilDef = { id: 'stampf', name: 'Draufgesprungen', punkte: 250, dauer: 0 };

type RampenArt = 'klein' | 'gross' | 'mega' | 'schanze' | 'kicker';

const RAMPEN: Record<
  RampenArt,
  { laenge: number; hoehe: number; breite: number; grund: number; faktor: number }
> = {
  klein: { laenge: 7, hoehe: 1.5, breite: 4.6, grund: 8, faktor: 0.14 },
  gross: { laenge: 9, hoehe: 2.6, breite: 5.4, grund: 10.5, faktor: 0.19 },
  mega: { laenge: 13, hoehe: 4.2, breite: 6.2, grund: 13.5, faktor: 0.24 },
  schanze: { laenge: 22, hoehe: 6.5, breite: 17, grund: 15, faktor: 0.3 },
  kicker: { laenge: 6, hoehe: 1.3, breite: 17, grund: 7.5, faktor: 0.13 },
};

const GEGNER_PROFILES = [
  { name: 'Blitz', lack: 2278750, anzug: 1332013, farbe: '#16a34a' },
  { name: 'Rakete', lack: 0xf59e0b, anzug: 8138002, farbe: '#d97706' },
  { name: 'Turbo-Tina', lack: 0xec4899, anzug: 5774471, farbe: '#db2777' },
  { name: 'Max Vollgas', lack: 9133302, anzug: 1120295, farbe: '#7c3aed' },
  { name: 'Kurven-Kim', lack: 440020, anzug: 988970, farbe: '#0891b2' },
];

const GEGNER_VERSATZ: Record<GegnerStaerke, number[]> = {
  leicht: [-25, -60, -95, -130, -170],
  mittel: [30, 8, -18, -45, -80],
  stark: [60, 38, 18, 0, -25],
};

const GEGNER_KI: Record<
  GegnerStaerke,
  { tempo: number; genau: number; trick: number; aufholen: number; bremsen: number; fehler: number }
> = {
  leicht: { tempo: 0.84, genau: 0.55, trick: 0.25, aufholen: 0.4, bremsen: 1, fehler: 0.35 },
  mittel: { tempo: 1.04, genau: 0.85, trick: 0.65, aufholen: 0.95, bremsen: 0.45, fehler: 0.1 },
  stark: { tempo: 1.075, genau: 0.95, trick: 0.9, aufholen: 1.05, bremsen: 0.28, fehler: 0.03 },
};

const NATUR_STREU = [
  { name: 'CommonTree_3', anzahl: 22, werfen: true, weite: 430 },
  { name: 'CommonTree_4', anzahl: 22, werfen: true, weite: 430 },
  { name: 'CommonTree_5', anzahl: 22, werfen: true, weite: 430 },
  { name: 'Pine_1', anzahl: 22, werfen: true, weite: 430 },
  { name: 'Pine_2', anzahl: 22, werfen: true, weite: 430 },
  { name: 'Pine_4', anzahl: 22, werfen: true, weite: 430 },
  { name: 'Pine_5', anzahl: 60, werfen: false, weite: 430 },
  { name: 'Bush_Common', anzahl: 36, werfen: true, weite: 240 },
  { name: 'Bush_Common_Flowers', anzahl: 30, werfen: true, weite: 240 },
  { name: 'Fern_1', anzahl: 30, werfen: false, weite: 150 },
  { name: 'Plant_1_Big', anzahl: 30, werfen: false, weite: 150 },
  { name: 'Plant_7_Big', anzahl: 30, werfen: false, weite: 150 },
  { name: 'Flower_3_Group', anzahl: 40, werfen: false, weite: 150 },
  { name: 'Flower_4_Group', anzahl: 30, werfen: false, weite: 150 },
  { name: 'Grass_Common_Short', anzahl: 90, werfen: false, weite: 150 },
  { name: 'Grass_Common_Tall', anzahl: 90, werfen: false, weite: 150 },
  { name: 'Grass_Wispy_Short', anzahl: 70, werfen: false, weite: 150 },
  { name: 'Rock_Medium_1', anzahl: 16, werfen: true, weite: 240 },
  { name: 'Rock_Medium_2', anzahl: 16, werfen: true, weite: 240 },
  { name: 'Rock_Medium_3', anzahl: 16, werfen: true, weite: 240 },
  { name: 'Mushroom_Common', anzahl: 20, werfen: false, weite: 150 },
  { name: 'Pebble_Round_1', anzahl: 30, werfen: false, weite: 150 },
  { name: 'Pebble_Round_3', anzahl: 30, werfen: false, weite: 150 },
];

const FARB_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTempo: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTempo;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (uTempo > 0.01) {
        vec2 weg = (vUv - vec2(0.5, 0.56)) * uTempo * 0.035 * smoothstep(0.12, 0.6, length(vUv - vec2(0.5, 0.56)));
        vec3 summe = c.rgb;
        for (int i = 1; i < 6; i++) summe += texture2D(tDiffuse, vUv - weg * float(i)).rgb;
        c.rgb = summe / 6.0;
      }
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, 1.15);
      c.rgb = (c.rgb - 0.5) * 1.05 + 0.5;
      float v = smoothstep(0.92, 0.32, length(vUv - 0.5));
      c.rgb *= mix(0.8, 1.0, v);
      gl_FragColor = c;
    }`,
};

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function makeCanvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('Canvas nicht verfügbar');
  return { c, g };
}

function canvasToTex(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = 8;
  return tex;
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fitFont(
  g: CanvasRenderingContext2D,
  text: string,
  startSize: number,
  maxWidth: number,
  font: string
): number {
  let size = startSize;
  g.font = `900 ${size}px ${font}`;
  while (g.measureText(text).width > maxWidth && size > 18) {
    size -= 4;
    g.font = `900 ${size}px ${font}`;
  }
  return size;
}

function makeShadowTex(): THREE.CanvasTexture {
  const { c, g } = makeCanvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return canvasToTex(c);
}

function makeGateBoardTex(text: string, farbe: string, font: string, ausgegraut = false): THREE.CanvasTexture {
  const { c, g } = makeCanvas(512, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(
    0,
    ausgegraut ? '#9aa1ab' : new THREE.Color(farbe).lerp(new THREE.Color('#ffffff'), 0.35).getStyle()
  );
  grad.addColorStop(1, ausgegraut ? '#5d636c' : farbe);
  g.fillStyle = grad;
  roundRect(g, 6, 6, 500, 244, 46);
  g.fill();

  g.lineWidth = 12;
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  roundRect(g, 14, 14, 484, 228, 38);
  g.stroke();

  g.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(g, 26, 26, 460, 92, 30);
  g.fill();

  const label = ausgegraut ? '✕' : text;
  const size = fitFont(g, label, 160, 430, font);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = Math.max(6, Math.round(size * 0.12));
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.strokeText(label, 256, 136);
  g.fillStyle = '#ffffff';
  g.fillText(label, 256, 136);
  return canvasToTex(c);
}

interface RampeObj {
  s: number;
  ende: number;
  laenge: number;
  d: number;
  breite: number;
  hoehe: number;
  art: RampenArt;
  sonder: boolean;
  gruppe: THREE.Group;
}

interface LoopingObj {
  s: number;
  dEin: number;
  dAus: number;
  r: number;
  b: number;
  muenzen: Array<{ a: number; mesh: THREE.Mesh; weg: boolean }>;
  ring: THREE.Mesh | null;
}

interface SonderObj {
  art: string;
  s0: number;
  s1: number;
  gruppe: THREE.Group;
  looping: LoopingObj | null;
  treffer: number;
  bewertet: boolean;
  weg: Array<{ dispose: () => void }>;
}

interface HindernisObj {
  art: HindernisArt;
  s: number;
  d: number;
  breite: number;
  teile: THREE.Object3D[];
  weg: boolean;
  fest: boolean;
  spieler: boolean;
  sonder: SonderObj | null;
}

interface TorObj {
  s: number;
  sStart: number;
  aufgabe: Aufgabe;
  gruppe: THREE.Group;
  innen: THREE.Group;
  tafeln: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  vorhaenge: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  streifen: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  bilder: THREE.MeshBasicMaterial[];
  spuren: number[];
  alter: number;
  aufgeloest: boolean;
  richtigGewaehlt: boolean;
  wahl: number;
  nachher: number;
  weg: Array<{ dispose: () => void }>;
}

interface GegnerObj {
  name: string;
  fz: FahrzeugModell;
  huelle: THREE.Group;
  trick: THREE.Group;
  schatten: THREE.Group;
  s: number;
  d: number;
  v: number;
  tempo: number;
  zielD: number;
  querV: number;
  boost: number;
  dreh: number;
  hoch: number;
  vy: number;
  luft: boolean;
  aufRampe: RampeObj | null;
  vyBoden: number;
  spin: number;
  spinZiel: number;
  wechsel: number;
  naechstesTor: number;
  wahl: Map<TorObj, number>;
  urteil: Map<TorObj, boolean>;
  rampenWahl: Map<RampeObj, boolean>;
  treffer: Set<HindernisObj>;
  schleife: { L: LoopingObj; a: number; d0: number } | null;
  fertig: boolean;
  quetsch: number;
  stampf: number;
  hopsWahl: Map<HindernisObj, boolean>;
  namensSchild: THREE.Sprite;
  versatz: number;
  zielGlatt: number;
}

/** Komplette 3D-Spiel-Engine für Menü-Vorschau, Freie Fahrt und Rennmodus. */
export class RallyeEngine {
  private readonly behaelter: HTMLElement;
  private readonly einst: SpielEinstellung;
  private readonly ereignisse: EngineEvents;
  private readonly klang: RallyeAudio | null;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly komponist: EffectComposer;
  private readonly leuchten: UnrealBloomPass;
  private readonly farbPass: ShaderPass;
  private tempo = 0;
  private readonly probe: Array<{ dispose: () => void }> = [];
  private beendet = false;
  private warm: Promise<void> | null = null;
  private qualitaet = 2;
  private readonly mobil: boolean;
  private schattenTakt = 1;
  private schattenZaehler = 0;
  private neuZeichnen = true;
  private messSumme = 0;
  private messAnzahl = 0;

  private readonly szene = new THREE.Scene();
  private readonly kamera: THREE.PerspectiveCamera;
  private strecke = new Strecke();
  private zufall: () => number = Math.random;
  private readonly vRef: number;
  private readonly torPlan: number[] = [];
  private torIndex = 0;
  private letzterTorS = -Infinity;
  private readonly rennLuecken: Array<[number, number]> = [];

  private readonly fz: FahrzeugModell;
  private readonly huelle = new THREE.Group();
  private readonly trickGruppe = new THREE.Group();
  private readonly schattenGruppe = new THREE.Group();
  private readonly ferne = new THREE.Group();
  private readonly wolken = new THREE.Group();
  private readonly sonne: THREE.DirectionalLight;
  private readonly abschnitte = new Map<number, THREE.Group>();
  private readonly funken: PartikelFeld;
  private readonly konfetti: KonfettiFeld;
  private readonly nadel: InstanzDeko;
  private readonly laub: InstanzDeko;
  private readonly steine: InstanzDeko;
  private readonly fahnen: InstanzDeko;
  private readonly reifen: InstanzDeko;
  private readonly beobachter: ResizeObserver;
  private readonly natur: Record<string, NaturStreu> | null = null;
  private readonly schrift: string;
  private readonly vorschau: boolean;
  private readonly welt: WeltConfig;
  private readonly hilfP = { x: 0, y: 0, z: 0 };
  private readonly v3 = new THREE.Vector3();
  private readonly v3b = new THREE.Vector3();
  private readonly turboTex: THREE.CanvasTexture;
  private readonly mats: {
    strasse: THREE.MeshLambertMaterial;
    rand: THREE.MeshLambertMaterial;
    gras: THREE.MeshLambertMaterial;
    pfosten: THREE.MeshStandardMaterial;
    licht: THREE.MeshBasicMaterial;
    balken: THREE.MeshStandardMaterial;
    muenze: THREE.MeshStandardMaterial;
    schach: THREE.MeshBasicMaterial;
    rampe: THREE.MeshStandardMaterial;
    rampeSeite: THREE.MeshStandardMaterial;
    bahn: THREE.MeshStandardMaterial;
    fass: THREE.MeshStandardMaterial;
    fassRing: THREE.MeshStandardMaterial;
    holz: THREE.MeshStandardMaterial;
    holzHell: THREE.MeshStandardMaterial;
    stroh: THREE.MeshStandardMaterial;
    pylone: THREE.MeshStandardMaterial;
    tunnel: THREE.MeshStandardMaterial;
    kante: THREE.MeshBasicMaterial;
    ring: THREE.MeshBasicMaterial;
    turbo: THREE.MeshBasicMaterial;
    trenner: THREE.MeshBasicMaterial;
  };
  private readonly geos: {
    pfosten: THREE.CylinderGeometry;
    kappe: THREE.SphereGeometry;
    seil: THREE.CylinderGeometry;
    fass: THREE.CylinderGeometry;
    fassBand: THREE.TorusGeometry;
    pylone: THREE.ConeGeometry;
    lampe: THREE.BoxGeometry;
    stroh: THREE.BoxGeometry;
    ring: THREE.TorusGeometry;
    muenze: THREE.BufferGeometry;
    welle: THREE.RingGeometry;
  };

  lenkZiel = 0;
  hochZiel = 0;
  beruehrung = false;

  private lenkSperre = false;
  private wischSpin: number | null = null;
  private wischFlip: number | null = null;
  private lenkung = 0;
  private s = 0;
  private d = 0;
  private v = 0;
  private grund: number;
  private boostStufe = 0;
  private dreh = 0;
  private wackeln = 0;
  private zeit = 0;
  private countdownStand = 4;
  private ausZeit = 0;
  private gemeldet = false;
  private pausiert = false;
  private letzte = 0;
  private erstesBild = true;
  private kamD = 0;
  private kamH = 0;
  private fov = 66;
  private hoch = 0;
  private vy = 0;
  private luft = false;
  private luftZeit = 0;
  private aufRampe: RampeObj | null = null;
  private spin = 0;
  private spinV = 0;
  private spinZiel: number | null = null;
  private flip = 0;
  private flipV = 0;
  private flipZiel: number | null = null;
  private flugDauer = 1;
  private stil: { art: StilDef; zeit: number } | null = null;
  private stilZuletzt = '';
  private stile: StilDef[] = [];
  private trickZuletzt = '';
  private pose = { dy: 0, dz: 0, rx: 0, rz: 0 };
  private readonly fahrerBasis = new THREE.Vector3();
  private autoPlan = { spin: 0, flip: 0, stil: false };

  private tor: TorObj | null = null;
  private tore: TorObj[] = [];
  private muenzen: Array<{ s: number; d: number; h: number; mesh: THREE.Object3D; weg: boolean }> = [];
  private readonly muenzStapel: THREE.InstancedMesh;
  private wellen: Array<{ mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; alter: number }> = [];
  private rampen: RampeObj[] = [];
  private turbos: Array<{
    s: number;
    d: number;
    breite: number;
    mesh: THREE.Mesh;
    benutzt: boolean;
  }> = [];
  private ringe: Array<{ s: number; d: number; h: number; mesh: THREE.Mesh; weg: boolean }> = [];

  private zf = 1;
  private bisFrage = 1.2;
  private gestellt = 0;
  private warteschlange: Array<{ aufgabe: Aufgabe; faellig: number }> = [];
  private geplantBis = 0;
  private serie = 0;
  private schild = false;
  private leben = 3;
  private level = 1;
  private letzterTick = 99;
  private readonly stat: SpielStatistik;
  private readonly modus: Modus;
  private phase: 'countdown' | 'fahrt' | 'aus';

  private sonder: SonderObj[] = [];
  private hindernisse: HindernisObj[] = [];
  private truemmer: Array<{
    teil: THREE.Object3D;
    v: THREE.Vector3;
    w: THREE.Vector3;
    leben: number;
  }> = [];
  private sonderBis = 560;
  private letzteSonder: string | null = null;
  private schleife: { L: LoopingObj; a: number; d0: number } | null = null;
  private vyBoden = Number.NaN;
  private kette = 0;
  private letzteLandung = -9;
  private trickEnde = -9;
  private readonly gegner: GegnerObj[] = [];
  private readonly zielS: number;
  private zielGebaut = false;
  private platz = 1;
  private platzZuletzt = 0;
  private rennZeit = 0;
  private fertig = false;
  private stossZeit = 0;
  private quetsch = 0;
  private windschatten = 0;
  private windPause = 0;
  private ueberholtZeit = -9;
  private letzterLooping = -9;
  private hochVorher = false;
  private hochSperre = false;

  constructor(
    behaelter: HTMLElement,
    einst: SpielEinstellung,
    ereignisse: EngineEvents,
    klang: RallyeAudio | null
  ) {
    this.behaelter = behaelter;
    this.einst = einst;
    this.ereignisse = ereignisse;
    this.klang = klang;
    this.welt = WELTEN[einst.welt ?? 'alpen'];
    const welt = this.welt;
    const lack = LACKIERUNGEN[einst.lack ?? 'hbs-blau'];

    this.vorschau = einst.vorschau === true;
    this.modus = this.vorschau ? 'frei' : (einst.modus ?? 'frei');
    this.grund = einst.stufe.start;
    this.phase = this.vorschau ? 'fahrt' : 'countdown';
    if (this.vorschau) {
      this.v = this.grund;
      this.zeit = 10;
      this.s = 30;
    }

    this.vRef = 30;
    this.zielS = Infinity;
    if (this.modus === 'rennen') {
      this.s = -8;
      this.zielS = 4500;
      if (einst.streckenSaat !== undefined) {
        let seed = einst.streckenSaat >>> 0;
        this.zufall = () => {
          let t = (seed = (seed + 0x6d2b79f5) >>> 0);
          t = Math.imul(t ^ (t >>> 15), 1 | t);
          return (((t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ (t >>> 14)) >>> 0) / 0x100000000;
        };
        this.strecke = new Strecke(100 * this.zufall());
      }
      this.vRef = einst.stufe.start + 13;
    }

    this.stat = {
      modus: this.modus,
      platz: null,
      teilnehmer: this.modus === 'rennen' ? GEGNER_PROFILES.length + 1 : 1,
      zeit: 0,
      punkte: 0,
      richtig: 0,
      falsch: 0,
      level: 1,
      besteSerie: 0,
      hoechstKmh: 0,
      muenzen: 0,
      tricks: 0,
      fehler: [],
    };
    this.schrift = getComputedStyle(behaelter).fontFamily || 'system-ui, sans-serif';

    const mobil =
      /iPad|iPhone|Android/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    this.mobil = mobil;
    this.qualitaet = this.vorschau || mobil ? 1 : 2;

    this.renderer = new THREE.WebGLRenderer({ antialias: !mobil, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pixelDichte());
    this.renderer.shadowMap.enabled = !mobil;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = welt.exposure;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    behaelter.appendChild(this.renderer.domElement);

    this.kamera = new THREE.PerspectiveCamera(66, 1, 0.2, 2600);
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.komponist = new EffectComposer(this.renderer, rt);
    this.komponist.addPass(new RenderPass(this.szene, this.kamera));
    this.leuchten = new UnrealBloomPass(new THREE.Vector2(256, 256), welt.bloom, 0.35, 1.05);
    this.komponist.addPass(this.leuchten);
    this.komponist.addPass(new OutputPass());
    this.farbPass = new ShaderPass(FARB_SHADER);
    this.komponist.addPass(this.farbPass);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    this.szene.environment = pmrem.fromScene(env, 0.04).texture;
    this.szene.environmentIntensity = 0.7;
    env.dispose();
    pmrem.dispose();

    const himmel = new THREE.Color(welt.himmelMitte);
    this.szene.fog = new THREE.Fog(himmel, welt.nebel[0], welt.nebel[1]);
    this.szene.background = himmel;
    this.szene.add(new THREE.HemisphereLight(welt.hemiOben, welt.hemiUnten, welt.hemiInt));

    this.sonne = new THREE.DirectionalLight(welt.sonne, welt.sonneInt);
    this.sonne.castShadow = !mobil;
    const shadowSize = this.qualitaet === 2 ? 2048 : 1024;
    this.sonne.shadow.mapSize.set(shadowSize, shadowSize);
    const cam = this.sonne.shadow.camera;
    cam.left = -55;
    cam.right = 55;
    cam.top = 55;
    cam.bottom = -55;
    cam.near = 20;
    cam.far = 320;
    this.sonne.shadow.bias = -4e-4;
    this.sonne.shadow.normalBias = 0.06;
    this.szene.add(this.sonne, this.sonne.target);

    const strassenTex = (() => {
      const { c, g } = makeCanvas(256, 512);
      g.fillStyle = welt.strasse;
      g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 9000; i++) {
        const lum = 40 + 60 * Math.random();
        g.fillStyle = `rgba(${lum},${lum + 3},${lum + 10},${0.25 + 0.3 * Math.random()})`;
        g.fillRect(256 * Math.random(), 512 * Math.random(), 1 + 2 * Math.random(), 1 + 2 * Math.random());
      }
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(52, 0, 30, 512);
      g.fillRect(174, 0, 30, 512);
      g.fillStyle = welt.strasseRand;
      g.fillRect(8, 0, 7, 512);
      g.fillRect(241, 0, 7, 512);
      g.fillStyle = welt.strasseRand;
      g.globalAlpha = 0.85;
      g.fillRect(83, 40, 5, 180);
      g.fillRect(168, 40, 5, 180);
      g.fillRect(83, 296, 5, 180);
      g.fillRect(168, 296, 5, 180);
      g.globalAlpha = 1;
      return canvasToTex(c, true);
    })();

    const grasTex = (() => {
      const { c, g } = makeCanvas(128, 128);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2500; i++) {
        const lum = 200 + 55 * Math.random();
        g.fillStyle = `rgba(${lum - 30},${lum},${lum - 40},0.5)`;
        g.fillRect(128 * Math.random(), 128 * Math.random(), 1, 2 + 3 * Math.random());
      }
      return canvasToTex(c, true);
    })();

    this.turboTex = (() => {
      const { c, g } = makeCanvas(128, 128);
      g.fillStyle = '#0b3b66';
      g.fillRect(0, 0, 128, 128);
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, '#7ff3ff');
      grad.addColorStop(1, '#2b9bff');
      g.fillStyle = grad;
      for (const y of [8, 72]) {
        g.beginPath();
        g.moveTo(14, y + 44);
        g.lineTo(64, y);
        g.lineTo(114, y + 44);
        g.lineTo(92, y + 44);
        g.lineTo(64, y + 20);
        g.lineTo(36, y + 44);
        g.closePath();
        g.fill();
      }
      return canvasToTex(c, true);
    })();

    const grasMat = new THREE.MeshLambertMaterial({ map: grasTex, vertexColors: true });
    grasMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vWelt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vWelt;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float flecken = sin(vWelt.x * 0.043 + sin(vWelt.y * 0.031) * 2.0) * sin(vWelt.y * 0.051 + sin(vWelt.x * 0.027) * 2.0);
        float fein = sin(vWelt.x * 0.21 + vWelt.y * 0.17) * sin(vWelt.y * 0.23 - vWelt.x * 0.13);
        float w = smoothstep(-0.6, 0.9, flecken + fein * 0.25);
        diffuseColor.rgb *= mix(vec3(0.78, 0.9, 0.72), vec3(1.12, 1.06, 0.82), w);`
        );
    };

    const randTex = (() => {
      const { c, g } = makeCanvas(32, 64);
      g.fillStyle = welt.randA;
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = welt.randB;
      g.fillRect(0, 32, 32, 32);
      return canvasToTex(c, true);
    })();

    const schachTex = (() => {
      const { c, g } = makeCanvas(256, 32);
      for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 2; y++) {
          g.fillStyle = (x + y) % 2 ? '#151515' : '#f5f5f5';
          g.fillRect(16 * x, 16 * y, 16, 16);
        }
      }
      return canvasToTex(c);
    })();

    const rampeTex = (() => {
      const { c, g } = makeCanvas(256, 256);
      const grad = g.createLinearGradient(0, 256, 0, 0);
      grad.addColorStop(0, '#ff7a1a');
      grad.addColorStop(1, '#ffc531');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 32) {
        g.fillStyle = (x / 32) % 2 ? '#151515' : '#ffd23f';
        g.fillRect(x, 0, 32, 18);
        g.fillRect(x, 238, 32, 18);
      }
      g.fillStyle = 'rgba(255,255,255,0.92)';
      for (const y of [64, 128, 192]) {
        g.beginPath();
        g.moveTo(60, y + 28);
        g.lineTo(128, y - 22);
        g.lineTo(196, y + 28);
        g.lineTo(172, y + 28);
        g.lineTo(128, y - 2);
        g.lineTo(84, y + 28);
        g.closePath();
        g.fill();
      }
      return canvasToTex(c);
    })();

    const bahnTex = (() => {
      const { c, g } = makeCanvas(128, 256);
      const grad = g.createLinearGradient(0, 0, 128, 0);
      grad.addColorStop(0, '#1d4ed8');
      grad.addColorStop(0.5, '#3b82f6');
      grad.addColorStop(1, '#1d4ed8');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 256);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 10, 256);
      g.fillRect(118, 0, 10, 256);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      for (const y of [40, 168]) {
        g.beginPath();
        g.moveTo(30, y + 40);
        g.lineTo(64, y);
        g.lineTo(98, y + 40);
        g.lineTo(84, y + 40);
        g.lineTo(64, y + 18);
        g.lineTo(44, y + 40);
        g.closePath();
        g.fill();
      }
      return canvasToTex(c, true);
    })();

    this.mats = {
      strasse: new THREE.MeshLambertMaterial({ map: strassenTex }),
      rand: new THREE.MeshLambertMaterial({ map: randTex }),
      gras: grasMat,
      pfosten: new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: 0.25, metalness: 0.4 }),
      licht: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.3, 1.3), toneMapped: false }),
      balken: new THREE.MeshStandardMaterial({ color: 2766182, roughness: 0.4, metalness: 0.3 }),
      muenze: new THREE.MeshStandardMaterial({
        color: 0xffc531,
        roughness: 0.22,
        metalness: 1,
        emissive: 5913600,
      }),
      schach: new THREE.MeshBasicMaterial({
        map: schachTex,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      rampe: new THREE.MeshStandardMaterial({
        map: rampeTex,
        roughness: 0.45,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
      rampeSeite: new THREE.MeshStandardMaterial({
        color: 3422790,
        roughness: 0.6,
        metalness: 0.3,
        side: THREE.DoubleSide,
      }),
      bahn: new THREE.MeshStandardMaterial({
        map: bahnTex,
        roughness: 0.4,
        metalness: 0.2,
        side: THREE.DoubleSide,
      }),
      fass: new THREE.MeshStandardMaterial({ color: 0xd92d20, roughness: 0.35, metalness: 0.5 }),
      fassRing: new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.3, metalness: 0.6 }),
      holz: new THREE.MeshStandardMaterial({ color: 7029795, roughness: 0.9 }),
      holzHell: new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.8 }),
      stroh: new THREE.MeshStandardMaterial({ color: 0xe8c25a, roughness: 0.95 }),
      pylone: new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5 }),
      tunnel: new THREE.MeshStandardMaterial({ color: 5988720, roughness: 0.9, side: THREE.DoubleSide }),
      kante: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.75, 1.1), toneMapped: false }),
      ring: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.4, 1.35), toneMapped: false }),
      turbo: new THREE.MeshBasicMaterial({
        map: this.turboTex,
        color: new THREE.Color(1.7, 1.7, 1.7),
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
      trenner: new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    };

    this.geos = {
      pfosten: new THREE.CylinderGeometry(0.2, 0.26, 6.6, 14),
      kappe: new THREE.SphereGeometry(0.36, 16, 10),
      seil: new THREE.CylinderGeometry(0.05, 0.05, 1, 6),
      fass: new THREE.CylinderGeometry(0.7, 0.7, 1.5, 18),
      fassBand: new THREE.TorusGeometry(0.71, 0.06, 6, 20),
      pylone: new THREE.ConeGeometry(0.45, 1.25, 16),
      lampe: new THREE.BoxGeometry(0.9, 0.12, 2.4),
      stroh: new THREE.BoxGeometry(2.3, 1, 1.5),
      ring: new THREE.TorusGeometry(2.5, 0.3, 12, 44),
      muenze: new THREE.CylinderGeometry(0.75, 0.75, 0.16, 28).rotateX(Math.PI / 2),
      welle: new THREE.RingGeometry(0.9, 1.25, 48),
    };

    this.baueFerne(himmel);
    this.fz = baueFahrzeug(einst.fahrzeug, makeShadowTex(), { lack: lack.lack, anzug: lack.anzug });
    this.fahrerBasis.copy(this.fz.fahrer.position);
    this.trickGruppe.position.y = 1.4;
    this.fz.gruppe.position.y = -1.4;
    this.trickGruppe.add(this.fz.gruppe);
    this.huelle.add(this.trickGruppe);
    this.schatten(this.fz.gruppe);
    this.szene.add(this.huelle);
    this.schattenGruppe.add(this.fz.schatten);
    this.szene.add(this.schattenGruppe);

    const funkenTex = (() => {
      const { c, g } = makeCanvas(64, 64);
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return canvasToTex(c);
    })();
    this.funken = new PartikelFeld(800, funkenTex);
    this.szene.add(this.funken.punkte);

    this.konfetti = new KonfettiFeld(700);
    this.szene.add(this.konfetti.mesh);

    this.nadel = new InstanzDeko(this.nadelGeo(), 260);
    this.laub = new InstanzDeko(this.laubGeo(), 260);
    this.steine = new InstanzDeko(faerbeGeometrie(new THREE.DodecahedronGeometry(1, 0), '#9aa0a8'), 120);
    this.fahnen = new InstanzDeko(this.fahnenGeo(), 90, true);
    this.reifen = new InstanzDeko(this.reifenGeo(), 70);
    this.szene.add(this.nadel.mesh, this.laub.mesh, this.steine.mesh, this.fahnen.mesh, this.reifen.mesh);
    for (const d of [this.nadel, this.laub, this.steine, this.fahnen, this.reifen]) {
      d.mesh.castShadow = true;
    }

    this.muenzStapel = new THREE.InstancedMesh(this.geos.muenze, this.mats.muenze, 320);
    this.muenzStapel.frustumCulled = false;
    this.muenzStapel.count = 0;
    this.szene.add(this.muenzStapel);

    if (einst.natur) {
      this.natur = this.baueNaturBatches(einst.natur);
    }

    if (this.modus === 'rennen') this.baueRennplan();
    if (!this.vorschau) this.baueTorbogen(10, 'START');
    if (this.modus === 'rennen') this.baueGegner();
    this.pflegeAbschnitte();

    this.beobachter = new ResizeObserver(() => this.groesse());
    this.beobachter.observe(behaelter);
    this.groesse();

    const startLoop = () => {
      if (this.beendet) return;
      this.letzte = performance.now();
      this.renderer.setAnimationLoop(() => this.bild());
    };
    if (this.vorschau) {
      startLoop();
    } else {
      this.warm = this.aufwaermen();
      this.warm.then(startLoop, startLoop);
    }
  }

  private baueNaturBatches(naturMap: Record<string, NaturModell>): Record<string, NaturStreu> {
    const infoMap = new Map<
      THREE.Material,
      { geometrien: Set<THREE.BufferGeometry>; instanzen: number; werfen: boolean; weite: number }
    >();

    for (const item of NATUR_STREU) {
      const mod = naturMap[item.name];
      if (!mod) continue;
      for (const teil of mod.teile) {
        const entry = infoMap.get(teil.material) ?? {
          geometrien: new Set(),
          instanzen: 0,
          werfen: false,
          weite: 0,
        };
        entry.geometrien.add(teil.geometrie);
        entry.instanzen += item.anzahl;
        entry.werfen ||= item.werfen;
        entry.weite = Math.max(entry.weite, item.weite);
        infoMap.set(teil.material, entry);
      }
    }

    const batches = new Map<THREE.Material, BatchEintrag>();
    for (const [mat, info] of infoMap) {
      let maxVerts = 0;
      let maxIdx = 0;
      for (const g of info.geometrien) {
        maxVerts += g.attributes.position.count;
        maxIdx += g.index?.count ?? 0;
      }
      const batch = new THREE.BatchedMesh(info.instanzen, maxVerts, maxIdx, mat);
      batch.frustumCulled = false;
      batch.castShadow = info.werfen;
      batch.receiveShadow = true;
      batch.userData.geteilt = true;
      const hilfKam = new THREE.PerspectiveCamera();
      const weite = info.weite;
      batch.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
        let cam = camera;
        if (camera instanceof THREE.PerspectiveCamera) {
          hilfKam.copy(camera);
          hilfKam.far = weite * this.sichtFaktor();
          hilfKam.updateProjectionMatrix();
          cam = hilfKam;
        }
        THREE.BatchedMesh.prototype.onBeforeRender.call(
          batch,
          renderer,
          scene,
          cam,
          geometry,
          material,
          group
        );
      };
      const geoIds = new Map<THREE.BufferGeometry, number>();
      for (const g of info.geometrien) geoIds.set(g, batch.addGeometry(g));
      batches.set(mat, { mesh: batch, geometrien: geoIds });
      this.szene.add(batch);
    }

    const streu: Record<string, NaturStreu> = {};
    for (const item of NATUR_STREU) {
      const mod = naturMap[item.name];
      if (mod) streu[item.name] = new NaturStreu(mod, item.anzahl, batches);
    }
    return streu;
  }

  private nadelGeo(): THREE.BufferGeometry {
    const stamm = faerbeGeometrie(new THREE.CylinderGeometry(0.28, 0.38, 2.2, 6).translate(0, 1.1, 0), '#6b4a2f');
    const teile = [stamm];
    for (const [r, h, y] of [
      [2.6, 3.6, 3.2],
      [2, 3, 5],
      [1.3, 2.4, 6.6],
    ]) {
      teile.push(faerbeGeometrie(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), '#2f7d3a'));
    }
    return mergeGeometries(teile) ?? stamm;
  }

  private laubGeo(): THREE.BufferGeometry {
    const stamm = faerbeGeometrie(new THREE.CylinderGeometry(0.3, 0.42, 2.6, 6).translate(0, 1.3, 0), '#7a5232');
    const teile = [stamm];
    for (const [x, y, z, r, col] of [
      [0, 4.2, 0, 2.3, '#4caf3f'],
      [1.2, 3.6, 0.4, 1.6, '#5cbf4a'],
      [-1.1, 3.8, -0.3, 1.7, '#43a339'],
      [0.2, 5.4, -0.2, 1.5, '#6acb55'],
    ] as const) {
      teile.push(faerbeGeometrie(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), col));
    }
    return mergeGeometries(teile) ?? stamm;
  }

  private fahnenGeo(): THREE.BufferGeometry {
    const mast = faerbeGeometrie(new THREE.CylinderGeometry(0.08, 0.1, 6.4, 6).translate(0, 3.2, 0), '#d9dde4');
    const tuch = new THREE.BufferGeometry();
    tuch.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 6.3, 0, 0, 4.5, 0, 2.4, 5.6, 0.3, 0, 4.5, 0, 0, 6.3, 0, 2.4, 5.6, -0.3], 3)
    );
    tuch.computeVertexNormals();
    return mergeGeometries([mast, faerbeGeometrie(tuch, '#ffffff')]) ?? mast;
  }

  private reifenGeo(): THREE.BufferGeometry {
    const teile: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      teile.push(
        faerbeGeometrie(
          new THREE.TorusGeometry(0.55, 0.26, 6, 12).rotateX(Math.PI / 2).translate(0, 0.26 + 0.5 * i, 0),
          '#2a2c31'
        )
      );
    }
    teile.push(
      faerbeGeometrie(
        new THREE.TorusGeometry(0.56, 0.08, 4, 12).rotateX(Math.PI / 2).translate(0, 1.27, 0),
        '#ffffff'
      )
    );
    return mergeGeometries(teile) ?? teile[0];
  }

  private baueFerne(himmel: THREE.Color): void {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(2000, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: {
          oben: { value: new THREE.Color(this.welt.himmelOben) },
          mitte: { value: himmel },
          sonne: { value: new THREE.Vector3(-0.45, 0.35, -0.82).normalize() },
        },
        vertexShader: `
          varying vec3 vRichtung;
          void main() {
            vRichtung = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 oben;
          uniform vec3 mitte;
          uniform vec3 sonne;
          varying vec3 vRichtung;
          void main() {
            float h = max(vRichtung.y, 0.0);
            vec3 farbe = mix(mitte, oben, pow(h, 0.55));
            float s = max(dot(normalize(vRichtung), sonne), 0.0);
            farbe += vec3(1.0, 0.9, 0.7) * (pow(s, 900.0) * 2.4 + pow(s, 14.0) * 0.18);
            gl_FragColor = vec4(farbe, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    sky.renderOrder = -10;
    this.ferne.add(sky);

    const boden = new THREE.Mesh(
      new THREE.CircleGeometry(2400, 48).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: this.welt.boden })
    );
    boden.position.y = -10.5;
    this.ferne.add(boden);

    const berge: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * TAU + 0.15 * Math.random();
      const dist = 1150 + 350 * Math.random();
      const h = 160 + 260 * Math.random();
      const r = 180 + 200 * Math.random();
      const berg = new THREE.ConeGeometry(r, h, 7, 3).toNonIndexed();
      berg.deleteAttribute('uv');
      const pos = berg.attributes.position;
      const cols = new Float32Array(3 * pos.count);
      const fels = new THREE.Color(this.welt.bergFels);
      const schnee = new THREE.Color(this.welt.bergGipfel);
      const tmp = new THREE.Color();
      for (let k = 0; k < pos.count; k++) {
        const ratio = pos.getY(k) / h + 0.5;
        tmp.copy(fels).lerp(schnee, ratio > 0.62 ? 1 : 0);
        cols.set([tmp.r, tmp.g, tmp.b], 3 * k);
      }
      berg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      berg.translate(Math.cos(ang) * dist, h / 2 - 30, Math.sin(ang) * dist);
      berge.push(berg);
    }
    const bergGeo = mergeGeometries(berge);
    if (bergGeo) {
      this.ferne.add(
        new THREE.Mesh(
          bergGeo,
          new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false })
        )
      );
    }

    const wolkenTeile: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * TAU;
      const dist = 600 + 400 * Math.random();
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = 150 + 120 * Math.random();
      const anzahl = 4 + Math.floor(4 * Math.random());
      for (let j = 0; j < anzahl; j++) {
        const w = new THREE.IcosahedronGeometry(18 + 16 * Math.random(), 1);
        w.scale(1, 0.62, 1);
        w.translate(x + (j - anzahl / 2) * 20 + 8 * Math.random(), y + 8 * Math.random(), z + 14 * Math.random());
        wolkenTeile.push(w);
      }
    }
    const wolkenGeo = mergeGeometries(wolkenTeile);
    if (wolkenGeo) {
      this.wolken.add(
        new THREE.Mesh(
          wolkenGeo,
          new THREE.MeshLambertMaterial({
            color: this.welt.wolke,
            emissive: this.welt.wolkeEmissive,
            flatShading: true,
            fog: false,
          })
        )
      );
    }
    this.ferne.add(this.wolken);
    this.szene.add(this.ferne);
  }

  private band(
    s0: number,
    s1: number,
    qs: number[],
    hoeheFn: (s: number, q: number) => number,
    uvFn: (s: number, q: number, qIdx: number) => [number, number],
    colFn?: (s: number, q: number, out: THREE.Color) => void
  ): THREE.BufferGeometry {
    const segs = Math.max(2, Math.round((s1 - s0) / 2) + 1);
    const cols = qs.length;
    const pos = new Float32Array(segs * cols * 3);
    const uv = new Float32Array(segs * cols * 2);
    const farben = colFn ? new Float32Array(segs * cols * 3) : null;
    const tmpCol = new THREE.Color();
    const p = this.hilfP;

    for (let i = 0; i < segs; i++) {
      const s = s0 + ((s1 - s0) * i) / (segs - 1);
      for (let j = 0; j < cols; j++) {
        const q = qs[j];
        this.strecke.punkt(s, q, p, hoeheFn(s, q));
        const idx = i * cols + j;
        pos[3 * idx] = p.x;
        pos[3 * idx + 1] = p.y;
        pos[3 * idx + 2] = p.z;
        const [u, v] = uvFn(s, q, j);
        uv[2 * idx] = u;
        uv[2 * idx + 1] = v;
        if (farben && colFn) {
          colFn(s, q, tmpCol);
          farben[3 * idx] = tmpCol.r;
          farben[3 * idx + 1] = tmpCol.g;
          farben[3 * idx + 2] = tmpCol.b;
        }
      }
    }

    const indices: number[] = [];
    for (let i = 0; i < segs - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        indices.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (farben) geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private baueAbschnitt(idx: number): void {
    const s0 = 40 * idx;
    const s1 = s0 + 40;
    const str = this.strecke;
    const g = new THREE.Group();

    g.add(new THREE.Mesh(this.band(s0, s1, [-8, 8], (s) => str.hoehe(s), (s, q) => [(q + 8) / 16, s / 14]), this.mats.strasse));

    const hell = new THREE.Color(this.welt.grasHell);
    const dunkel = new THREE.Color(this.welt.grasDunkel);
    const warm = new THREE.Color(this.welt.grasWarm);

    for (const seite of [-1, 1]) {
      const randQs = seite < 0 ? [-9.2, -8] : [8, 9.2];
      g.add(new THREE.Mesh(this.band(s0, s1, randQs, (s) => str.hoehe(s) + 0.03, (s, _q, j) => [j, s / 3]), this.mats.rand));

      const base = [9.2, 12, 18, 28, 40, 55, 70];
      const grasQs = seite < 0 ? base.map((v) => -v).reverse() : base;
      g.add(
        new THREE.Mesh(
          this.band(
            s0,
            s1,
            grasQs,
            (s, q) => str.gelaende(s, q),
            (s, q) => [q / 5, s / 5],
            (s, q, out) => {
              const t = 0.5 + 0.5 * Math.sin(0.09 * s + 0.21 * q) * Math.cos(0.031 * s - 0.13 * q);
              out.copy(dunkel).lerp(hell, t);
              if (Math.abs(q) < 10) out.multiplyScalar(0.82);
              const w = Math.max(0, Math.sin(0.013 * s + 0.05 * q) - 0.6);
              out.lerp(warm, w);
            }
          ),
          this.mats.gras
        )
      );
    }

    if (this.natur) {
      this.streueNatur(s0);
    } else {
      for (let i = 0; i < 12; i++) {
        const s = s0 + 40 * Math.random();
        const q = (Math.random() < 0.5 ? -1 : 1) * (15 + 40 * Math.pow(Math.random(), 1.3));
        str.punkt(s, q, this.hilfP, str.gelaende(s, q) - 0.2);
        const r = Math.random();
        const t = this.welt.naturTint;
        if (r < 0.45) this.nadel.setze(this.hilfP.x, this.hilfP.y, this.hilfP.z, 0.8 + 0.8 * Math.random(), Math.random(), undefined, t);
        else if (r < 0.88) this.laub.setze(this.hilfP.x, this.hilfP.y, this.hilfP.z, 0.8 + 0.7 * Math.random(), Math.random(), undefined, t);
        else this.steine.setze(this.hilfP.x, this.hilfP.y + 0.3, this.hilfP.z, 0.8 + 1.6 * Math.random(), Math.random(), undefined, t);
      }
    }

    if (idx > 0) {
      const col = new THREE.Color();
      for (const seite of [-1, 1]) {
        const s = s0 + 6 + 28 * Math.random();
        const q = seite * (12.6 + 0.8 * Math.random());
        str.punkt(s, q, this.hilfP, str.gelaende(s, q) - 0.1);
        col.set(KONFETTI_FARBEN[Math.floor(Math.random() * KONFETTI_FARBEN.length)]);
        this.fahnen.setze(this.hilfP.x, this.hilfP.y, this.hilfP.z, 0.9 + 0.25 * Math.random(), 0, col);
      }
      if (Math.abs(str.kruemmung(s0 + 20)) > 0.004 || Math.random() < 0.25) {
        const seite = str.kruemmung(s0 + 20) > 0 ? -1 : 1;
        const s = s0 + 40 * Math.random();
        for (let i = 0; i < 3; i++) {
          const q = seite * (12.8 + 1.25 * i);
          str.punkt(s + 0.6 * i, q, this.hilfP, str.gelaende(s, q) - 0.05);
          col.set(i % 2 ? '#ffffff' : '#ff4d4d');
          this.reifen.setze(this.hilfP.x, this.hilfP.y, this.hilfP.z, 1, 0, col);
        }
      }
    }

    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.receiveShadow = true;
    });
    this.szene.add(g);
    this.abschnitte.set(idx, g);
  }

  private streueNatur(s0: number): void {
    const str = this.strecke;
    const nat = this.natur;
    if (!nat) return;

    const dichte = this.mobil
      ? this.qualitaet >= 1
        ? 0.55
        : 0.4
      : this.qualitaet === 2
        ? 1
        : this.qualitaet === 1
          ? 0.75
          : 0.45;
    const setze = (name: string, qMin: number, qMax: number, sMin: number, sMax: number, tief = 0.15) => {
      const st = nat[name];
      if (!st) return;
      const s = s0 + 40 * Math.random();
      const q = (Math.random() < 0.5 ? -1 : 1) * (qMin + Math.random() * (qMax - qMin));
      str.punkt(s, q, this.hilfP, str.gelaende(s, q) - tief);
      st.setze(
        this.hilfP.x,
        this.hilfP.y,
        this.hilfP.z,
        Math.random() * TAU,
        sMin + Math.random() * (sMax - sMin),
        Math.random(),
        this.welt.naturTint
      );
    };
    const count = (n: number) => Math.round(n * dichte + 0.6 * Math.random());

    const baeume = ['CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_4'];
    for (let i = 0; i < count(5); i++) setze(baeume[Math.floor(Math.random() * baeume.length)], 15, 42, 1.3, 2.1, 0.3);
    for (let i = 0; i < count(4); i++) setze('Pine_5', 40, 62, 1.6, 2.4, 0.3);
    for (let i = 0; i < count(3); i++) setze(Math.random() < 0.55 ? 'Bush_Common' : 'Bush_Common_Flowers', 12.5, 24, 1.1, 1.9);
    const blumen = ['Fern_1', 'Plant_1_Big', 'Plant_7_Big', 'Flower_3_Group', 'Flower_4_Group', 'Flower_3_Group'];
    for (let i = 0; i < count(4); i++) setze(blumen[Math.floor(Math.random() * blumen.length)], 11, 26, 0.9, 1.6, 0.05);
    const graeser = ['Grass_Common_Short', 'Grass_Common_Tall', 'Grass_Wispy_Short'];
    for (let i = 0; i < count(10); i++) setze(graeser[Math.floor(Math.random() * graeser.length)], 10, 28, 1, 1.7, 0.05);
    const felsen = ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'];
    for (let i = 0; i < count(1.4); i++) setze(felsen[Math.floor(3 * Math.random())], 13, 46, 1, 2.6, 0.4);
    if (Math.random() < 0.5) setze('Mushroom_Common', 10.5, 16, 0.9, 1.5, 0.05);
    for (let i = 0; i < count(2); i++) setze(Math.random() < 0.5 ? 'Pebble_Round_1' : 'Pebble_Round_3', 10, 14, 1.2, 2.4, 0.05);
  }

  private pflegeAbschnitte(): void {
    const von = Math.floor((this.s - 40) / 40);
    const bis = Math.floor((this.s + 460) / 40);
    for (const [idx, g] of this.abschnitte) {
      if (idx < von || idx > bis) {
        g.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
        this.szene.remove(g);
        this.abschnitte.delete(idx);
      }
    }
    for (let i = von; i <= bis; i++) {
      if (!this.abschnitte.has(i)) this.baueAbschnitt(i);
    }
  }

  private platziere(obj: THREE.Object3D, s: number, q = 0, neigung = false): void {
    this.strecke.punkt(s, q, this.hilfP);
    obj.position.set(this.hilfP.x, this.hilfP.y, this.hilfP.z);
    obj.rotation.order = 'YXZ';
    obj.rotation.set(neigung ? Math.atan(this.strecke.steigung(s)) : 0, -this.strecke.richtung(s), 0);
  }

  private baueTorbogen(s: number, titel: string): void {
    const g = new THREE.Group();
    this.platziere(g, s);
    for (const seite of [-1, 1]) {
      const p = new THREE.Mesh(this.geos.pfosten, this.mats.pfosten);
      p.scale.set(1.6, 1.15, 1.6);
      p.position.set(12.4 * seite, 3.8, 0);
      g.add(p);
    }
    const { c, g: ctx } = makeCanvas(1024, 160);
    for (let x = 0; x < 25.6; x++) {
      for (let y = 0; y < 4; y++) {
        ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        ctx.fillRect(40 * x, 40 * y, 40, 40);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, 300, 22, 424, 116, 30);
    ctx.fill();
    ctx.font = `900 92px ${this.schrift}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(titel, 512, 84);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(25.6, 4),
      new THREE.MeshBasicMaterial({ map: canvasToTex(c), side: THREE.DoubleSide, toneMapped: false })
    );
    banner.position.y = 7.6;
    g.add(banner);
    const linie = new THREE.Mesh(
      this.band(s - 1.2, s + 1.2, [-8, 8], (x) => this.strecke.hoehe(x) + 0.02, (x, q) => [(q + 8) / 16, (x - s + 1.2) / 2.4]),
      this.mats.schach
    );
    this.szene.add(linie, g);
  }

  private keil(breite: number, laenge: number, hoehe: number) {
    const oben = new THREE.BufferGeometry();
    oben.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [-breite / 2, 0, 0, breite / 2, 0, 0, breite / 2, hoehe, -laenge, -breite / 2, hoehe, -laenge],
        3
      )
    );
    oben.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    oben.setIndex([0, 1, 2, 0, 2, 3]);
    oben.computeVertexNormals();

    const seiten = new THREE.BufferGeometry();
    seiten.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -breite / 2, 0, 0, -breite / 2, hoehe, -laenge, -breite / 2, 0, -laenge,
          breite / 2, 0, 0, breite / 2, 0, -laenge, breite / 2, hoehe, -laenge,
          -breite / 2, 0, -laenge, -breite / 2, hoehe, -laenge, breite / 2, hoehe, -laenge,
          -breite / 2, 0, -laenge, breite / 2, hoehe, -laenge, breite / 2, 0, -laenge,
        ],
        3
      )
    );
    seiten.computeVertexNormals();
    return { oben, seiten };
  }

  private setzeRampe(
    s: number,
    d: number,
    art: RampenArt,
    limit: number,
    sonder = false,
    vErw?: number
  ): number {
    const { laenge, hoehe, breite } = RAMPEN[art];
    const vBasis = vErw ?? (this.modus === 'rennen' ? this.vRef + 2 : Math.max(this.v, this.grund) + 2);
    const vy = this.abflug(art, vBasis, true);
    const flugT = (vy + Math.sqrt(vy * vy + 56 * hoehe)) / 28;
    const ende = s + laenge + vBasis * flugT + 14;
    if (ende > limit) {
      if (art === 'mega') return this.setzeRampe(s, d, 'gross', limit, sonder, vErw);
      if (art === 'gross') return this.setzeRampe(s, d, 'klein', limit, sonder, vErw);
      return s;
    }

    const g = new THREE.Group();
    this.platziere(g, s, d, true);
    const { oben, seiten } = this.keil(breite, laenge, hoehe);
    g.add(new THREE.Mesh(oben, this.mats.rampe), new THREE.Mesh(seiten, this.mats.rampeSeite));

    const kante = new THREE.Mesh(new THREE.BoxGeometry(breite + 0.1, 0.14, 0.2), this.mats.kante);
    kante.position.set(0, hoehe, -laenge);
    g.add(kante);

    for (const seite of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.22, hoehe, 0.22), this.mats.rampeSeite);
      st.position.set((seite * breite) / 2, hoehe / 2, -laenge + 0.12);
      g.add(st);
    }
    this.schatten(g, true);
    this.szene.add(g);

    if (art === 'mega' || art === 'schanze') {
      for (const seite of [-1, 1]) {
        const pf = new THREE.Mesh(this.geos.pfosten, this.mats.kante);
        pf.scale.set(0.5, 0.7, 0.5);
        pf.position.set((seite * (breite + 0.6)) / 2, hoehe + 2.2, -laenge);
        g.add(pf);
      }
    }

    this.rampen.push({ s, ende, laenge, d, breite, hoehe, art, sonder, gruppe: g });
    if (art === 'mega' && !sonder) this.setzeTurbo(s - 30, d);

    const scheitelT = vy / 28;
    const nMuenzen = art === 'mega' || art === 'schanze' ? 12 : art === 'gross' ? 9 : 7;
    const step = flugT / (nMuenzen + 1);
    for (let i = 1; i <= nMuenzen; i++) {
      const t = step * i;
      if (art !== 'klein' && art !== 'kicker' && Math.abs(t - scheitelT) < 0.8 * step) continue;
      this.setzeMuenze(s + laenge + vBasis * t, d, hoehe + vy * t - (28 * t * t) / 2 + 1.3);
    }

    if (art !== 'klein' && art !== 'kicker') {
      const rS = s + laenge + vBasis * scheitelT;
      const rH = hoehe + (vy * vy) / 56 + 1.3;
      const ring = new THREE.Mesh(this.geos.ring, this.mats.ring);
      this.platziere(ring, rS, d);
      ring.position.y += rH;
      this.szene.add(ring);
      this.ringe.push({ s: rS, d, h: rH, mesh: ring, weg: false });
    }
    return ende;
  }

  private setzeTurbos(s: number, limit: number): number {
    let spur = SPUREN[Math.floor(3 * this.zufall())];
    let pos = s;
    const anzahl = 2 + (this.zufall() < 0.5 ? 1 : 0);
    for (let i = 0; i < anzahl; i++) {
      const ts = s + 24 * i;
      if (ts + 20 > limit) break;
      const geo = this.band(
        ts,
        ts + 6,
        [spur - 2, spur + 2],
        (x) => this.strecke.hoehe(x) + 0.04,
        (x, q) => [(q - spur + 2) / 4, (x - ts) / 3]
      );
      const mesh = new THREE.Mesh(geo, this.mats.turbo);
      this.szene.add(mesh);
      this.turbos.push({ s: ts, d: spur, breite: 4.8, mesh, benutzt: false });
      for (let k = 0; k < 3; k++) this.setzeMuenze(ts + 9 + 4 * k, spur, 1.3);
      pos = ts + 22;
      const rest = SPUREN.filter((x) => x !== spur);
      spur = rest[Math.floor(this.zufall() * rest.length)];
    }
    return pos;
  }

  private setzeSchlange(s: number, limit: number): number {
    const laenge = Math.min(60, limit - s);
    if (laenge < 30) return s;
    const phase = this.zufall() * TAU;
    const n = Math.floor(laenge / 5);
    for (let i = 0; i < n; i++) {
      this.setzeMuenze(s + 5 * i, 5.5 * Math.sin(0.55 * i + phase), 1.3);
    }
    return s + laenge;
  }

  private setzeMuenze(s: number, d: number, h: number): void {
    const obj = new THREE.Object3D();
    this.strecke.punkt(s, d, this.hilfP);
    obj.position.set(this.hilfP.x, this.hilfP.y + h, this.hilfP.z);
    this.muenzen.push({ s, d, h, mesh: obj, weg: false });
  }

  private plane(s0: number, s1: number): number {
    let s = s0;
    let i = 0;
    const hochAnteil = this.modus === 'rennen' ? 0.3 : Math.min(0.45, 0.16 + (this.level - 1) * 0.05);
    while (s1 - s > 34) {
      const r = this.zufall();
      const spur = SPUREN[Math.floor(3 * this.zufall())];
      const l = this.zufall();
      const art: RampenArt = l < hochAnteil && s - 30 > s0 ? 'mega' : l < hochAnteil + 0.4 ? 'gross' : 'klein';
      let neu =
        i === 0 || r < 0.44
          ? this.setzeRampe(s, spur, art, s1)
          : r < 0.58
            ? this.setzeTurbos(s, s1)
            : r < 0.66
              ? this.setzeSchlange(s, s1)
              : r < 0.83
                ? this.setzeStroh(s, s1)
                : this.setzeFassReihe(s, s1);
      if (neu <= s) neu = this.setzeSchlange(s, s1);
      if (neu <= s) break;
      s = neu + 8 + 12 * this.zufall();
      i++;
    }
    return Math.max(s, s0 + 30);
  }

  private setzeStroh(s: number, limit: number): number {
    const pos = s + 30;
    if (pos + 15 > limit) return s;
    const teile: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(this.geos.stroh, this.mats.stroh);
      this.platziere(m, pos, -7.2 + 2.4 * i);
      m.position.y += 0.5;
      m.rotation.y += (this.zufall() - 0.5) * 0.2;
      this.szene.add(m);
      teile.push(m);
    }
    this.hindernisse.push({
      art: 'stroh',
      s: pos,
      d: 0,
      breite: 17,
      teile,
      weg: false,
      fest: false,
      spieler: false,
      sonder: null,
    });
    for (let i = 0; i < 3; i++) this.setzeMuenze(pos - 4 + 4 * i, SPUREN[Math.floor(3 * this.zufall())], 3);
    return pos + 12;
  }

  private setzeFassReihe(s: number, limit: number): number {
    const pos = s + 28;
    if (pos + 15 > limit) return s;
    const anzahl = this.zufall() < 0.5 ? 1 : 2;
    const spuren = [...SPUREN].sort(() => this.zufall() - 0.5).slice(0, anzahl);
    for (const spur of spuren) {
      const teile: THREE.Group[] = [];
      for (const off of [-1.6, 0, 1.6]) {
        const f = this.fass();
        this.platziere(f, pos + (this.zufall() - 0.5) * 0.8, spur + off);
        f.rotation.y += this.zufall() * TAU;
        this.szene.add(f);
        teile.push(f);
      }
      this.hindernisse.push({
        art: 'fass',
        s: pos,
        d: spur,
        breite: 4.8,
        teile,
        weg: false,
        fest: false,
        spieler: false,
        sonder: null,
      });
      this.setzeMuenze(pos, spur, 3);
    }
    return pos + 12;
  }

  private baueRennplan(): void {
    const laengen: Record<string, number> = {
      looping: 185,
      schanze: 0,
      kette: 270,
      fass: 105,
      stamm: 105,
      slalom: 180,
      tunnel: 230,
      buckel: 195,
    };
    const vy = RAMPEN.schanze.grund + (this.vRef + 22) * RAMPEN.schanze.faktor;
    const flugT = (vy + Math.sqrt(vy * vy + 56 * RAMPEN.schanze.hoehe)) / 28;
    laengen.schanze = 331 + RAMPEN.schanze.laenge + (this.vRef + 22) * flugT + 30;

    const abstand = Math.max(45, 1.8 * this.vRef);
    const torAbst = this.vRef * this.einst.stufe.zeit + 40;
    const schanzeStart = this.zielS - laengen.schanze - 20;
    const arten = ['looping', 'kette', 'fass', 'slalom', 'tunnel', 'buckel', 'stamm'];
    const mischeArten = () => {
      const copy = [...arten];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.zufall() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    let reihe = mischeArten();
    const sonderList: Array<{ art: string; s0: number }> = [];
    let cursor = 40;
    let letztesTor = 0;
    let idx = 0;

    while (true) {
      const torS = Math.max(cursor + abstand, letztesTor + torAbst);
      if (torS + 20 + 100 > schanzeStart) break;
      if (torS - abstand - 6 - cursor > 34) this.rennLuecken.push([cursor, torS - abstand - 6]);
      this.torPlan.push(torS);
      this.strecke.begradige(torS - 130, torS + 10);
      letztesTor = torS;
      cursor = torS + 20;
      if (idx >= reihe.length) {
        reihe = mischeArten();
        idx = 0;
      }
      const art = reihe[idx];
      if (cursor + laengen[art] + abstand + 20 > schanzeStart) {
        idx++;
        continue;
      }
      sonderList.push({ art, s0: cursor });
      if (art === 'looping') this.strecke.begradige(cursor + 40, cursor + laengen.looping - 10);
      cursor += laengen[art] + 15;
      idx++;
    }

    if (schanzeStart - 10 - cursor > 34) this.rennLuecken.push([cursor, schanzeStart - 10]);
    sonderList.push({ art: 'schanze', s0: schanzeStart });
    for (const item of sonderList) this.sonder.push(...this.baueSonder(item.art, item.s0, true));
    this.sonderBis = Infinity;
  }

  private planeVoraus(): void {
    if (this.modus === 'rennen') {
      while (this.rennLuecken.length > 0 && this.rennLuecken[0][0] < this.s + 330) {
        const [a, b] = this.rennLuecken.shift()!;
        if (b - a > 34) this.plane(a, b);
      }
      return;
    }

    this.planeSonder();
    while (this.geplantBis < Math.min(this.s + 330, this.zielS - 120)) {
      const start = Math.max(this.geplantBis, this.s + 40);
      const next = this.sonder.find((so) => so.s1 > start);
      if (next && next.s0 - 20 < start + 220) {
        if (next.s0 - 20 - start > 34) this.plane(start, next.s0 - 20);
        this.geplantBis = Math.max(start + 30, next.s1 + 20);
      } else {
        this.geplantBis = this.plane(start, start + 220);
      }
    }
  }

  private planeFrei(s0: number, s1: number): void {
    let cursor = s0;
    for (const so of this.sonder) {
      if (so.s1 + 20 < cursor || so.s0 - 20 > s1) continue;
      if (so.s0 - 20 - cursor > 34) this.plane(cursor, so.s0 - 20);
      cursor = Math.max(cursor, so.s1 + 20);
    }
    if (s1 - cursor > 34) this.plane(cursor, s1);
  }

  private planeSonder(): void {
    while (this.sonderBis < this.s + 950) {
      const s = this.sonderBis + 160 + 260 * this.zufall();
      if (s > this.zielS - 300) {
        this.sonderBis = Infinity;
        return;
      }
      const arten = ['looping', 'schanze', 'kette', 'fass', 'stamm', 'slalom', 'tunnel', 'buckel'].filter(
        (x) => x !== this.letzteSonder
      );
      const art = arten[Math.floor(this.zufall() * arten.length)];
      this.letzteSonder = art;
      const gebaut = this.baueSonder(art, s);
      this.sonder.push(...gebaut);
      this.sonderBis = gebaut[gebaut.length - 1].s1;
    }
  }

  private wegweiser(
    s: number,
    titel: string,
    farbe: string,
    seite: number,
    weg: Array<{ dispose: () => void }>
  ): THREE.Group {
    const g = new THREE.Group();
    this.platziere(g, s, 12.9 * seite);
    g.position.y = this.strecke.gelaende(s, 12.9 * seite);
    const pf = new THREE.Mesh(this.geos.pfosten, this.mats.pfosten);
    pf.scale.set(0.6, 0.8, 0.6);
    pf.position.y = 2.6;
    g.add(pf);

    const { c, g: ctx } = makeCanvas(512, 192);
    const grad = ctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, new THREE.Color(farbe).lerp(new THREE.Color('#ffffff'), 0.3).getStyle());
    grad.addColorStop(1, farbe);
    ctx.fillStyle = grad;
    roundRect(ctx, 6, 6, 500, 180, 34);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffffff';
    roundRect(ctx, 14, 14, 484, 164, 28);
    ctx.stroke();
    fitFont(ctx, titel, 96, 440, this.schrift);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.strokeText(titel, 256, 100);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(titel, 256, 100);

    const tex = canvasToTex(c);
    const geo = new THREE.PlaneGeometry(6.4, 2.4);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
    weg.push(tex, geo, mat);
    const schild = new THREE.Mesh(geo, mat);
    schild.position.y = 5.8;
    schild.rotation.y = -(0.35 * seite);
    g.add(schild);
    return g;
  }

  private fass(): THREE.Group {
    const g = new THREE.Group();
    const korpus = new THREE.Mesh(this.geos.fass, this.mats.fass);
    korpus.position.y = 0.75;
    g.add(korpus);
    for (const y of [0.35, 1.15]) {
      const band = new THREE.Mesh(this.geos.fassBand, this.mats.fassRing);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      g.add(band);
    }
    this.schatten(g);
    return g;
  }

  private pylone(): THREE.Group {
    const g = new THREE.Group();
    const kegel = new THREE.Mesh(this.geos.pylone, this.mats.pylone);
    kegel.position.y = 0.62;
    g.add(kegel);
    const ring = new THREE.Mesh(this.geos.fassBand, this.mats.fassRing);
    ring.scale.setScalar(0.42);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.7;
    g.add(ring);
    return g;
  }

  private loopingModell(l: LoopingObj): THREE.Group {
    const g = new THREE.Group();
    const str = this.strecke;
    const dir = str.richtung(l.s);
    const fwd = new THREE.Vector3(Math.sin(dir), 0, -Math.cos(dir));
    const right = new THREE.Vector3(Math.cos(dir), 0, Math.sin(dir));
    const up = new THREE.Vector3(0, 1, 0);
    const originP = str.punkt(l.s, 0, { x: 0, y: 0, z: 0 });
    const origin = new THREE.Vector3(originP.x, originP.y, originP.z);

    const breite = l.b;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const linksKante: THREE.Vector3[] = [];
    const rechtsKante: THREE.Vector3[] = [];
    const cur = new THREE.Vector3();
    const norm = new THREE.Vector3();

    for (let i = 0; i <= 120; i++) {
      const ang = (i / 120) * TAU;
      const d = l.dEin + (l.dAus - l.dEin) * smooth(i / 120);
      norm.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(fwd, -Math.sin(ang));
      cur
        .copy(origin)
        .addScaledVector(fwd, l.r * Math.sin(ang))
        .addScaledVector(up, l.r * (1 - Math.cos(ang)))
        .addScaledVector(right, d)
        .addScaledVector(norm, 0.04);
      const leftPt = cur.clone().addScaledVector(right, -breite / 2);
      const rightPt = cur.clone().addScaledVector(right, breite / 2);
      pos.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
      uv.push(0, (i / 120) * 12, 1, (i / 120) * 12);
      linksKante.push(leftPt.clone().addScaledVector(norm, 0.3));
      rechtsKante.push(rightPt.clone().addScaledVector(norm, 0.3));
      if (i < 120) {
        const k = 2 * i;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, this.mats.bahn));
    for (const kante of [linksKante, rechtsKante]) {
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kante), 180, 0.16, 6), this.mats.kante));
    }

    const mPos = new THREE.Vector3();
    for (let i = 1; i <= 9; i++) {
      const ang = (i / 10) * TAU;
      if (Math.abs(ang - Math.PI) < 0.4) continue;
      const d = l.dEin + (l.dAus - l.dEin) * smooth(ang / TAU);
      norm.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(fwd, -Math.sin(ang));
      mPos
        .copy(origin)
        .addScaledVector(fwd, l.r * Math.sin(ang))
        .addScaledVector(up, l.r * (1 - Math.cos(ang)))
        .addScaledVector(right, d)
        .addScaledVector(norm, 1.4);
      const m = new THREE.Mesh(this.geos.muenze, this.mats.muenze);
      m.position.copy(mPos);
      m.rotation.set(ang, -dir, 0);
      g.add(m);
      l.muenzen.push({ a: ang, mesh: m, weg: false });
    }

    const ring = new THREE.Mesh(this.geos.ring, this.mats.ring);
    ring.position
      .copy(origin)
      .addScaledVector(up, 2 * l.r - 1.6)
      .addScaledVector(right, (l.dEin + l.dAus) / 2);
    ring.rotation.y = -dir;
    g.add(ring);
    l.ring = ring;
    this.schatten(g, true);
    return g;
  }

  private baueLooping(sonder: SonderObj, s: number, dEin: number): LoopingObj {
    const loop: LoopingObj = { s, dEin, dAus: -dEin, r: 12, b: 7, muenzen: [], ring: null };
    sonder.looping = loop;
    sonder.gruppe.add(this.loopingModell(loop));

    const sperre = new THREE.Group();
    this.platziere(sperre, s - 14, loop.dAus);
    for (let i = 0; i < 7; i++) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1.1, 0.7),
        i % 2 ? this.mats.rampeSeite : this.mats.kante
      );
      block.position.set(-3 + i, 0.55, 0);
      sperre.add(block);
    }
    for (const seite of [-3.7, 3.7]) {
      const wand = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.8, 14), this.mats.rampeSeite);
      wand.position.set(seite, 0.4, -7);
      sperre.add(wand);
    }
    sonder.gruppe.add(sperre);
    this.hindernisse.push({
      art: 'sperre',
      s: s - 14,
      d: loop.dAus,
      breite: 7.6,
      teile: [],
      weg: false,
      fest: true,
      spieler: false,
      sonder,
    });
    return loop;
  }

  private baueSonder(art: string, s: number, starr = false): SonderObj[] {
    const g = new THREE.Group();
    this.szene.add(g);
    const weg: Array<{ dispose: () => void }> = [];
    const obj: SonderObj = { art, s0: s, s1: s + 60, gruppe: g, looping: null, treffer: 0, bewertet: false, weg };
    const vRef = this.modus === 'rennen' ? this.vRef + 4 : Math.max(this.grund, this.einst.stufe.start) + 6;
    const str = this.strecke;

    if (art === 'looping') {
      let bestS = s + 90;
      let bestK = starr ? -Infinity : Infinity;
      for (let x = s + 80; x < s + 200; x += 10) {
        const k = Math.abs(str.kruemmung(x)) + 0.05 * Math.abs(str.steigung(x));
        if (k < bestK) {
          bestK = k;
          bestS = x;
        }
      }
      const seite = this.zufall() < 0.5 ? -1 : 1;
      const loop = this.baueLooping(obj, bestS, 3.2 * seite);
      obj.s0 = bestS - 90;
      obj.s1 = bestS + 24;
      const doppelt = this.zufall() < 0.45;
      g.add(this.wegweiser(bestS - 85, doppelt ? 'DOPPEL-LOOPING' : 'LOOPING', '#2563eb', seite, weg));
      for (const ts of [bestS - 62, bestS - 36]) this.setzeTurbo(ts, loop.dEin);
      for (let i = 0; i < 4; i++) this.setzeMuenze(bestS - 80 + 6 * i, loop.dEin, 1.3);
      if (doppelt) {
        const g2 = new THREE.Group();
        this.szene.add(g2);
        const obj2: SonderObj = {
          art,
          s0: obj.s1,
          s1: bestS + 2 * loop.r + 60,
          gruppe: g2,
          looping: null,
          treffer: 0,
          bewertet: false,
          weg: [],
        };
        this.baueLooping(obj2, bestS + 2 * loop.r + 34, loop.dAus);
        return [obj, obj2];
      }
    } else if (art === 'schanze') {
      const h = 14 + 6 * this.zufall();
      const ende = str.setzeHuegel(s, h, 170, 30, 125);
      this.setzeTurbo(s + 12, 0, 15);
      for (let i = 0; i < 12; i++) this.setzeMuenze(s + 40 + 11 * i, 5 * Math.sin(0.6 * i), 1.3);
      this.setzeRampe(s + 95, SPUREN[Math.floor(3 * this.zufall())], 'klein', Infinity, true, vRef - 6);
      const rEnde = this.setzeRampe(ende + 6, 0, 'schanze', Infinity, true, Math.max(vRef + 18, this.grund + 18));
      for (const ts of [ende - 105, ende - 65, ende - 25]) this.setzeTurbo(ts, 0, 15);
      g.add(
        this.wegweiser(s + 165, 'SCHANZE', '#dc2626', 1, weg),
        this.wegweiser(s + 165, 'SCHANZE', '#dc2626', -1, weg)
      );
      for (let i = 0; i < 10; i++) this.setzeMuenze(s + 205 + 11 * i, 4 * Math.sin(0.7 * i), 1.3);
      obj.s1 = rEnde + 10;
    } else if (art === 'kette') {
      const gleich = this.zufall() < 0.5;
      let spur = SPUREN[Math.floor(3 * this.zufall())];
      let pos = s + 45;
      const n = 3 + Math.floor(2 * this.zufall());
      g.add(this.wegweiser(s + 5, 'RAMPEN-KETTE', '#9333ea', 1, weg));
      for (let i = 0; i < n; i++) {
        pos = this.setzeRampe(pos, spur, i === n - 1 ? 'gross' : 'klein', Infinity, true, vRef) - 10;
        if (!gleich) {
          const rest = SPUREN.filter((x) => x !== spur);
          spur = rest[Math.floor(this.zufall() * rest.length)];
        }
      }
      obj.s1 = pos + 20;
    } else if (art === 'fass') {
      const pos = s + 75;
      const freiIdx = Math.floor(3 * this.zufall());
      const blockIdx = [0, 1, 2].filter((x) => x !== freiIdx);
      const rSpur = blockIdx[Math.floor(this.zufall() * blockIdx.length)];
      const vy = this.abflug('klein', vRef, true);
      const flugT = (vy + Math.sqrt(vy * vy + 56 * RAMPEN.klein.hoehe)) / 28;
      this.setzeRampe(pos - vRef * flugT * 0.5 - RAMPEN.klein.laenge, SPUREN[rSpur], 'klein', Infinity, true, vRef);
      for (const bi of blockIdx) {
        const teile: THREE.Group[] = [];
        for (const off of [-1.6, 0, 1.6]) {
          const f = this.fass();
          this.platziere(f, pos + (this.zufall() - 0.5) * 0.8, SPUREN[bi] + off);
          f.rotation.y += this.zufall() * TAU;
          this.szene.add(f);
          teile.push(f);
        }
        this.hindernisse.push({
          art: 'fass',
          s: pos,
          d: SPUREN[bi],
          breite: 4.8,
          teile,
          weg: false,
          fest: false,
          spieler: false,
          sonder: obj,
        });
      }
      g.add(this.wegweiser(s + 10, 'FÄSSER!', '#ea580c', 1, weg));
      for (let i = 0; i < 5; i++) this.setzeMuenze(pos - 45 + 10 * i, SPUREN[freiIdx], 1.3);
      obj.s1 = pos + 20;
    } else if (art === 'stamm') {
      const pos = s + 70;
      const vy = this.abflug('kicker', vRef, true);
      const flugT = (vy + Math.sqrt(vy * vy + 56 * RAMPEN.kicker.hoehe)) / 28;
      this.setzeRampe(pos - vRef * flugT * 0.45 - RAMPEN.kicker.laenge, 0, 'kicker', Infinity, true, vRef);
      const stammG = new THREE.Group();
      const zyl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 17.5, 16), this.mats.holz);
      zyl.rotation.z = Math.PI / 2;
      zyl.position.y = 0.8;
      stammG.add(zyl);
      for (const seite of [-8.76, 8.76]) {
        const stirn = new THREE.Mesh(new THREE.CircleGeometry(0.78, 16), this.mats.holzHell);
        stirn.rotation.y = seite > 0 ? Math.PI / 2 : -Math.PI / 2;
        stirn.position.set(seite, 0.8, 0);
        stammG.add(stirn);
      }
      this.platziere(stammG, pos, 0);
      this.szene.add(stammG);
      this.hindernisse.push({
        art: 'stamm',
        s: pos,
        d: 0,
        breite: 17,
        teile: [stammG],
        weg: false,
        fest: false,
        spieler: false,
        sonder: obj,
      });
      g.add(this.wegweiser(s + 5, 'BAUMSTAMM!', '#92400e', 1, weg));
      obj.s1 = pos + 20;
    } else if (art === 'slalom') {
      g.add(this.wegweiser(s + 5, 'SLALOM', '#f97316', 1, weg));
      let pos = s + 40;
      for (let i = 0; i < 10; i++) {
        const q = (i % 2 === 0 ? -1 : 1) * (2.4 + 1.6 * this.zufall());
        const p = this.pylone();
        this.platziere(p, pos, q);
        this.szene.add(p);
        this.hindernisse.push({
          art: 'pylone',
          s: pos,
          d: q,
          breite: 1.2,
          teile: [p],
          weg: false,
          fest: false,
          spieler: false,
          sonder: obj,
        });
        this.setzeMuenze(pos, -(0.7 * q), 1.3);
        pos += 12;
      }
      obj.s1 = pos + 10;
    } else if (art === 'tunnel') {
      const start = s + 40;
      const ende = start + 170;
      const qs: number[] = [];
      for (let i = 0; i <= 26; i++) qs.push(-11.6 + (23.2 * i) / 26);
      const bogen = (q: number) => 8.5 * Math.sqrt(Math.max(0, 1 - (q / 11.6) ** 2));
      g.add(
        new THREE.Mesh(
          this.band(start, ende, qs, (x, q) => str.hoehe(x) + bogen(q), (x, q) => [(q + 11.6) / 23.2, x / 8]),
          this.mats.tunnel
        )
      );
      for (const portal of [start, ende]) {
        g.add(
          new THREE.Mesh(
            this.band(
              portal - 1.5,
              portal + 1.5,
              qs.map((q) => 1.1 * q),
              (x, q) => str.hoehe(x) + 1.1 * bogen(q / 1.1) + 0.3,
              () => [0, 0]
            ),
            this.mats.balken
          )
        );
      }
      for (let x = start + 5; x < ende; x += 9) {
        for (const q of [-3.4, 3.4]) {
          const lampe = new THREE.Mesh(this.geos.lampe, this.mats.licht);
          this.platziere(lampe, x, q);
          lampe.position.y += bogen(q) - 0.2;
          g.add(lampe);
        }
      }
      for (let i = 0; i < 5; i++) this.setzeTurbo(start + 20 + 30 * i, SPUREN[(i + 1) % 3]);
      for (let i = 0; i < 14; i++) this.setzeMuenze(start + 10 + 11 * i, 5 * Math.sin(0.5 * i), 1.3);
      g.add(this.wegweiser(start - 45, 'TUNNEL', '#475569', 1, weg));
      this.schatten(g, true);
      obj.s1 = ende + 10;
    } else {
      const anzahl = 6 + Math.floor(3 * this.zufall());
      const ende = str.setzeBuckel(s + 40, anzahl, 16, 1.4);
      for (let i = 0; i < anzahl; i++) this.setzeMuenze(s + 48 + 16 * i, SPUREN[i % 3], 3.4);
      g.add(this.wegweiser(s + 5, 'BUCKELPISTE', '#65a30d', 1, weg));
      obj.s1 = ende + 20;
    }
    return [obj];
  }

  private setzeTurbo(s: number, d: number, breite = 4): void {
    const halb = breite / 2;
    const geo = this.band(
      s,
      s + 6,
      [d - halb, d + halb],
      (x) => this.strecke.hoehe(x) + 0.04,
      (x, q) => [(q - d + halb) / 4, (x - s) / 3]
    );
    const mesh = new THREE.Mesh(geo, this.mats.turbo);
    this.szene.add(mesh);
    this.turbos.push({ s, d, breite: breite + 0.8, mesh, benutzt: false });
  }

  private wand(s: number, d: number): number {
    for (const so of this.sonder) {
      const l = so.looping;
      if (!l || s < l.s - 14 || s > l.s + 0.5) continue;
      const halb = l.b / 2 + 0.3;
      if (Math.abs(d - l.dAus) < halb) return l.dAus + halb * Math.sign(d - l.dAus || l.dEin - l.dAus);
    }
    return d;
  }

  private torStelle(s: number, sicher: number): number {
    let besteS = s;
    let besteK = Infinity;
    for (let i = 0; i <= 14; i++) {
      const cand = s + 10 * i;
      if (this.sonder.some((so) => cand > so.s0 - 30 && cand < so.s1 + sicher + 10)) continue;
      let maxK = 0;
      for (let x = cand - 90; x <= cand; x += 10) maxK = Math.max(maxK, Math.abs(this.strecke.kruemmung(x)));
      if (maxK < 0.0035) return cand;
      if (maxK < besteK) {
        besteK = maxK;
        besteS = cand;
      }
    }
    if (besteK < Infinity) return besteS;
    let out = s;
    for (const so of this.sonder) {
      if (out > so.s0 - 30 && out < so.s1 + sicher + 10) out = so.s1 + sicher + 10;
    }
    return out;
  }

  private wirf(obj: THREE.Object3D, s: number, v: number): void {
    const dir = this.strecke.richtung(s);
    const vel = new THREE.Vector3(
      Math.sin(dir) * v * 0.7 + (Math.random() - 0.5) * 6,
      6 + 7 * Math.random(),
      -Math.cos(dir) * v * 0.7 + (Math.random() - 0.5) * 6
    );
    const rot = new THREE.Vector3(
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 12
    );
    this.truemmer.push({ teil: obj, v: vel, w: rot, leben: 2.6 });
  }

  private treffe(h: HindernisObj, gegner: GegnerObj | null): void {
    if (!h.fest) {
      h.weg = true;
      for (const teil of h.teile) this.wirf(teil, h.s, gegner ? gegner.v : this.v);
    }
    const mult =
      h.art === 'pylone' ? 0.9 : h.art === 'stamm' ? 0.5 : h.art === 'stroh' ? 0.65 : 0.58;
    if (gegner) {
      gegner.v *= mult;
      if (h.art !== 'pylone') gegner.dreh = 1;
      return;
    }
    if (h.fest) h.spieler = true;
    if (h.sonder) h.sonder.treffer++;
    this.v *= mult;
    this.wackeln = Math.max(this.wackeln, h.art === 'pylone' ? 0.25 : 0.85);
    if (h.art !== 'pylone') {
      this.dreh = 1;
      this.klang?.quietschen(0.5);
    }
    this.klang?.bump();
    const col = new THREE.Color('#ffd166');
    for (let i = 0; i < 24; i++) {
      this.funken.spawn(
        this.huelle.position,
        (Math.random() - 0.5) * 10,
        6 * Math.random(),
        (Math.random() - 0.5) * 10,
        col,
        0.8,
        0.5,
        6
      );
    }
  }

  private entferneRampe(r: RampeObj): void {
    this.szene.remove(r.gruppe);
    r.gruppe.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    for (const m of this.muenzen) {
      if (!m.weg && m.s >= r.s && m.s <= r.ende && Math.abs(m.d - r.d) < 0.01) {
        m.weg = true;
        this.szene.remove(m.mesh);
      }
    }
    for (const rg of this.ringe) {
      if (!rg.weg && rg.s >= r.s && rg.s <= r.ende && Math.abs(rg.d - r.d) < 0.01) {
        rg.weg = true;
        this.szene.remove(rg.mesh);
      }
    }
  }

  private raeumeZone(von: number, bis: number): void {
    const restRampen: RampeObj[] = [];
    for (const r of this.rampen) {
      if (!r.sonder && r.s > this.s + 2 && r.s < bis && r.ende > von) this.entferneRampe(r);
      else restRampen.push(r);
    }
    this.rampen = restRampen;
    this.turbos = this.turbos.filter((t) => {
      if (t.s > this.s + 2 && t.s < bis && t.s + 20 > von) {
        this.szene.remove(t.mesh);
        t.mesh.geometry.dispose();
        return false;
      }
      return true;
    });
    for (const m of this.muenzen) {
      if (!m.weg && m.s > von && m.s < bis) {
        m.weg = true;
        this.szene.remove(m.mesh);
      }
    }
    this.muenzen = this.muenzen.filter((m) => !m.weg);
    this.ringe = this.ringe.filter((rg) => !rg.weg);
    this.hindernisse = this.hindernisse.filter((h) => {
      if (!h.sonder && h.s > this.s + 2 && h.s > von && h.s < bis) {
        for (const t of h.teile) this.szene.remove(t);
        return false;
      }
      return true;
    });
  }

  private abflug(art: RampenArt, v: number, planen = false): number {
    const basis = planen && this.modus === 'rennen' ? this.vRef : this.grund;
    const minV = art === 'schanze' ? basis + 18 : art === 'mega' ? basis + 8 : 0;
    return RAMPEN[art].grund + Math.max(v, minV) * RAMPEN[art].faktor;
  }

  private drehe(winkel: number, geschw: number, ziel: number, rate: number, dt: number): [number, number] {
    let w = geschw;
    if (Math.abs(ziel) > 0.35 && this.phase !== 'aus') {
      w = ziel * rate;
    } else if (w !== 0) {
      const einrast = w > 0 ? Math.ceil(winkel / TAU - 0.001) * TAU : Math.floor(winkel / TAU + 0.001) * TAU;
      if (Math.abs(einrast - winkel) < 0.001) return [einrast, 0];
      w = Math.sign(w) * Math.max(Math.abs(w), 11);
      const neu = winkel + w * dt;
      if ((w > 0 && neu >= einrast) || (w < 0 && neu <= einrast)) return [einrast, 0];
      return [neu, w];
    }
    return [winkel + w * dt, w];
  }

  private trickText(spins: number, flips: number, vorwaerts: boolean, stile: StilDef[]): string {
    const teile: string[] = [];
    if (flips > 0) teile.push(`${flips > 1 ? `${flips}× ` : ''}Salto ${vorwaerts ? 'vorwärts' : 'rückwärts'}`);
    if (spins > 0) teile.push(String(360 * spins));
    for (const s of stile) teile.push(s.name);
    return teile.join(' + ');
  }

  aktion(): void {
    if (this.pausiert || this.phase !== 'fahrt') return;
    if (this.luft || this.schleife) this.trickKnopf();
    else this.hopse();
  }

  wischTrick(richtung: 'links' | 'rechts' | 'hoch' | 'runter'): void {
    if (this.pausiert || this.beendet || this.phase !== 'fahrt' || this.schleife) return;
    if (!this.luft) {
      if (richtung === 'hoch') this.hopse();
      return;
    }
    const istSpin = richtung === 'links' || richtung === 'rechts';
    const cur = istSpin ? this.spin : this.flip;
    const altZiel = istSpin ? this.wischSpin : this.wischFlip;
    const basis = altZiel ?? Math.round(cur / TAU) * TAU;
    const dir = richtung === 'rechts' || richtung === 'runter' ? 1 : -1;
    const ziel = basis + dir * TAU;
    const rate = istSpin ? 10.5 : 8.5;
    if (Math.abs(ziel - cur) / rate > 0.9 * this.restFlug() - 0.06) return;
    if (istSpin) this.wischSpin = ziel;
    else this.wischFlip = ziel;
  }

  private restFlug(): number {
    const h = this.rampeUnter().h;
    const steig = Math.max(0, this.strecke.steigung(this.s));
    const relVy = this.vy - steig * this.v;
    return (relVy + Math.sqrt(relVy * relVy + 56 * Math.max(0, this.hoch - h))) / 28;
  }

  private folgeZiel(cur: number, ziel: number, rate: number, dt: number): [number, number] | null {
    const diff = ziel - cur;
    const step = rate * dt;
    if (Math.abs(diff) <= step) return null;
    return [cur + Math.sign(diff) * step, Math.sign(diff) * rate];
  }

  private hopse(): void {
    if (this.luft || this.schleife || this.aufRampe || this.phase !== 'fahrt') return;
    this.starteFlug(10.5, Math.max(0.02, this.hoch), 0.75, false);
    this.hochSperre = true;
    this.klang?.sprung();
    const col = new THREE.Color('#e8dcc0');
    for (let i = 0; i < 16; i++) {
      this.funken.spawn(
        this.huelle.position,
        (Math.random() - 0.5) * 6,
        2 * Math.random(),
        (Math.random() - 0.5) * 6,
        col,
        0.7,
        0.4,
        3
      );
    }
  }

  private trickKnopf(): void {
    if (!this.luft || this.stil || this.phase === 'aus' || this.pausiert) return;
    const wahl = STILE.filter((s) => s.id !== this.stilZuletzt);
    const art = wahl[Math.floor(Math.random() * wahl.length)];
    this.stilZuletzt = art.id;
    this.stil = { art, zeit: 0 };
    this.klang?.stil();
  }

  private stufeZeit(): number {
    const { zeit, minZeit } = this.einst.stufe;
    return Math.max(minZeit, zeit * Math.pow(0.93, this.level - 1));
  }

  private stufeAntworten(): number {
    const { antworten, maxAntworten } = this.einst.stufe;
    return Math.min(maxAntworten, antworten + Math.floor((this.level - 1) / 3));
  }

  private baueTor(aufgabe: Aufgabe, s: number): TorObj {
    const n = aufgabe.antworten.length;
    const breite = 16 / n;
    const spuren = aufgabe.antworten.map((_, i) => -8 + (i + 0.5) * breite);
    const weg: Array<{ dispose: () => void }> = [];

    const g = new THREE.Group();
    this.platziere(g, s);
    const innen = new THREE.Group();
    innen.position.y = -10;
    g.add(innen);

    for (const seite of [-1, 1]) {
      const pf = new THREE.Mesh(this.geos.pfosten, this.mats.pfosten);
      pf.scale.set(1.5, 1.2, 1.5);
      pf.position.set(12.4 * seite, 3.96, 0);
      innen.add(pf);
      const k = new THREE.Mesh(this.geos.kappe, this.mats.licht);
      k.scale.setScalar(1.4);
      k.position.set(12.4 * seite, 8, 0);
      innen.add(k);
    }

    const balkenGeo = new THREE.BoxGeometry(25.4, 0.55, 0.55);
    weg.push(balkenGeo);
    const balken = new THREE.Mesh(balkenGeo, this.mats.balken);
    balken.position.y = 7.6;
    innen.add(balken);

    const { c, g: ctx } = makeCanvas(1024, 192);
    const grad = ctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, '#26315c');
    grad.addColorStop(1, '#141a33');
    ctx.fillStyle = grad;
    roundRect(ctx, 4, 4, 1016, 184, 40);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ffd23f';
    roundRect(ctx, 12, 12, 1000, 168, 34);
    ctx.stroke();
    const titel = aufgabe.frage;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    if (titel.length > 22 && titel.includes(' ')) {
      const mitte = Math.floor(titel.length / 2);
      let split = titel.lastIndexOf(' ', mitte);
      const rechts = titel.indexOf(' ', mitte);
      if (split < 4 || (rechts !== -1 && rechts - mitte < mitte - split)) split = rechts;
      if (split > 0) {
        const z1 = titel.slice(0, split);
        const z2 = titel.slice(split + 1);
        fitFont(ctx, z1.length >= z2.length ? z1 : z2, 68, 920, this.schrift);
        ctx.fillText(z1, 512, 64);
        ctx.fillText(z2, 512, 132);
      } else {
        fitFont(ctx, titel, 108, 920, this.schrift);
        ctx.fillText(titel, 512, 100);
      }
    } else {
      fitFont(ctx, titel, 108, 920, this.schrift);
      ctx.fillText(titel, 512, 100);
    }

    const frageTex = canvasToTex(c);
    const frageGeo = new THREE.PlaneGeometry(16, 2.8);
    const frageMat = new THREE.MeshBasicMaterial({ map: frageTex, side: THREE.DoubleSide, toneMapped: false });
    weg.push(frageTex, frageGeo, frageMat);
    const frageMesh = new THREE.Mesh(frageGeo, frageMat);
    frageMesh.position.y = 9.25;
    innen.add(frageMesh);

    const tafeln: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
    const vorhaenge: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
    const streifen: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
    const bilder: THREE.MeshBasicMaterial[] = [];

    const tafelB = Math.min(0.92 * breite, 7.2);
    const tafelY = 7.3 - tafelB / 4 - 0.9;
    const tafelGeo = new THREE.PlaneGeometry(tafelB, tafelB / 2);
    const vorhangGeo = new THREE.PlaneGeometry(breite - 0.3, tafelY - tafelB / 4);
    weg.push(tafelGeo, vorhangGeo);

    aufgabe.antworten.forEach((antwort, i) => {
      const farbe = TOR_FARBEN[i % TOR_FARBEN.length];
      const tex = makeGateBoardTex(antwort, farbe, this.schrift);
      const tMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false });
      weg.push(tex, tMat);

      const tafel = new THREE.Mesh(tafelGeo, tMat);
      tafel.position.set(spuren[i], tafelY, 0);
      innen.add(tafel);
      tafeln.push(tafel);

      for (const seite of [-1, 1]) {
        const seil = new THREE.Mesh(this.geos.seil, this.mats.balken);
        const top = tafelY + tafelB / 4;
        seil.scale.y = 7.35 - top;
        seil.position.set(spuren[i] + seite * tafelB * 0.36, (7.35 + top) / 2, 0);
        innen.add(seil);
      }

      const vMat = new THREE.MeshBasicMaterial({
        color: farbe,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      weg.push(vMat);
      const vorhang = new THREE.Mesh(vorhangGeo, vMat);
      vorhang.position.set(spuren[i], (tafelY - tafelB / 4) / 2, 0);
      innen.add(vorhang);
      vorhaenge.push(vorhang);

      const sGeo = this.band(
        Math.max(this.s + 10, s - 420),
        s - 0.5,
        [spuren[i] - 0.44 * breite, spuren[i] + 0.44 * breite],
        (x) => this.strecke.hoehe(x) + 0.02,
        (x) => [0, x]
      );
      const sMat = new THREE.MeshBasicMaterial({
        color: farbe,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      weg.push(sGeo, sMat);
      const streif = new THREE.Mesh(sGeo, sMat);
      streifen.push(streif);
      this.szene.add(streif);
      weg.push({ dispose: () => this.szene.remove(streif) });

      const bMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        toneMapped: false,
      });
      bilder.push(bMat);
      weg.push(bMat);

      const bildB = n === 2 ? Math.min(0.75 * breite, 5.4) : Math.min(0.8 * breite, 4.6);
      const bildL = 1.15 * bildB;
      const bildL0 = spuren[i] - bildB / 2;
      for (let x = s - 28; x > this.s + 24; x -= 36) {
        const bGeo = this.band(
          x - bildL,
          x,
          [bildL0, bildL0 + bildB],
          (z) => this.strecke.hoehe(z) + 0.04,
          (z, q) => [(q - bildL0) / bildB, (z - x + bildL) / bildL]
        );
        const bMesh = new THREE.Mesh(bGeo, bMat);
        this.szene.add(bMesh);
        weg.push(bGeo, { dispose: () => this.szene.remove(bMesh) });
      }
    });

    const trennerGeo = new THREE.PlaneGeometry(0.14, 7.3);
    weg.push(trennerGeo);
    for (let i = 1; i < n; i++) {
      const tr = new THREE.Mesh(trennerGeo, this.mats.trenner);
      tr.position.set(-8 + i * breite, 3.65, 0);
      innen.add(tr);
    }

    this.schatten(innen);
    this.szene.add(g);
    weg.push({ dispose: () => this.szene.remove(g) });

    return {
      s,
      sStart: this.s,
      aufgabe,
      gruppe: g,
      innen,
      tafeln,
      vorhaenge,
      streifen,
      bilder,
      spuren,
      alter: 0,
      aufgeloest: false,
      richtigGewaehlt: false,
      wahl: -1,
      nachher: 0,
      weg,
    };
  }

  private neueTafel(tor: TorObj, idx: number, farbe: string): void {
    const alt = tor.tafeln[idx].material.map;
    const neu = makeGateBoardTex(tor.aufgabe.antworten[idx], farbe, this.schrift);
    tor.tafeln[idx].material.map = neu;
    tor.tafeln[idx].material.needsUpdate = true;
    tor.bilder[idx].map = neu;
    tor.bilder[idx].needsUpdate = true;
    tor.weg.push(neu);
    alt?.dispose();
  }

  private starteFrage(festS?: number): void {
    const voraus = this.grund * this.stufeZeit() + 18 * this.boostStufe;
    if (festS !== undefined) {
      const qIdx = this.warteschlange.findIndex((w) => w.faellig <= this.gestellt);
      const aufgabe =
        qIdx >= 0
          ? this.warteschlange.splice(qIdx, 1)[0].aufgabe
          : this.einst.quelle.naechste(this.stufeAntworten());
      this.gestellt++;
      const tor = this.baueTor(aufgabe, festS);
      this.tor = tor;
      this.tore.push(tor);
      this.letzterTick = 99;
      this.ereignisse.frage?.(aufgabe, this.gestellt);
      return;
    }

    if (this.s + voraus > this.zielS - 120) {
      this.bisFrage = 1e9;
      return;
    }

    const qIdx = this.warteschlange.findIndex((w) => w.faellig <= this.gestellt);
    const aufgabe =
      qIdx >= 0
        ? this.warteschlange.splice(qIdx, 1)[0].aufgabe
        : this.einst.quelle.naechste(this.stufeAntworten());
    this.gestellt++;

    let zielS = this.s + Math.max(voraus, 70);
    const sicher = Math.max(45, 1.8 * this.grund);
    for (const r of this.rampen) {
      if (r.s < this.s + 90 && r.ende > this.s && r.ende + sicher > zielS) zielS = r.ende + sicher;
    }
    zielS = this.torStelle(zielS, sicher);
    const zoneStart = zielS - sicher;
    this.raeumeZone(zoneStart, zielS + 14);

    let freiAb = this.s + Math.max(60, 1.5 * this.v);
    for (const r of this.rampen) if (r.s < zoneStart) freiAb = Math.max(freiAb, r.ende + 6);
    for (const t of this.turbos) if (t.s < zoneStart) freiAb = Math.max(freiAb, t.s + 24);
    for (const m of this.muenzen) if (m.s < zoneStart) freiAb = Math.max(freiAb, m.s + 6);

    if (zoneStart - freiAb > 34) this.planeFrei(freiAb, zoneStart);
    if (
      !this.sonder.some((so) => so.s0 - 20 < freiAb + 200 && so.s1 + 20 > freiAb) &&
      !this.rampen.some((r) => r.s > this.s + 5 && r.ende <= zoneStart)
    ) {
      this.raeumeZone(freiAb, Math.max(zoneStart, freiAb + 200));
      const rEnde = this.setzeRampe(
        freiAb,
        SPUREN[Math.floor(3 * Math.random())],
        Math.random() < 0.5 ? 'mega' : 'gross',
        Infinity
      );
      zielS = this.torStelle(Math.max(zielS, rEnde + sicher), sicher);
      this.raeumeZone(zielS - sicher, zielS + 14);
    }

    this.geplantBis = Math.max(this.geplantBis, zielS + 14);
    const tor = this.baueTor(aufgabe, zielS);
    this.tor = tor;
    this.tore.push(tor);
    this.letzterTick = 99;
    this.ereignisse.frage?.(aufgabe, this.gestellt);
  }

  private loese(tor: TorObj): void {
    const n = tor.spuren.length;
    const verpasst = Math.abs(this.d) > 8.6;
    const wahl = verpasst ? -1 : Math.max(0, Math.min(n - 1, Math.floor((this.d + 8) / (16 / n))));
    const richtig = wahl === tor.aufgabe.richtig;

    tor.aufgeloest = true;
    tor.wahl = wahl;
    tor.richtigGewaehlt = richtig;
    this.tor = null;
    this.bisFrage = 1.6;
    this.letzterTorS = tor.s;

    let punkte = 0;
    let geschuetzt = false;
    const pos = new THREE.Vector3();
    tor.tafeln[wahl >= 0 ? wahl : tor.aufgabe.richtig].getWorldPosition(pos);

    if (richtig) {
      this.serie++;
      this.stat.richtig++;
      this.stat.besteSerie = Math.max(this.stat.besteSerie, this.serie);
      const mult = 1 + 0.25 * Math.min(this.serie - 1, 8);
      punkte = 10 * Math.round(((100 + 2 * this.v) * mult) / 10);
      this.stat.punkte += punkte;
      this.boost(1);
      this.klang?.richtig();
      this.neueTafel(tor, wahl, '#22c55e');

      for (let i = 0; i < 50; i++) {
        this.konfetti.spawn(
          pos.x,
          pos.y + 1,
          pos.z,
          (Math.random() - 0.5) * 9,
          9 * Math.random() + 4,
          (Math.random() - 0.5) * 9,
          new THREE.Color(KONFETTI_FARBEN[i % KONFETTI_FARBEN.length]),
          1.2 + 0.5 * Math.random()
        );
      }
      const gold = new THREE.Color('#ffd75e');
      for (let i = 0; i < 70; i++) {
        const ang = Math.random() * TAU;
        const spd = 16 * Math.random() + 4;
        this.funken.spawn(pos, Math.cos(ang) * spd, Math.sin(ang) * spd, (Math.random() - 0.5) * 6, gold, 1.1, 0.8, 4);
      }
      this.welle(0xffd75e);

      const neuesLevel = 1 + Math.floor(this.stat.richtig / 5);
      if (neuesLevel > this.level) {
        this.level = neuesLevel;
        this.stat.level = neuesLevel;
        this.grund += 2.6;
        this.klang?.level();
        this.ereignisse.level?.(neuesLevel);
        this.welle(0xff9f1c);
      } else {
        this.grund += 0.35;
      }
      this.grund = Math.min(this.grund, 80);

      if (this.serie % 5 === 0 && !this.schild) {
        this.schild = true;
        this.klang?.schild();
        this.ereignisse.schild?.(true);
      }
    } else {
      geschuetzt = this.schild;
      this.stat.falsch++;
      if (!this.stat.fehler.includes(tor.aufgabe.loesung)) {
        this.stat.fehler.push(tor.aufgabe.loesung);
      }
      this.warteschlange.push({ aufgabe: mischeAntworten(tor.aufgabe), faellig: this.gestellt + 2 });
      if (wahl >= 0) this.neueTafel(tor, wahl, '#ef4444');
      this.neueTafel(tor, tor.aufgabe.richtig, '#22c55e');
      this.serie = 0;

      if (this.schild) {
        this.schild = false;
        this.ereignisse.schild?.(false);
        this.klang?.schild();
        this.welle(5231103);
      } else {
        if (this.modus === 'frei') {
          this.leben--;
          this.ereignisse.leben?.(this.leben);
        }
        this.dreh = 1;
        this.v *= 0.6;
        this.wackeln = 0.7;
        this.klang?.falsch();
        if (this.modus === 'frei' && this.leben <= 0) {
          this.phase = 'aus';
          this.ausZeit = 0;
          this.klang?.aus();
        }
      }

      const rot = new THREE.Color('#ff5a5a');
      for (let i = 0; i < 40; i++) {
        this.konfetti.spawn(
          pos.x,
          pos.y,
          pos.z,
          (Math.random() - 0.5) * 10,
          6 * Math.random(),
          (Math.random() - 0.5) * 10,
          rot,
          1.2
        );
      }
    }

    this.ereignisse.ergebnis?.({
      richtig,
      verpasst,
      aufgabe: tor.aufgabe,
      punkte,
      serie: this.serie,
      geschuetzt,
    });
    this.ereignisse.punkte?.(this.stat.punkte);
  }

  private welle(farbe: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: farbe,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.geos.welle, mat);
    mesh.position.copy(this.huelle.position);
    mesh.position.y += 1.4;
    this.szene.add(mesh);
    this.wellen.push({ mesh, alter: 0 });
  }

  private boost(staerke: number): void {
    this.boostStufe = Math.max(this.boostStufe, staerke);
    this.klang?.boost();
  }

  private rampeBei(s: number, d: number): { h: number; r: RampeObj | null } {
    for (const r of this.rampen) {
      if (s >= r.s && s <= r.s + r.laenge && Math.abs(d - r.d) < r.breite / 2) {
        return { h: (r.hoehe * (s - r.s)) / r.laenge, r };
      }
    }
    return { h: 0, r: null };
  }

  private rampeUnter(): { h: number; r: RampeObj | null } {
    return this.rampeBei(this.s, this.d);
  }

  private starteFlug(vy: number, hoch: number, dauer: number, zaehltKette: boolean): void {
    this.luft = true;
    this.luftZeit = 0;
    this.hoch = hoch;
    this.vy = vy;
    this.vyBoden = Number.NaN;
    this.spin = 0;
    this.spinV = 0;
    this.spinZiel = null;
    this.flip = 0;
    this.flipV = 0;
    this.flipZiel = null;
    this.stil = null;
    this.stile = [];
    this.trickZuletzt = '';
    this.wischSpin = null;
    this.wischFlip = null;
    this.lenkSperre = this.beruehrung;
    if (this.beruehrung) this.hochSperre = true;
    this.flugDauer = dauer;
    if (zaehltKette) {
      this.kette = this.zeit - this.letzteLandung < 1.6 ? this.kette + 1 : 1;
    }
  }

  private springe(r: RampeObj): void {
    const vy = this.abflug(r.art, this.v);
    this.starteFlug(vy, r.hoehe, (vy + Math.sqrt(vy * vy + 56 * r.hoehe)) / 28, true);
    if (this.kette >= 2) this.ereignisse.trickTeil?.(`Kette ×${this.kette}`);
    if (this.vorschau) {
      const lang = this.flugDauer > 1.05;
      this.autoPlan = {
        spin: Math.random() < 0.6 ? (Math.random() < 0.5 ? -1 : 1) : 0,
        flip: lang && Math.random() < 0.6 ? (Math.random() < 0.5 ? -1 : 1) : 0,
        stil: this.flugDauer > 1.15 && Math.random() < 0.6,
      };
    }
    this.klang?.sprung();
    const col = new THREE.Color('#fff3b0');
    for (let i = 0; i < 24; i++) {
      this.funken.spawn(
        this.huelle.position,
        (Math.random() - 0.5) * 8,
        4 * Math.random(),
        (Math.random() - 0.5) * 8,
        col,
        0.7,
        0.45,
        6
      );
    }
  }

  private lande(bodenH: number): void {
    this.luft = false;
    this.hoch = bodenH;
    this.vy = 0;
    this.vyBoden = Number.NaN;
    if (this.wischSpin !== null) this.spin = this.wischSpin;
    if (this.wischFlip !== null) this.flip = this.wischFlip;
    this.wischSpin = null;
    this.wischFlip = null;

    const rest = (w: number) => Math.abs(w - Math.round(w / TAU) * TAU);
    const stilAbbruch = this.stil !== null && this.stil.zeit / this.stil.art.dauer < 0.45;
    if (this.stil && !stilAbbruch) this.stile.push(this.stil.art);
    this.stil = null;

    const bruch = this.luftZeit > 0.45 && (rest(this.spin) > 1.5 || rest(this.flip) > 1.25 || stilAbbruch);
    const spins = Math.round(Math.abs(this.spin) / TAU);
    const flips = Math.round(Math.abs(this.flip) / TAU);
    const vorwaerts = this.flip < 0;
    this.spinZiel = Math.round(this.spin / TAU) * TAU;
    this.flipZiel = Math.round(this.flip / TAU) * TAU;
    this.spinV = 0;
    this.flipV = 0;
    this.klang?.landung();
    this.wackeln = Math.max(this.wackeln, 0.3);

    const staub = new THREE.Color('#d9c8a8');
    for (let i = 0; i < 26; i++) {
      const ang = Math.random() * TAU;
      this.funken.spawn(this.huelle.position, 6 * Math.cos(ang), 2 * Math.random(), 6 * Math.sin(ang), staub, 0.9, 0.5, 3);
    }

    if (bruch) {
      this.v *= 0.5;
      this.dreh = 1;
      this.wackeln = 0.9;
      this.stile = [];
      this.kette = 0;
      this.klang?.bruch();
      this.ereignisse.bruch?.();
      const feuer = new THREE.Color('#ffb347');
      for (let i = 0; i < 40; i++) {
        this.funken.spawn(
          this.huelle.position,
          (Math.random() - 0.5) * 12,
          5 * Math.random(),
          (Math.random() - 0.5) * 12,
          feuer,
          0.8,
          0.6,
          8
        );
      }
      return;
    }

    this.letzteLandung = this.zeit;
    if (this.luftZeit >= 1.5) this.stile.push(STIL_AIR);
    const anzahl = spins + flips + this.stile.length;
    const kette = this.kette;

    if (anzahl === 0) {
      if (kette >= 2) {
        const pkt = 60 * kette;
        this.stat.punkte += pkt;
        this.boost(Math.min(1.2, 0.4 + 0.12 * kette));
        this.klang?.trick(1);
        this.ereignisse.trick?.(`Kette ×${kette}!`, pkt, 1);
        this.ereignisse.punkte?.(this.stat.punkte);
      }
      return;
    }

    const perfekt = this.zeit - this.trickEnde < 0.2;
    const kombo = Math.max(1, (spins > 0 ? 1 : 0) + (flips > 0 ? 1 : 0) + new Set(this.stile.map((s) => s.id)).size);
    const basis =
      150 * spins +
      300 * flips +
      this.stile.reduce((sum, s) => sum + s.punkte, 0) +
      Math.round(40 * this.luftZeit);
    const pkt = 10 * Math.round((basis * (kombo * (1 + 0.5 * Math.max(0, kette - 1)) * (perfekt ? 1.5 : 1))) / 10);

    this.stat.tricks += anzahl;
    this.stat.punkte += pkt;
    this.boost(Math.min(1.7, 0.5 + 0.18 * anzahl + (perfekt ? 0.4 : 0) + (kette >= 2 ? 0.15 * kette : 0)));
    if (perfekt) this.klang?.perfekt();
    else this.klang?.trick(kombo);

    const text = `${perfekt ? 'Perfekt! ' : ''}${this.trickText(spins, flips, vorwaerts, this.stile)}${
      kette >= 2 ? ` · Kette ×${kette}` : ''
    }!`;
    this.ereignisse.trick?.(text, pkt, kombo);
    this.ereignisse.punkte?.(this.stat.punkte);
    this.stile = [];
    if (kombo >= 2) this.welle(0xff4dd2);

    const gold = new THREE.Color('#ffd75e');
    for (let i = 0; i < 18 + 10 * kombo; i++) {
      const ang = Math.random() * TAU;
      this.funken.spawn(
        this.huelle.position,
        5 * Math.cos(ang),
        7 * Math.random() + 2,
        5 * Math.sin(ang),
        i % 2 ? gold : new THREE.Color(KONFETTI_FARBEN[i % KONFETTI_FARBEN.length]),
        0.8,
        0.6,
        5
      );
    }
  }

  private baueGegner(): void {
    const staerke = this.einst.gegner ?? 'mittel';
    const ki = GEGNER_KI[staerke];
    const startPos = [
      [8, -4.5],
      [8, 4.5],
      [-8, -5.5],
      [-8, 5.5],
      [-22, 3],
    ];
    const versatz = GEGNER_VERSATZ[staerke];
    const schattenTex = makeShadowTex();

    GEGNER_PROFILES.forEach((p, idx) => {
      const fz = baueFahrzeug(this.einst.fahrzeug, schattenTex, { lack: p.lack, anzug: p.anzug });
      const huelle = new THREE.Group();
      const trick = new THREE.Group();
      const schatten = new THREE.Group();
      trick.position.y = 1.4;
      fz.gruppe.position.y = -1.4;
      trick.add(fz.gruppe);
      huelle.add(trick);

      const { c, g: ctx } = makeCanvas(256, 64);
      ctx.fillStyle = p.farbe;
      roundRect(ctx, 4, 4, 248, 56, 26);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      roundRect(ctx, 6, 6, 244, 52, 24);
      ctx.stroke();
      fitFont(ctx, p.name, 34, 220, this.schrift);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.name, 128, 34);

      const schild = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: canvasToTex(c), transparent: true, depthWrite: false })
      );
      schild.scale.set(3, 0.75, 1);
      schild.position.y = 4.1;
      huelle.add(schild);

      schatten.add(fz.schatten);
      this.schatten(fz.gruppe);
      fz.schatten.material.opacity = 0.5;
      this.szene.add(huelle, schatten);

      const [s, d] = startPos[idx];
      this.gegner.push({
        name: p.name,
        fz,
        huelle,
        trick,
        schatten,
        s,
        d,
        v: 0,
        tempo: ki.tempo * (0.97 + 0.06 * Math.random()),
        zielD: d,
        querV: 0,
        boost: 0,
        dreh: 0,
        hoch: 0,
        vy: 0,
        luft: false,
        aufRampe: null,
        vyBoden: Number.NaN,
        spin: 0,
        spinZiel: 0,
        wechsel: 7 + 3 * Math.random(),
        naechstesTor: 420 + 120 * Math.random(),
        wahl: new Map(),
        urteil: new Map(),
        rampenWahl: new Map(),
        treffer: new Set(),
        schleife: null,
        fertig: false,
        quetsch: 0,
        stampf: 0,
        hopsWahl: new Map(),
        namensSchild: schild,
        versatz: versatz[idx] + (Math.random() - 0.5) * 20,
        zielGlatt: d,
      });
    });
  }

  private torAbstand(): number {
    return this.grund * this.stufeZeit() + 1.6 * this.grund;
  }

  private gegnerErgebnis(g: GegnerObj, richtig: boolean): void {
    if (richtig) g.boost = Math.max(g.boost, 1);
    else {
      g.v *= 0.72;
      g.quetsch = Math.max(g.quetsch, 0.25);
    }
  }

  private bewegeGegner(g: GegnerObj, dt: number): void {
    const str = this.strecke;
    const ki = GEGNER_KI[this.einst.gegner ?? 'mittel'];
    if (this.phase === 'countdown') return;

    g.stampf = Math.max(0, g.stampf - dt);
    g.boost = Math.max(0, g.boost - dt / 2.2);
    if (g.dreh > 0) g.dreh = Math.max(0, g.dreh - dt / 0.9);

    const abstand = this.s + g.versatz - g.s;
    const gummi = Math.max(
      0.85,
      Math.min(1.3, 1 + (abstand > 0 ? (abstand / 400) * ki.aufholen : (abstand / 800) * ki.bremsen))
    );
    const basis =
      this.modus === 'rennen'
        ? this.einst.stufe.start + 6 * Math.min(1, Math.max(0, g.s / this.zielS))
        : this.grund;
    let zielV = (basis * g.tempo + 16 * g.boost) * gummi;
    if (g.dreh > 0) zielV *= 0.6;
    if (Math.abs(g.d) > 8.5 && !g.luft) zielV *= 0.7;
    g.v += (zielV - g.v) * (1 - Math.exp(-dt * (zielV > g.v ? 1.3 + 3 * g.boost : 0.9)));

    if (g.schleife) {
      const sch = g.schleife;
      sch.a += (Math.max(g.v, 18) * dt) / sch.L.r;
      g.d = sch.d0 + (sch.L.dAus - sch.L.dEin) * smooth(sch.a / TAU);
      if (sch.a >= TAU) {
        g.schleife = null;
        g.s = sch.L.s + 0.3;
        g.vyBoden = Number.NaN;
        g.boost = Math.max(g.boost, 1);
      }
      return;
    }

    if (!g.luft) {
      g.wechsel -= dt;
      if (g.wechsel <= 0) {
        g.zielD = SPUREN[Math.floor(3 * Math.random())] + (Math.random() - 0.5) * 1.6;
        g.wechsel = 2 + 3 * Math.random();
      }
      for (const h of this.hindernisse) {
        if (h.s > g.s && h.s - g.s < 60 && h.art === 'fass' && Math.abs(g.zielD - h.d) < h.breite / 2 + 1) {
          if (!g.treffer.has(h) && Math.random() > ki.fehler) {
            const frei = SPUREN.find(
              (sp) => !this.hindernisse.some((x) => x.art === 'fass' && Math.abs(x.s - h.s) < 3 && Math.abs(x.d - sp) < 3)
            );
            if (frei !== undefined) g.zielD = frei;
          }
          break;
        }
      }
      for (const r of this.rampen) {
        if (r.s > g.s && r.s - g.s < 80 && r.breite < 10) {
          let w = g.rampenWahl.get(r);
          if (w === undefined) {
            w = Math.random() < ki.trick;
            g.rampenWahl.set(r, w);
          }
          if (w) g.zielD = r.d;
          break;
        }
      }
      for (const so of this.sonder) {
        if (so.looping && so.looping.s > g.s && so.looping.s - g.s < 90) {
          g.zielD = so.looping.dEin;
          break;
        }
      }
      let vorTor = false;
      for (const t of this.tore) {
        if (t.s > g.s && t.s - g.s < Math.max(70, 2.2 * g.v)) {
          let w = g.wahl.get(t);
          if (w === undefined) {
            w = Math.floor(Math.random() * t.spuren.length);
            g.wahl.set(t, w);
            g.urteil.set(t, Math.random() < ki.genau);
          }
          g.zielD = t.spuren[w];
          vorTor = t.s - g.s < 28;
          break;
        }
      }
      const spAbst = this.s - g.s;
      if (
        !vorTor &&
        spAbst > -3 &&
        spAbst < 18 &&
        Math.abs(g.zielD - this.d) < 3.2 &&
        !(this.einst.gegner === 'stark' && g.boost > 0.3)
      ) {
        g.zielD = this.d + (this.d > 1 ? -5.5 : 5.5);
      }
      g.zielD = Math.max(-7.5, Math.min(7.5, g.zielD));
    }

    g.zielGlatt += (g.zielD - g.zielGlatt) * (1 - Math.exp(-3.5 * dt));

    if (!g.luft && !g.aufRampe) {
      for (const h of this.hindernisse) {
        const dist = h.s - g.s;
        if (
          h.weg ||
          dist <= 0 ||
          dist > 0.33 * g.v + 1.5 ||
          (h.art !== 'stroh' && h.art !== 'stamm' && !(h.art === 'fass' && Math.abs(g.d - h.d) < h.breite / 2 + 1))
        ) {
          continue;
        }
        let hop = g.hopsWahl.get(h);
        if (hop === undefined) {
          hop = Math.random() > ki.fehler;
          g.hopsWahl.set(h, hop);
        }
        if (hop) {
          g.luft = true;
          g.vy = 10.5;
          g.hoch = Math.max(g.hoch, 0.02);
          g.vyBoden = Number.NaN;
          g.spin = 0;
          g.spinZiel = 0;
        }
        break;
      }
      if (g.hopsWahl.size > 60) g.hopsWahl.clear();
    }

    const querZiel = Math.max(-10, Math.min(10, (g.zielGlatt - g.d) * 2.5)) * (g.luft ? 0.5 : 1);
    g.querV += (querZiel - g.querV) * (1 - Math.exp(-6 * dt));
    g.d = Math.max(-10.4, Math.min(10.4, this.wand(g.s, g.d + g.querV * dt)));

    const altS = g.s;
    g.s += g.v * dt;
    if (!g.luft) {
      for (const so of this.sonder) {
        const l = so.looping;
        if (l && altS < l.s && g.s >= l.s && Math.abs(g.d - l.dEin) < l.b / 2 + 0.4) {
          g.schleife = { L: l, a: 0, d0: g.d };
          g.s = l.s;
          g.aufRampe = null;
          return;
        }
      }
    }

    const dH = str.hoehe(g.s) - str.hoehe(altS);
    const rampe = this.rampeBei(g.s, g.d);
    if (g.luft) {
      g.hoch -= dH;
      g.vy -= 28 * dt;
      g.hoch += g.vy * dt;
      if (g.spinZiel !== 0) {
        g.spin += 9.5 * Math.sign(g.spinZiel) * dt;
        if (Math.abs(g.spin) >= Math.abs(g.spinZiel)) g.spin = g.spinZiel;
      }
      if (g.hoch <= rampe.h && g.vy < 0) {
        g.luft = false;
        g.hoch = rampe.h;
        g.vyBoden = Number.NaN;
        if (g.spinZiel !== 0) {
          if (g.spin === g.spinZiel && Math.random() > ki.fehler) {
            g.boost = Math.max(g.boost, 0.6 + 0.2 * Math.abs(g.spinZiel / TAU));
          } else {
            g.v *= 0.6;
            g.dreh = 1;
          }
        }
        g.spin = 0;
        g.spinZiel = 0;
      }
    } else {
      const bodenVy = dH / Math.max(dt, 1e-4);
      if (rampe.r) {
        g.hoch = rampe.h;
        g.aufRampe = rampe.r;
      } else if (g.aufRampe) {
        const r = g.aufRampe;
        g.aufRampe = null;
        g.luft = true;
        g.vyBoden = Number.NaN;
        g.spin = 0;
        g.spinZiel = 0;
        if (g.s >= r.s + r.laenge - 0.01) {
          g.vy = this.abflug(r.art, g.v);
          g.hoch = r.hoehe;
          const maxSpins = Math.min(
            2,
            Math.floor((9.5 * ((g.vy + Math.sqrt(g.vy * g.vy + 56 * r.hoehe)) / 28) * 0.85) / TAU)
          );
          if (maxSpins > 0 && Math.random() < ki.trick) {
            g.spinZiel = maxSpins * TAU * (Math.random() < 0.5 ? -1 : 1);
          }
        } else {
          g.vy = 0;
        }
      } else {
        g.hoch = 0;
        if (g.v > 14 && g.vyBoden - bodenVy > 28 * dt * 1.25) {
          g.luft = true;
          g.vy = g.vyBoden;
          g.hoch = 0.02;
          g.spin = 0;
          g.spinZiel = 0;
        }
      }
      if (!g.luft) {
        g.vyBoden = bodenVy;
        const steig = str.steigung(g.s);
        g.v = Math.max(0, g.v - 28 * steig * (steig > 0 ? 0.35 : 0.8) * dt);
      }
    }

    for (const h of this.hindernisse) {
      if (!(h.weg && !h.fest) && !g.treffer.has(h) && Math.abs(g.s - h.s) < 1.4 && Math.abs(g.d - h.d) < h.breite / 2 + 1 && g.hoch < HINDERNIS_HOEHE[h.art]) {
        g.treffer.add(h);
        this.treffe(h, g);
      }
    }
    for (const t of this.tore) {
      if (altS < t.s && g.s >= t.s) {
        const ok = g.urteil.get(t) ?? Math.random() < ki.genau;
        g.urteil.delete(t);
        this.gegnerErgebnis(g, ok && Math.abs(g.d) < 8.6);
        g.naechstesTor = t.s + this.torAbstand();
      }
    }
    if (g.s >= g.naechstesTor) {
      this.gegnerErgebnis(g, Math.random() < ki.genau);
      g.naechstesTor = g.s + this.torAbstand();
    }

    if (g.rampenWahl.size > 80) g.rampenWahl.clear();
    if (g.wahl.size > 30) g.wahl.clear();
    if (g.urteil.size > 30) g.urteil.clear();
    if (g.treffer.size > 80) g.treffer.clear();
    if (!g.fertig && g.s >= this.zielS) g.fertig = true;
  }

  private zeigeGegner(g: GegnerObj, dt: number): void {
    const str = this.strecke;
    const dir = str.richtung(g.s);
    const istMoto = g.fz.art === 'motorrad';

    if (g.schleife) {
      const sch = g.schleife;
      const p = str.punkt(sch.L.s, g.d, this.hilfP);
      g.huelle.position.set(
        p.x + Math.sin(dir) * sch.L.r * Math.sin(sch.a),
        p.y + sch.L.r * (1 - Math.cos(sch.a)),
        p.z - Math.cos(dir) * sch.L.r * Math.sin(sch.a)
      );
      g.huelle.rotation.set(sch.a, -dir, 0);
    } else {
      const p = str.punkt(g.s, g.d, this.hilfP, str.hoehe(g.s) + g.hoch);
      g.huelle.position.set(p.x, p.y, p.z);
      g.huelle.rotation.order = 'YXZ';
      let pitch = Math.atan(str.steigung(g.s));
      if (g.luft) pitch = 0.6 * Math.atan(g.vy / Math.max(g.v, 8));
      else if (g.aufRampe) pitch += Math.atan(g.aufRampe.hoehe / g.aufRampe.laenge);
      const neig = Math.max(-1, Math.min(1, g.querV / 9));
      g.huelle.rotation.set(pitch, -(dir + 0.2 * neig), istMoto ? -(0.4 * neig) : 0.05 * neig);
    }

    g.trick.rotation.order = 'YXZ';
    g.trick.rotation.set(0, g.spin + (g.dreh > 0 ? smooth(1 - g.dreh) * TAU : 0), 0);
    g.quetsch = Math.max(0, g.quetsch - 1.6 * dt);
    g.trick.scale.set(1 + 0.35 * g.quetsch, 1 - 0.55 * g.quetsch, 1 + 0.35 * g.quetsch);
    for (const r of g.fz.drehraeder) r.teil.rotation.x -= (g.v * dt) / (1.55 * r.radius);

    const flammeS = g.boost > 0.04 ? 0.6 + 1.5 * g.boost : 0.001;
    for (const fl of g.fz.flammen) fl.scale.set(flammeS, flammeS, flammeS);

    const imBlick = g.s > this.s - 120 && g.s < this.s + 480;
    const verdeckt =
      !this.schleife &&
      !g.schleife &&
      g.s > this.s - 12 &&
      g.s < this.s - 1.3 &&
      Math.abs(g.d - this.d) < 3.6;
    g.huelle.visible = imBlick && !verdeckt;

    const dist = g.s - this.s;
    const schildAlpha = dist > 8 && dist < 170 ? Math.min(0.9, (dist - 8) / 12) : 0;
    g.namensSchild.material.opacity = schildAlpha;
    g.namensSchild.visible = schildAlpha > 0.02;

    g.schatten.visible = imBlick && !g.schleife && !verdeckt;
    if (imBlick && !g.schleife) {
      str.punkt(g.s, g.d, this.hilfP, str.hoehe(g.s) + (g.luft ? 0 : g.hoch) + 0.05);
      g.schatten.position.set(this.hilfP.x, this.hilfP.y, this.hilfP.z);
      g.schatten.rotation.set(0, -dir, 0);
      g.schatten.scale.setScalar(1 / (1 + (g.luft ? g.hoch : 0) * 0.12));
    }
  }

  private funkenZwischen(g: GegnerObj, n: number, farbe: string): void {
    this.v3.copy(this.huelle.position).add(g.huelle.position).multiplyScalar(0.5);
    this.v3.y += 0.9;
    const col = new THREE.Color(farbe);
    for (let i = 0; i < n; i++) {
      this.funken.spawn(
        this.v3,
        (Math.random() - 0.5) * 14,
        7 * Math.random(),
        (Math.random() - 0.5) * 14,
        col,
        0.8,
        0.45,
        9
      );
    }
  }

  private stossSpieler(g: GegnerObj): void {
    if (g.schleife) return;
    const ds = g.s - this.s;
    const dd = this.d - g.d;
    const dh = this.hoch - g.hoch;
    if (Math.abs(ds) > 3.2 || Math.abs(dd) > 2.5) return;

    if (this.luft && this.vy < 0 && dh > 0.5 && dh < 3.4 && Math.abs(ds) < 2.6 && Math.abs(dd) < 2.2 && g.stampf <= 0) {
      g.stampf = 0.6;
      g.quetsch = 1;
      g.dreh = 1;
      g.v *= 0.6;
      this.vy = 13;
      this.flugDauer = this.luftZeit + 26 / 28;
      this.stile.push(STIL_STAMPF);
      this.klang?.boing();
      this.welle(0xffd23f);
      this.funkenZwischen(g, 40, '#ffe14d');
      return;
    }

    if (g.luft && g.vy < 0 && -dh > 0.5 && -dh < 3.4 && Math.abs(ds) < 2.6 && Math.abs(dd) < 2.2 && g.stampf <= 0) {
      g.stampf = 0.6;
      g.vy = 10;
      this.quetsch = 1;
      this.v *= 0.7;
      this.wackeln = Math.max(this.wackeln, 0.7);
      this.klang?.boing();
      this.ereignisse.meldung?.(`${g.name} ist auf dir gelandet!`, false);
      return;
    }

    if (Math.abs(dh) > 1.6) return;
    if (Math.abs(dd) < 2 && Math.abs(ds) < 3 && g.stampf <= 0) {
      const vorne = ds > 0;
      const relV = vorne ? this.v - g.v : g.v - this.v;
      if (relV > 4 && this.zeit > 7) {
        g.stampf = 0.8;
        this.klang?.bump();
        this.wackeln = Math.max(this.wackeln, 0.45);
        this.funkenZwischen(g, 30, '#ffb347');
        if (vorne) {
          if (this.boostStufe > 0.3) {
            g.dreh = 1;
            g.v *= 0.55;
            g.luft = true;
            g.vy = 8;
            g.hoch = Math.max(g.hoch, 0.05);
            g.spinZiel = 0;
            g.quetsch = 0.5;
            this.stat.punkte += 150;
            this.welle(0xff9f1c);
            this.ereignisse.meldung?.('Turbo-Ramme! +150', true);
            this.ereignisse.punkte?.(this.stat.punkte);
          } else {
            g.v += 0.5 * relV;
            this.v -= 0.6 * relV;
            g.querV += (Math.random() - 0.5) * 8;
          }
          this.s = Math.min(this.s, g.s - 3);
        } else {
          if (g.boost > 0.3) {
            this.dreh = 1;
            this.v *= 0.6;
            this.klang?.quietschen(0.5);
            this.ereignisse.meldung?.(`${g.name} hat dich gerammt!`, false);
          } else {
            this.v += 0.5 * relV;
            g.v -= 0.6 * relV;
          }
          g.s = Math.min(g.s, this.s - 3);
        }
        return;
      }
    }

    if (Math.abs(dd) >= 2.4) return;
    const seite = Math.sign(dd || 1);
    const ueberlapp = (2.4 - Math.abs(dd)) / 2;
    const spPush = -(this.lenkung * (9 + 0.2 * this.v)) * seite;
    const gPush = g.querV * seite;
    this.d += seite * ueberlapp;
    g.d -= seite * ueberlapp;
    if (this.stossZeit > 0 || (spPush <= 5 && gPush <= 5)) return;

    this.stossZeit = 0.5;
    this.klang?.bump();
    this.funkenZwischen(g, 18, '#ffd166');
    if (spPush > 5 && spPush > gPush) {
      g.querV -= 14 * seite;
      g.v *= 0.88;
      g.quetsch = 0.3;
      this.stat.punkte += 50;
      this.ereignisse.meldung?.('Rempler! +50', true);
      this.ereignisse.punkte?.(this.stat.punkte);
    } else if (gPush > 5) {
      this.d += 1.6 * seite;
      this.v *= 0.92;
      this.wackeln = Math.max(this.wackeln, 0.4);
    }
  }

  private stossGegner(a: GegnerObj, b: GegnerObj): void {
    if (a.schleife || b.schleife || Math.abs(a.s - b.s) > 3.2 || Math.abs(a.hoch - b.hoch) > 1.6) return;
    const dd = a.d - b.d;
    if (Math.abs(dd) > 2.4) return;
    const ueber = (2.4 - Math.abs(dd)) / 2;
    const s = Math.sign(dd || 1);
    a.d += s * ueber;
    b.d -= s * ueber;
    (a.s < b.s ? a : b).v *= 0.97;
  }

  private stoesse(dt: number): void {
    this.stossZeit = Math.max(0, this.stossZeit - dt);
    if (!this.schleife && this.zeit > 8) {
      for (const g of this.gegner) this.stossSpieler(g);
    }
    for (let i = 0; i < this.gegner.length; i++) {
      for (let j = i + 1; j < this.gegner.length; j++) {
        this.stossGegner(this.gegner[i], this.gegner[j]);
      }
    }
  }

  private windschattenPruefen(dt: number): void {
    this.windPause = Math.max(0, this.windPause - dt);
    let aktiv = false;
    if (!this.luft && !this.schleife && this.phase === 'fahrt') {
      for (const g of this.gegner) {
        const ds = g.s - this.s;
        if (ds > 3.5 && ds < 16 && Math.abs(g.d - this.d) < 1.8 && !g.luft) {
          aktiv = true;
          break;
        }
      }
    }
    if (!aktiv || this.windPause > 0) {
      this.windschatten = Math.max(0, this.windschatten - 2 * dt);
      return;
    }
    this.windschatten += dt;
    const dir = this.strecke.richtung(this.s);
    const col = new THREE.Color('#ffffff');
    for (let i = 0; i < 3; i++) {
      this.v3.copy(this.huelle.position);
      this.v3.x += (Math.random() - 0.5) * 4 + 4 * Math.sin(dir);
      this.v3.y += 0.5 + 2 * Math.random();
      this.v3.z += (Math.random() - 0.5) * 4 - 4 * Math.cos(dir);
      this.funken.spawn(
        this.v3,
        -30 * Math.sin(dir),
        0,
        30 * Math.cos(dir),
        col,
        0.35 + 0.3 * this.windschatten,
        0.3
      );
    }
    if (this.windschatten > 1.1) {
      this.windschatten = 0;
      this.windPause = 3;
      this.boost(0.85);
      this.ereignisse.meldung?.('Windschatten!', true);
    }
  }

  private rennen(dt: number): void {
    if (this.phase === 'fahrt') this.rennZeit += dt;
    for (const g of this.gegner) this.bewegeGegner(g, dt);
    if (this.phase !== 'countdown') {
      this.stoesse(dt);
      this.windschattenPruefen(dt);
    }
    for (const g of this.gegner) this.zeigeGegner(g, dt);

    if (!this.zielGebaut && this.zielS - this.s < 500) {
      this.zielGebaut = true;
      this.baueTorbogen(this.zielS, 'ZIEL');
    }

    if (!this.fertig) {
      this.platz = 1 + this.gegner.filter((g) => g.fertig || g.s > this.s).length;
      if (this.platz !== this.platzZuletzt) {
        if (
          this.platzZuletzt > 0 &&
          this.platz < this.platzZuletzt &&
          this.phase === 'fahrt' &&
          this.zeit - this.ueberholtZeit > 4
        ) {
          this.ueberholtZeit = this.zeit;
          this.ereignisse.meldung?.(`Überholt! Platz ${this.platz}`, true);
        }
        this.platzZuletzt = this.platz;
        this.ereignisse.platz?.(this.platz, this.gegner.length + 1);
      }

      if (this.s >= this.zielS) {
        this.fertig = true;
        this.stat.platz = this.platz;
        this.stat.zeit = Math.round(this.rennZeit);
        this.phase = 'aus';
        this.ausZeit = 0;
        this.tor = null;
        this.klang?.ziel();
        for (let i = 0; i < 220; i++) {
          this.strecke.punkt(this.s + 4 + 10 * Math.random(), (Math.random() - 0.5) * 16, this.hilfP);
          this.konfetti.spawn(
            this.hilfP.x,
            this.hilfP.y + 7,
            this.hilfP.z,
            (Math.random() - 0.5) * 10,
            8 * Math.random(),
            (Math.random() - 0.5) * 10,
            new THREE.Color(KONFETTI_FARBEN[i % KONFETTI_FARBEN.length]),
            2.5,
            5
          );
        }
      }
    }
  }

  pausiere(an: boolean): void {
    this.pausiert = an;
    this.neuZeichnen = true;
    this.letzte = performance.now();
    if (an) this.klang?.motor(0, 0, false, false);
  }

  private async aufwaermen(): Promise<void> {
    const testTor = this.baueTor(
      { schluessel: '', frage: '', antworten: ['1', '2', '3'], richtig: 0, loesung: '' },
      this.s + 70
    );
    this.welle(0xffffff);
    const w = this.wellen.pop();
    const restore: Array<() => void> = [];
    this.szene.traverse((obj) => {
      if (obj instanceof THREE.BatchedMesh && obj.perObjectFrustumCulled) {
        obj.perObjectFrustumCulled = false;
        restore.push(() => {
          obj.perObjectFrustumCulled = true;
        });
      }
      if (obj.frustumCulled) {
        obj.frustumCulled = false;
        restore.push(() => {
          obj.frustumCulled = true;
        });
      }
      if (!obj.visible) {
        obj.visible = true;
        restore.push(() => {
          obj.visible = false;
        });
      }
    });

    try {
      await Promise.race([
        this.renderer.compileAsync(this.szene, this.kamera).catch(() => undefined),
        new Promise<void>((res) => window.setTimeout(res, 5000)),
      ]);
      if (!this.beendet) this.komponist.render();
    } finally {
      for (const fn of restore) fn();
    }

    this.szene.remove(testTor.gruppe);
    for (const item of testTor.weg) {
      if (item instanceof THREE.Material || item instanceof THREE.Texture) this.probe.push(item);
      else item.dispose();
    }
    if (w) {
      this.szene.remove(w.mesh);
      this.probe.push(w.mesh.material);
    }
  }

  private sichtFaktor(): number {
    if (this.mobil) return this.qualitaet >= 1 ? 0.7 : 0.55;
    return this.qualitaet === 2 ? 1 : this.qualitaet === 1 ? 0.85 : 0.7;
  }

  private pixelDichte(): number {
    const dpr = window.devicePixelRatio || 1;
    if (this.mobil) return this.qualitaet >= 1 ? Math.min(dpr, 1.1) : 1;
    return this.qualitaet === 2 ? Math.min(dpr, 1.75) : this.qualitaet === 1 ? Math.min(dpr, 1.4) : 1;
  }

  private setzeQualitaet(q: number): void {
    this.qualitaet = q;
    this.renderer.setPixelRatio(this.pixelDichte());
    this.leuchten.enabled = q > 0;
    if (q === 0) {
      for (const rt of [this.komponist.renderTarget1, this.komponist.renderTarget2]) {
        if (rt.samples > 2) {
          rt.samples = 2;
          rt.dispose();
        }
      }
    }
    if (!this.mobil) {
      const sh = this.sonne.shadow;
      const size = q === 2 ? 2048 : 1024;
      if (sh.mapSize.x !== size) {
        sh.mapSize.set(size, size);
        sh.map?.dispose();
        sh.map = null;
      }
      this.schattenTakt = q === 0 ? 2 : 1;
      sh.autoUpdate = this.schattenTakt === 1;
      sh.needsUpdate = true;
    }
    this.groesse();
  }

  private schatten(obj: THREE.Object3D, receive = false): void {
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mat = child.material as THREE.Material;
      if (!mat.transparent && mat.blending !== THREE.AdditiveBlending) {
        child.castShadow = true;
        if (receive) child.receiveShadow = true;
      }
    });
  }

  private groesse(): void {
    this.neuZeichnen = true;
    const w = this.behaelter.clientWidth || 1;
    const h = this.behaelter.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.komponist.setPixelRatio(this.pixelDichte());
    this.komponist.setSize(w, h);
    this.kamera.aspect = w / h;
    this.kamera.updateProjectionMatrix();
  }

  private bild(): void {
    const now = performance.now();
    const rawMs = now - this.letzte;
    const dt = Math.min(0.05, rawMs / 1000);
    this.letzte = now;

    if (this.pausiert) {
      if (!this.neuZeichnen) return;
      this.neuZeichnen = false;
      this.sonne.shadow.needsUpdate = true;
    } else {
      this.schritt(dt);
      if (this.schattenTakt > 1) {
        this.schattenZaehler = (this.schattenZaehler + 1) % this.schattenTakt;
        this.sonne.shadow.needsUpdate = this.schattenZaehler === 0;
      }
    }

    this.komponist.render();

    if (!this.pausiert && rawMs < 100 && this.zeit > 4) {
      this.messSumme += rawMs;
      this.messAnzahl++;
      if (this.messSumme > 2500) {
        if (this.messSumme / this.messAnzahl > 19 && this.qualitaet > 0) {
          this.setzeQualitaet(this.qualitaet - 1);
        }
        this.messSumme = 0;
        this.messAnzahl = 0;
      }
    }
  }

  private autopilot(): void {
    if (this.luft) {
      const t = this.luftZeit;
      this.lenkZiel = t < 0.28 ? this.autoPlan.spin : 0;
      this.hochZiel = t > 0.08 && t < 0.3 ? this.autoPlan.flip : 0;
      if (this.autoPlan.stil && t > 0.1 && this.stile.length === 0) this.trickKnopf();
      return;
    }
    this.hochZiel = 0;
    let zielD = 3 * Math.sin(0.35 * this.zeit);
    let minS = Infinity;
    for (const so of this.sonder) {
      if (so.looping && so.looping.s > this.s && so.looping.s - this.s < 100) {
        minS = so.looping.s;
        zielD = so.looping.dEin;
      }
    }
    for (const h of this.hindernisse) {
      if (!h.weg && h.s > this.s && h.s - this.s < 0.33 * this.v + 1 && (h.art === 'stroh' || h.art === 'stamm')) {
        this.hopse();
      }
      if (h.art === 'fass' && h.s > this.s && h.s - this.s < 70 && Math.abs(zielD - h.d) < 3) {
        const frei = SPUREN.find(
          (sp) => !this.hindernisse.some((x) => x.art === 'fass' && Math.abs(x.s - h.s) < 3 && Math.abs(x.d - sp) < 3)
        );
        if (frei !== undefined) zielD = frei;
      }
    }
    for (const r of this.rampen) {
      if (r.s + r.laenge > this.s && r.s - this.s < 90 && r.s < minS) {
        minS = r.s;
        zielD = r.d;
      }
    }
    for (const t of this.turbos) {
      if (t.s + 6 > this.s && t.s - this.s < 70 && t.s < minS) {
        minS = t.s;
        zielD = t.d;
      }
    }
    this.lenkZiel = Math.max(-1, Math.min(1, (zielD - this.d) * 0.35));
  }

  private schritt(rawDt: number): void {
    const zeitlupe =
      (this.luft &&
        this.flugDauer > 1.35 &&
        this.luftZeit > 0.28 * this.flugDauer &&
        this.luftZeit < 0.62 * this.flugDauer) ||
      (this.schleife !== null && Math.abs(this.schleife.a - Math.PI) < 0.55);
    this.zf += ((zeitlupe ? 0.5 : 1) - this.zf) * (1 - Math.exp(-8 * rawDt));
    const dt = rawDt * this.zf;
    this.zeit += dt;
    const str = this.strecke;

    if (this.phase === 'countdown') {
      const stand = Math.max(0, 3 - Math.floor(this.zeit));
      if (this.zeit < 3.8 && stand !== this.countdownStand) {
        this.countdownStand = stand;
        this.ereignisse.countdown?.(stand);
        this.klang?.countdown(stand === 0);
      }
      if (this.zeit >= 3) {
        this.phase = 'fahrt';
        this.boost(0.7);
        for (const g of this.gegner) g.boost = 0.55 + 0.35 * Math.random();
      }
    } else if (this.countdownStand === 0 && this.zeit > 3.9) {
      this.countdownStand = -1;
      this.ereignisse.countdown?.(null);
    }

    if (this.vorschau) this.autopilot();
    this.planeVoraus();

    const hochAn = this.hochZiel > 0.6;
    if (hochAn && !this.hochVorher && !this.luft) this.hopse();
    this.hochVorher = hochAn;

    const abseits = Math.abs(this.d) > 8.5 && !this.luft;
    this.boostStufe = Math.max(0, this.boostStufe - dt / 2.2);
    let zielV = this.phase === 'fahrt' ? (this.grund + 18 * this.boostStufe) * (abseits ? 0.7 : 1) : 0;
    if (this.dreh > 0) zielV *= 0.6;
    const rateV = zielV > this.v ? 1.3 + 3 * this.boostStufe : this.phase === 'aus' ? 1.2 : 0.9;
    this.v += (zielV - this.v) * (1 - Math.exp(-dt * rateV));
    this.stat.hoechstKmh = Math.max(this.stat.hoechstKmh, Math.round(3.6 * this.v));
    this.lenkung += (this.lenkZiel - this.lenkung) * (1 - Math.exp(-10 * dt));

    let boden: { h: number; r: RampeObj | null } = { h: 0, r: null };

    if (this.schleife) {
      const sch = this.schleife;
      sch.a += (Math.max(this.v, 24) * dt) / sch.L.r;
      this.d = sch.d0 + (sch.L.dAus - sch.L.dEin) * smooth(sch.a / TAU);
      for (const m of sch.L.muenzen) {
        if (m.weg || sch.a < m.a) continue;
        m.weg = true;
        m.mesh.visible = false;
        this.stat.muenzen++;
        this.stat.punkte += 10;
        this.klang?.muenze();
        const col = new THREE.Color('#ffe27a');
        for (let i = 0; i < 12; i++) {
          this.funken.spawn(
            m.mesh.position,
            (Math.random() - 0.5) * 6,
            (Math.random() - 0.5) * 6,
            (Math.random() - 0.5) * 6,
            col,
            0.7,
            0.5
          );
        }
      }
      if (sch.L.ring && sch.a >= Math.PI) {
        const rg = sch.L.ring;
        sch.L.ring = null;
        rg.visible = false;
        this.stat.punkte += 200;
        this.boost(0.9);
        this.klang?.ring();
        const col = new THREE.Color('#ff8be8');
        for (let i = 0; i < 50; i++) {
          const ang = Math.random() * TAU;
          this.funken.spawn(rg.position, 9 * Math.cos(ang), 9 * Math.sin(ang), (Math.random() - 0.5) * 4, col, 1, 0.6);
        }
      }
      for (let i = 0; i < 4; i++) {
        const col = new THREE.Color().setHSL((1.8 * this.zeit + 0.25 * i) % 1, 0.95, 0.6);
        this.funken.spawn(
          this.huelle.position,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          col,
          1,
          0.6
        );
      }
      if (sch.a >= TAU) {
        this.schleife = null;
        this.s = sch.L.s + 0.3;
        this.vyBoden = Number.NaN;
        const doppelt = this.zeit - this.letzterLooping < 3.5;
        this.letzterLooping = this.zeit;
        const pkt = doppelt ? 800 : 300;
        this.stat.tricks++;
        this.stat.punkte += pkt;
        this.boost(doppelt ? 1.5 : 1.2);
        this.welle(5032432);
        this.klang?.trick(doppelt ? 3 : 2);
        this.ereignisse.trick?.(doppelt ? 'Doppel-Looping!' : 'Looping!', pkt, doppelt ? 2 : 1);
        this.ereignisse.punkte?.(this.stat.punkte);
      }
    } else {
      const lenkFaktor = this.phase === 'countdown' ? 0 : this.dreh > 0 ? 0.3 : this.luft ? 0.55 : 1;
      const querV = this.lenkung * lenkFaktor * (9 + 0.2 * this.v);
      this.d += querV * dt - str.kruemmung(this.s) * this.v * this.v * dt * (this.luft ? 0.05 : 0.11);

      if (this.tor && !this.luft) {
        const dist = this.tor.s - this.s;
        if (dist > 0 && dist < 24 && Math.abs(this.d) < 8.4) {
          const n = this.tor.spuren.length;
          const sp = Math.max(0, Math.min(n - 1, Math.floor((this.d + 8) / (16 / n))));
          this.d += (this.tor.spuren[sp] - this.d) * (1 - Math.exp(-2.4 * dt));
        }
      }
      this.d = Math.max(-10.4, Math.min(10.4, this.wand(this.s, this.d)));

      const altS = this.s;
      this.s += this.v * dt;
      if (!this.luft) {
        for (const so of this.sonder) {
          const l = so.looping;
          if (l && altS < l.s && this.s >= l.s && Math.abs(this.d - l.dEin) < l.b / 2 + 0.4) {
            this.schleife = { L: l, a: 0, d0: this.d };
            this.s = l.s;
            this.aufRampe = null;
            this.klang?.boost();
            break;
          }
        }
      }

      const dH = str.hoehe(this.s) - str.hoehe(altS);
      boden = this.rampeUnter();
      if (this.schleife) {
        this.hoch = 0;
      } else if (this.luft) {
        this.hoch -= dH;
        this.luftZeit += dt;
        this.vy -= 28 * dt;
        this.hoch += this.vy * dt;

        if (this.lenkSperre && Math.abs(this.lenkZiel) < 0.25) this.lenkSperre = false;
        if (this.hochSperre && Math.abs(this.hochZiel) < 0.25) this.hochSperre = false;

        if (this.wischSpin !== null) {
          const res = this.folgeZiel(this.spin, this.wischSpin, 10.5, dt);
          if (res) [this.spin, this.spinV] = res;
          else {
            this.spin = this.wischSpin;
            this.spinV = 0;
            this.wischSpin = null;
          }
        } else {
          [this.spin, this.spinV] = this.drehe(this.spin, this.spinV, this.lenkSperre ? 0 : this.lenkung, 10.5, dt);
        }

        if (this.wischFlip !== null) {
          const res = this.folgeZiel(this.flip, this.wischFlip, 8.5, dt);
          if (res) [this.flip, this.flipV] = res;
          else {
            this.flip = this.wischFlip;
            this.flipV = 0;
            this.wischFlip = null;
          }
        } else {
          [this.flip, this.flipV] = this.drehe(this.flip, this.flipV, this.hochSperre ? 0 : -this.hochZiel, 8.5, dt);
        }

        if (this.stil) {
          this.stil.zeit += dt;
          if (this.stil.zeit >= this.stil.art.dauer) {
            this.stile.push(this.stil.art);
            this.stil = null;
          }
        }

        const tText = this.trickText(
          Math.floor(Math.abs(this.spin) / TAU + 0.03),
          Math.floor(Math.abs(this.flip) / TAU + 0.03),
          this.flip < 0,
          this.stile
        );
        if (tText !== this.trickZuletzt) {
          this.trickZuletzt = tText;
          if (tText) {
            this.trickEnde = this.zeit;
            this.ereignisse.trickTeil?.(this.kette >= 2 ? `Kette ×${this.kette} · ${tText}` : tText);
            this.klang?.muenze();
          }
        }

        if (this.spinV !== 0 || this.flipV !== 0 || this.stil) {
          for (let i = 0; i < 3; i++) {
            const col = new THREE.Color().setHSL((1.5 * this.zeit + 0.33 * i) % 1, 0.9, 0.6);
            this.funken.spawn(
              this.huelle.position,
              (Math.random() - 0.5) * 3,
              2 * Math.random() + 1,
              (Math.random() - 0.5) * 3,
              col,
              0.9,
              0.55,
              2
            );
          }
        }

        if (this.hoch <= boden.h && this.vy < 0) this.lande(boden.h);
      } else {
        const bodenVy = dH / Math.max(dt, 1e-4);
        if (boden.r) {
          this.hoch = boden.h;
          this.aufRampe = boden.r;
        } else if (this.aufRampe) {
          const r = this.aufRampe;
          this.aufRampe = null;
          if (this.s >= r.s + r.laenge - 0.01) this.springe(r);
          else this.starteFlug(0, this.hoch, 0.5, false);
        } else {
          this.hoch = 0;
          if (this.phase === 'fahrt' && this.v > 14 && this.vyBoden - bodenVy > 28 * dt * 1.25) {
            this.starteFlug(this.vyBoden, 0.02, (2 * Math.max(0, this.vyBoden)) / 28 + 0.3, false);
          }
        }
        if (!this.luft) {
          this.vyBoden = bodenVy;
          const steig = str.steigung(this.s);
          this.v = Math.max(0, this.v - 28 * steig * (steig > 0 ? 0.35 : 0.8) * dt);
        }
      }
    }

    if (!this.luft) {
      if (this.spinZiel !== null) {
        this.spin += (this.spinZiel - this.spin) * (1 - Math.exp(-16 * dt));
        if (Math.abs(this.spinZiel - this.spin) < 0.02) {
          this.spin = 0;
          this.spinZiel = null;
        }
      }
      if (this.flipZiel !== null) {
        this.flip += (this.flipZiel - this.flip) * (1 - Math.exp(-16 * dt));
        if (Math.abs(this.flipZiel - this.flip) < 0.02) {
          this.flip = 0;
          this.flipZiel = null;
        }
      }
    }

    if (this.phase === 'fahrt' && !this.vorschau) {
      if (this.tor || this.modus !== 'rennen') {
        if (this.tor) {
          if (this.s >= this.tor.s) this.loese(this.tor);
        } else {
          this.bisFrage -= dt;
          if (this.bisFrage <= 0) this.starteFrage();
        }
      } else {
        const nextS = this.torPlan[this.torIndex];
        if (nextS !== undefined) {
          const voraus = Math.max(this.v, this.grund) * this.stufeZeit();
          if (this.s >= Math.max(nextS - voraus, this.letzterTorS + 30) || nextS - this.s < 70) {
            this.torIndex++;
            this.starteFrage(nextS);
          }
        }
      }
    } else if (this.phase === 'aus') {
      this.ausZeit += dt;
      if (this.ausZeit > (this.modus === 'rennen' ? 3.2 : 2.4) && !this.gemeldet) {
        this.gemeldet = true;
        this.ereignisse.ende?.({ ...this.stat });
      }
    }

    for (const m of this.muenzen) {
      if (m.weg) continue;
      m.mesh.rotation.y = 4 * this.zeit + m.s;
      if (Math.abs(m.s - this.s) < 1.8 && Math.abs(m.d - this.d) < 2 && Math.abs(m.h - (this.hoch + 1.3)) < 2.2) {
        m.weg = true;
        this.stat.muenzen++;
        this.stat.punkte += 10;
        this.ereignisse.punkte?.(this.stat.punkte);
        this.klang?.muenze();
        const col = new THREE.Color('#ffe27a');
        for (let i = 0; i < 14; i++) {
          this.funken.spawn(
            m.mesh.position,
            (Math.random() - 0.5) * 6,
            6 * Math.random(),
            (Math.random() - 0.5) * 6,
            col,
            0.7,
            0.5,
            5
          );
        }
        this.szene.remove(m.mesh);
      } else if (m.s < this.s - 10) {
        m.weg = true;
        this.szene.remove(m.mesh);
      }
    }
    this.muenzen = this.muenzen.filter((m) => !m.weg);
    let mCount = 0;
    for (const m of this.muenzen) {
      if (mCount >= 320) break;
      m.mesh.updateMatrix();
      this.muenzStapel.setMatrixAt(mCount++, m.mesh.matrix);
    }
    this.muenzStapel.count = mCount;
    this.muenzStapel.instanceMatrix.needsUpdate = true;

    for (const rg of this.ringe) {
      if (rg.weg) continue;
      rg.mesh.rotation.z = 1.5 * this.zeit;
      if (Math.abs(rg.s - this.s) < 2.5 && Math.abs(rg.d - this.d) < 2.7 && Math.abs(rg.h - (this.hoch + 1.3)) < 2.7) {
        rg.weg = true;
        this.szene.remove(rg.mesh);
        if (this.luft) this.stile.push(STIL_RING);
        this.boost(0.9);
        this.welle(0xff4dd2);
        this.klang?.ring();
        const col = new THREE.Color('#ff8be8');
        for (let i = 0; i < 50; i++) {
          const ang = Math.random() * TAU;
          this.funken.spawn(
            rg.mesh.position,
            9 * Math.cos(ang),
            9 * Math.sin(ang),
            (Math.random() - 0.5) * 4,
            col,
            1,
            0.6,
            2
          );
        }
      } else if (rg.s < this.s - 10) {
        rg.weg = true;
        this.szene.remove(rg.mesh);
      }
    }
    this.ringe = this.ringe.filter((rg) => !rg.weg);

    for (const h of this.hindernisse) {
      if (
        (!h.weg || h.fest) &&
        (!h.fest || !h.spieler) &&
        !this.schleife &&
        Math.abs(this.s - h.s) < 1.4 &&
        Math.abs(this.d - h.d) < h.breite / 2 + 1 &&
        this.hoch < HINDERNIS_HOEHE[h.art]
      ) {
        this.treffe(h, null);
      }
    }

    for (const so of this.sonder) {
      if (so.art === 'slalom' && !so.bewertet && this.s > so.s1) {
        so.bewertet = true;
        if (so.treffer === 0) {
          this.stat.punkte += 200;
          this.boost(0.8);
          this.klang?.trick(1);
          this.ereignisse.trick?.('Slalom sauber!', 200, 1);
          this.ereignisse.punkte?.(this.stat.punkte);
        }
      }
    }

    for (const tr of this.truemmer) {
      tr.leben -= dt;
      tr.v.y -= 28 * dt;
      tr.teil.position.addScaledVector(tr.v, dt);
      tr.teil.rotation.x += tr.w.x * dt;
      tr.teil.rotation.y += tr.w.y * dt;
      tr.teil.rotation.z += tr.w.z * dt;
    }
    for (const tr of this.truemmer.filter((x) => x.leben <= 0)) this.szene.remove(tr.teil);
    this.truemmer = this.truemmer.filter((x) => x.leben > 0);

    const sharedGeos = new Set<THREE.BufferGeometry>(Object.values(this.geos));
    for (const h of this.hindernisse.filter((x) => x.s < this.s - 60)) {
      if (!h.weg) for (const t of h.teile) this.szene.remove(t);
    }
    this.hindernisse = this.hindernisse.filter((x) => x.s >= this.s - 60);

    for (const so of this.sonder.filter((x) => x.s1 < this.s - 80)) {
      this.szene.remove(so.gruppe);
      so.gruppe.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !sharedGeos.has(obj.geometry)) obj.geometry.dispose();
      });
      for (const w of so.weg) w.dispose();
    }
    this.sonder = this.sonder.filter((x) => x.s1 >= this.s - 80);
    this.strecke.raeume(this.s);

    if (this.modus === 'rennen') this.rennen(dt);

    for (const tb of this.turbos) {
      if (!tb.benutzt && !this.luft && this.hoch < 0.3 && this.s >= tb.s && this.s <= tb.s + 6 && Math.abs(this.d - tb.d) < tb.breite / 2) {
        tb.benutzt = true;
        this.boost(tb.breite > 10 ? 1.3 : 0.95);
        this.welle(5032432);
        const col = new THREE.Color('#7fd8ff');
        for (let i = 0; i < 30; i++) {
          this.funken.spawn(
            this.huelle.position,
            (Math.random() - 0.5) * 6,
            5 * Math.random(),
            (Math.random() - 0.5) * 6,
            col,
            0.9,
            0.5,
            4
          );
        }
      }
    }
    for (const tb of this.turbos.filter((x) => x.s < this.s - 30)) {
      this.szene.remove(tb.mesh);
      tb.mesh.geometry.dispose();
    }
    this.turbos = this.turbos.filter((x) => x.s >= this.s - 30);
    this.turboTex.offset.y -= 2.4 * dt;

    for (const r of this.rampen.filter((x) => x.s < this.s - 40)) {
      this.szene.remove(r.gruppe);
      r.gruppe.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    }
    this.rampen = this.rampen.filter((x) => x.s >= this.s - 40);

    for (const t of this.tore) {
      t.alter += dt;
      const p = Math.min(1, Math.max(0, t.alter / 0.8)) - 1;
      t.innen.position.y = -10 * (1 - (1 + 2.7 * p * p * p + 1.7 * p * p));
      const op = t.aufgeloest ? Math.max(0, 0.34 - t.nachher) : 0.34 * smooth(t.alter / 0.6);
      for (const s of t.streifen) s.material.opacity = op;
      for (const b of t.bilder) b.opacity = Math.min(0.95, 2.8 * op);
      t.vorhaenge.forEach((v, idx) => {
        v.material.opacity = t.aufgeloest
          ? Math.max(0, 0.25 - 0.5 * t.nachher)
          : 0.2 + 0.1 * Math.sin(6 * this.zeit + 1.7 * idx);
      });
      if (t.aufgeloest) {
        t.nachher += dt;
        const k = Math.min(1, t.nachher / 0.7);
        t.tafeln.forEach((tf, idx) => {
          if (idx === t.wahl && t.richtigGewaehlt) {
            tf.scale.setScalar(1 + 0.9 * k);
            tf.material.opacity = 1 - k;
          } else if (idx === t.wahl) {
            tf.position.x = t.spuren[idx] + 0.25 * Math.sin(50 * t.nachher) * (1 - k);
          } else if (idx === t.aufgabe.richtig) {
            tf.scale.setScalar(1 + 0.12 * Math.abs(Math.sin(8 * t.nachher)));
          } else {
            tf.material.opacity = 1 - 0.6 * k;
          }
        });
      }
    }
    for (const t of this.tore.filter((x) => this.s > x.s + 40)) {
      for (const w of t.weg) w.dispose();
    }
    this.tore = this.tore.filter((x) => this.s <= x.s + 40);

    for (const w of this.wellen) {
      w.alter += dt;
      const p = w.alter / 0.55;
      w.mesh.scale.setScalar(1 + 7 * p);
      w.mesh.material.opacity = 0.55 * Math.max(0, 1 - p);
      w.mesh.lookAt(this.kamera.position);
    }
    for (const w of this.wellen.filter((x) => x.alter > 0.55)) {
      this.szene.remove(w.mesh);
      w.mesh.material.dispose();
    }
    this.wellen = this.wellen.filter((x) => x.alter <= 0.55);

    if (this.dreh > 0) this.dreh = Math.max(0, this.dreh - dt / 0.9);
    if (this.phase === 'aus' && this.leben <= 0 && this.dreh === 0 && this.v > 3) this.dreh = 1;
    this.wackeln = Math.max(0, this.wackeln - 1.5 * dt);

    const istMoto = this.fz.art === 'motorrad';
    const grundY = str.hoehe(this.s);
    const fzP = str.punkt(this.s, this.d, this.hilfP, grundY + this.hoch);
    const dir = str.richtung(this.s);
    const fz = this.fz;

    this.huelle.position.set(fzP.x, fzP.y, fzP.z);
    this.huelle.rotation.order = 'YXZ';
    const roll = istMoto ? -(0.42 * this.lenkung) : 0.06 * this.lenkung;
    let pitch = Math.atan(str.steigung(this.s));
    if (this.luft) pitch = 0.6 * Math.atan(this.vy / Math.max(this.v, 8)) + 0.3 * pitch;
    else if (this.aufRampe) pitch += Math.atan(this.aufRampe.hoehe / this.aufRampe.laenge);
    this.huelle.rotation.set(pitch, -(dir + this.lenkung * (this.luft ? 0.06 : 0.22)), this.luft ? 0.4 * roll : roll);

    this.trickGruppe.rotation.order = 'YXZ';
    const drehW = this.dreh > 0 ? smooth(1 - this.dreh) * TAU : 0;
    const wheelie = istMoto && !this.luft ? 0.2 * this.boostStufe : 0;
    this.trickGruppe.position.y = 1.4 + 1.6 * wheelie;

    const stilProg = this.stil ? Math.min(1, this.stil.zeit / this.stil.art.dauer) : 0;
    const stilId = this.stil?.art.id ?? '';
    const fassRolle = stilId === 'rolle' ? smooth(stilProg) * TAU : 0;
    const heliSpin = stilId === 'heli' ? smooth(stilProg) * TAU * 2 : 0;
    this.trickGruppe.rotation.set(this.flip + wheelie, this.spin + heliSpin + drehW, fassRolle);

    this.quetsch = Math.max(0, this.quetsch - 1.6 * dt);
    this.trickGruppe.scale.set(1 + 0.35 * this.quetsch, 1 - 0.55 * this.quetsch, 1 + 0.35 * this.quetsch);

    const stilBlend = Math.min(1, 1.7 * Math.sin(Math.PI * stilProg));
    const zielPose = { dy: 0, dz: 0, rx: 0, rz: 0 };
    if (stilId === 'superman') {
      Object.assign(zielPose, { dy: 0.6 * stilBlend, dz: 0.8 * stilBlend, rx: -1 * stilBlend });
    } else if (stilId === 'handstand') {
      Object.assign(zielPose, { dy: 1.6 * stilBlend, rx: Math.PI * stilBlend });
    } else if (stilId === 'freihaendig') {
      Object.assign(zielPose, {
        dy: 0.55 * stilBlend,
        rx: 0.6 * stilBlend,
        rz: 0.3 * Math.sin(22 * this.zeit) * stilBlend,
      });
    }
    const poseLerp = 1 - Math.exp(-22 * dt);
    this.pose.dy += (zielPose.dy - this.pose.dy) * poseLerp;
    this.pose.dz += (zielPose.dz - this.pose.dz) * poseLerp;
    this.pose.rx += (zielPose.rx - this.pose.rx) * poseLerp;
    this.pose.rz += (zielPose.rz - this.pose.rz) * poseLerp;
    fz.fahrer.position.set(
      this.fahrerBasis.x,
      this.fahrerBasis.y + this.pose.dy,
      this.fahrerBasis.z + this.pose.dz
    );
    fz.fahrer.rotation.set(this.pose.rx, 0, this.pose.rz);

    const wackelAmp = abseits ? 0.05 : this.luft ? 0 : 0.008;
    fz.aufbau.position.y = Math.sin(38 * this.zeit) * wackelAmp * Math.min(1, this.v / 20);
    fz.aufbau.rotation.z = istMoto ? 0 : -(0.05 * this.lenkung);
    for (const lr of fz.lenkraeder) lr.rotation.y = -this.lenkung * (istMoto ? 0.2 : 0.5);
    for (const dr of fz.drehraeder) dr.teil.rotation.x -= (this.v * dt) / (1.55 * dr.radius);
    if (fz.lenkrad) {
      if (istMoto) fz.lenkrad.rotation.y = -(0.2 * this.lenkung);
      else fz.lenkrad.rotation.z = -(1.4 * this.lenkung);
    }

    const flSkala = this.boostStufe > 0.04 ? 0.6 + 1.5 * this.boostStufe : 0.001;
    for (const fl of fz.flammen) fl.scale.set(flSkala, flSkala * (0.8 + 0.5 * Math.random()), flSkala);

    fz.schild.visible = this.schild;
    if (this.schild) {
      fz.schild.scale.setScalar(1 + 0.04 * Math.sin(5 * this.zeit));
      fz.schild.material.opacity = 0.18 + 0.05 * Math.sin(7 * this.zeit);
    }

    if (this.schleife) {
      const sch = this.schleife;
      const lDir = str.richtung(sch.L.s);
      const lP = str.punkt(sch.L.s, this.d, this.hilfP);
      this.huelle.position.set(
        lP.x + Math.sin(lDir) * sch.L.r * Math.sin(sch.a),
        lP.y + sch.L.r * (1 - Math.cos(sch.a)),
        lP.z - Math.cos(lDir) * sch.L.r * Math.sin(sch.a)
      );
      this.huelle.rotation.set(sch.a, -lDir, 0);
    }

    this.schattenGruppe.visible = !this.schleife;
    const schattenY = boden.r && !this.luft ? this.hoch : this.luft ? Math.max(0, boden.h) : 0;
    str.punkt(this.s, this.d, this.hilfP, grundY + schattenY + 0.05);
    this.schattenGruppe.position.set(this.hilfP.x, this.hilfP.y, this.hilfP.z);
    this.schattenGruppe.rotation.set(0, -dir, 0);
    const flugH = Math.max(0, this.hoch - schattenY);
    this.schattenGruppe.scale.setScalar(1 / (1 + 0.12 * flugH));
    fz.schatten.material.opacity = Math.max(0.2, 1 - 0.12 * flugH) * (this.sonne.castShadow ? 0.5 : 1);

    if (this.boostStufe > 0.05) {
      const c1 = new THREE.Color('#7fd8ff');
      const c2 = new THREE.Color('#ffb347');
      for (const aus of fz.auspuffe) {
        this.v3.copy(aus);
        fz.aufbau.localToWorld(this.v3);
        this.v3b.set(Math.sin(dir), 0, -Math.cos(dir));
        for (let i = 0; i < 2; i++) {
          this.funken.spawn(
            this.v3,
            -8 * this.v3b.x + (Math.random() - 0.5) * 2,
            2 * Math.random(),
            -8 * this.v3b.z + (Math.random() - 0.5) * 2,
            Math.random() < 0.5 ? c1 : c2,
            0.6 + 0.5 * this.boostStufe,
            0.35
          );
        }
      }
    }

    if (abseits && this.v > 5 && Math.random() < 0.7) {
      const col = new THREE.Color(Math.random() < 0.5 ? '#5a9a3a' : '#8a6a3a');
      str.punkt(this.s - 1.5, this.d + (Math.random() - 0.5) * 2, this.hilfP);
      this.konfetti.spawn(
        this.hilfP.x,
        this.hilfP.y + 0.3,
        this.hilfP.z,
        (Math.random() - 0.5) * 4,
        3 + 3 * Math.random(),
        (Math.random() - 0.5) * 4,
        col,
        0.6,
        12
      );
      this.wackeln = Math.max(this.wackeln, 0.15);
    }

    this.funken.update(dt);
    this.konfetti.update(dt);

    const luftD = this.luft ? Math.min(3.5, 0.45 * this.hoch) : 0;
    this.kamD += (0.72 * this.d + luftD - this.kamD) * (1 - Math.exp(-4 * dt));
    const kamAbst =
      7.6 + 1.4 * this.boostStufe + (this.luft ? 1.5 + Math.min(4, 0.45 * this.hoch) : 0) + 0.03 * Math.max(0, this.v - 30);
    const kamP = str.punkt(this.s - kamAbst, this.kamD, { x: 0, y: 0, z: 0 });
    const zielKamH = Math.max(str.hoehe(this.s - kamAbst), grundY - 0.5) + 4.1 + 0.6 * this.hoch;
    this.kamH += (zielKamH - this.kamH) * (1 - Math.exp(-8 * dt));
    if (this.erstesBild) {
      this.kamH = zielKamH;
      this.kamD = 0.72 * this.d;
      this.erstesBild = false;
    }

    const lookP = str.punkt(this.s + 12, 0.85 * this.d, { x: 0, y: 0, z: 0 });
    lookP.y = str.hoehe(this.s + 12) + 1.3 + 0.65 * this.hoch;
    if (this.schleife) {
      lookP.x = this.huelle.position.x;
      lookP.y = this.huelle.position.y + 1;
      lookP.z = this.huelle.position.z;
    }

    const wAmp = 0.35 * this.wackeln;
    let kx = kamP.x + (Math.random() - 0.5) * wAmp;
    let ky = this.kamH + (Math.random() - 0.5) * wAmp;
    let kz = kamP.z + (Math.random() - 0.5) * wAmp;

    if (this.schleife) {
      const sch = this.schleife;
      const lDir = str.richtung(sch.L.s);
      const mitte = str.punkt(sch.L.s, (sch.L.dEin + sch.L.dAus) / 2, { x: 0, y: 0, z: 0 });
      const seite = Math.sign(sch.L.dAus - sch.L.dEin) || 1;
      const blend = smooth(Math.min(sch.a, TAU - sch.a) / 0.9);
      const tx = mitte.x + 24 * Math.cos(lDir) * seite - 3 * Math.sin(lDir);
      const ty = mitte.y + sch.L.r + 3;
      const tz = mitte.z + 24 * Math.sin(lDir) * seite + 3 * Math.cos(lDir);
      kx += (tx - kx) * blend;
      ky += (ty - ky) * blend;
      kz += (tz - kz) * blend;
    }

    if (this.phase === 'countdown' || this.zeit < 3.4) {
      const istRennen = this.modus === 'rennen';
      const startP = istRennen
        ? str.punkt(this.s - 20, this.d, { x: 0, y: 0, z: 0 })
        : str.punkt(this.s + 7, this.d + 4, { x: 0, y: 0, z: 0 });
      const startH = istRennen ? 11 : 1.6;
      const blend = smooth((this.zeit - 0.4) / 3);
      kx = startP.x + (kx - startP.x) * blend;
      ky = startP.y + startH + (ky - startP.y - startH) * blend;
      kz = startP.z + (kz - startP.z) * blend;
      const lookBlend = istRennen ? 0 : 1 - blend;
      lookP.x += (fzP.x - lookP.x) * lookBlend;
      lookP.y += (fzP.y + 1.6 - lookP.y) * lookBlend;
      lookP.z += (fzP.z - lookP.z) * lookBlend;
    }

    this.kamera.position.set(kx, ky, kz);
    this.kamera.lookAt(lookP.x, lookP.y, lookP.z);

    const zielFov = Math.min(90, 66 + 14 * this.boostStufe + 0.28 * Math.max(0, this.v - 20));
    this.fov += (zielFov - this.fov) * (1 - Math.exp(-6 * dt));
    const zielTempo = this.vorschau ? 0 : Math.min(1, 0.9 * this.boostStufe + 0.025 * Math.max(0, this.v - 34));
    this.tempo += (zielTempo - this.tempo) * (1 - Math.exp(-5 * dt));
    this.farbPass.uniforms.uTempo.value = this.tempo;

    const hochformat = Math.max(1, 1.2 / this.kamera.aspect);
    this.kamera.fov = (2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) * hochformat) * 180) / Math.PI;
    this.kamera.updateProjectionMatrix();

    this.funken.material.uniforms.uSkala.value =
      (this.renderer.domElement.height || 600) / (2 * Math.tan((this.kamera.fov * Math.PI) / 360));
    this.ferne.position.set(this.kamera.position.x, 0, this.kamera.position.z);
    this.wolken.rotation.y = 0.004 * this.zeit;
    windUniform.value = this.zeit;
    this.sonne.position.set(fzP.x - 60, fzP.y + 120, fzP.z + 40);
    this.sonne.target.position.set(fzP.x, fzP.y, fzP.z);
    this.pflegeAbschnitte();

    if (this.vorschau) return;

    this.klang?.motor(this.v * this.zf, this.boostStufe, this.phase !== 'countdown' || this.zeit > 2.5, this.luft);

    const tor = this.tor;
    const sekunden = tor ? Math.max(0, (tor.s - this.s) / Math.max(1, this.v)) : null;
    if (sekunden !== null && sekunden < 3) {
      const tick = Math.ceil(sekunden);
      if (tick < this.letzterTick) {
        this.letzterTick = tick;
        this.klang?.tick();
      }
    }

    const projBasis = this.luft || this.schleife ? this.schattenGruppe.position : this.huelle.position;
    this.v3.set(projBasis.x, projBasis.y + 4.6, projBasis.z).project(this.kamera);
    const fDir = str.richtung(this.s);
    this.v3b
      .set(this.huelle.position.x - 2.4 * Math.sin(fDir), this.huelle.position.y + 1.3, this.huelle.position.z + 2.4 * Math.cos(fDir))
      .project(this.kamera);

    const spur =
      tor && Math.abs(this.d) < 8.6
        ? Math.max(0, Math.min(tor.spuren.length - 1, Math.floor((this.d + 8) / (16 / tor.spuren.length))))
        : null;

    this.ereignisse.bild?.({
      kmh: Math.round(3.6 * this.v),
      rest: tor ? Math.max(0, Math.min(1, (tor.s - this.s) / (tor.s - tor.sStart))) : null,
      sekunden,
      boost: this.boostStufe,
      luft: this.luft,
      spur,
      restMeter: this.modus === 'rennen' ? Math.max(0, this.zielS - this.s) : null,
      x: ((this.v3.x + 1) / 2) * this.behaelter.clientWidth,
      y: ((1 - this.v3.y) / 2) * this.behaelter.clientHeight,
      hx: ((this.v3b.x + 1) / 2) * this.behaelter.clientWidth,
      hy: ((1 - this.v3b.y) / 2) * this.behaelter.clientHeight,
    });
  }

  zerstoere(): void {
    this.beendet = true;
    this.renderer.setAnimationLoop(null);
    this.beobachter.disconnect();
    if (!this.vorschau) this.klang?.stopp();
    this.renderer.domElement.remove();
    if (!this.warm) {
      this.raeumeAuf();
      return;
    }
    const timeout = new Promise<void>((res) => window.setTimeout(res, 6000));
    const clean = () => this.raeumeAuf();
    Promise.race([this.warm, timeout]).then(clean, clean);
  }

  private raeumeAuf(): void {
    for (const t of this.tore) for (const w of t.weg) w.dispose();
    for (const p of this.probe) p.dispose();
    this.szene.traverse((obj) => {
      if (obj.userData.geteilt) {
        if (obj instanceof THREE.BatchedMesh) obj.dispose();
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      } else if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          for (const v of Object.values(m)) {
            if (v instanceof THREE.Texture) v.dispose();
          }
          m.dispose();
        }
      }
    });
    this.szene.environment?.dispose();
    this.komponist.dispose();
    this.renderer.dispose();
  }
}
