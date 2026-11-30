import * as THREE from 'three';
import type { NaturModell } from './types';

export function faerbeGeometrie(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex);
  const count = nonIdx.attributes.position.count;
  const arr = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) {
    arr[3 * i] = c.r;
    arr[3 * i + 1] = c.g;
    arr[3 * i + 2] = c.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  nonIdx.deleteAttribute('uv');
  return nonIdx;
}

export class PartikelFeld {
  readonly punkte: THREE.Points;
  readonly material: THREE.ShaderMaterial;
  private readonly n: number;
  private readonly pos: Float32Array;
  private readonly farbe: Float32Array;
  private readonly groesse: Float32Array;
  private readonly alpha: Float32Array;
  private readonly vel: Float32Array;
  private readonly leben: Float32Array;
  private readonly dauer: Float32Array;
  private readonly start: Float32Array;
  private readonly schwer: Float32Array;
  private frei = 0;

  constructor(n: number, tex: THREE.Texture) {
    this.n = n;
    this.pos = new Float32Array(3 * n);
    this.farbe = new Float32Array(3 * n);
    this.groesse = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.vel = new Float32Array(3 * n);
    this.leben = new Float32Array(n);
    this.dauer = new Float32Array(n);
    this.start = new Float32Array(n);
    this.schwer = new Float32Array(n);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('farbe', new THREE.BufferAttribute(this.farbe, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('groesse', new THREE.BufferAttribute(this.groesse, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uSkala: { value: 500 },
        uTex: { value: tex },
      },
      vertexShader: `
        attribute vec3 farbe;
        attribute float groesse;
        attribute float alpha;
        uniform float uSkala;
        varying vec3 vFarbe;
        varying float vAlpha;
        void main() {
          vFarbe = farbe;
          vAlpha = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = min(groesse * uSkala / max(0.5, -mv.z), uSkala * 0.16);
          vAlpha *= smoothstep(1.2, 4.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vFarbe;
        varying float vAlpha;
        void main() {
          float a = texture2D(uTex, gl_PointCoord).a * vAlpha;
          gl_FragColor = vec4(vFarbe * 1.05, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.punkte = new THREE.Points(geo, this.material);
    this.punkte.frustumCulled = false;
  }

  spawn(
    pos: THREE.Vector3,
    vx: number,
    vy: number,
    vz: number,
    col: THREE.Color,
    groesse: number,
    dauer: number,
    schwer = 0
  ): void {
    const i = this.frei;
    this.frei = (this.frei + 1) % this.n;
    this.pos[3 * i] = pos.x;
    this.pos[3 * i + 1] = pos.y;
    this.pos[3 * i + 2] = pos.z;
    this.vel[3 * i] = vx;
    this.vel[3 * i + 1] = vy;
    this.vel[3 * i + 2] = vz;
    this.farbe[3 * i] = col.r;
    this.farbe[3 * i + 1] = col.g;
    this.farbe[3 * i + 2] = col.b;
    this.start[i] = groesse;
    this.leben[i] = dauer;
    this.dauer[i] = dauer;
    this.schwer[i] = schwer;
  }

  update(dt: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.leben[i] <= 0) {
        if (this.alpha[i] !== 0) {
          this.alpha[i] = 0;
          this.groesse[i] = 0;
        }
        continue;
      }
      this.leben[i] -= dt;
      this.vel[3 * i + 1] -= this.schwer[i] * dt;
      this.pos[3 * i] += this.vel[3 * i] * dt;
      this.pos[3 * i + 1] += this.vel[3 * i + 1] * dt;
      this.pos[3 * i + 2] += this.vel[3 * i + 2] * dt;
      const ratio = Math.max(0, this.leben[i] / this.dauer[i]);
      this.alpha[i] = ratio;
      this.groesse[i] = this.start[i] * (0.4 + 0.6 * ratio);
    }
    const geo = this.punkte.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.farbe.needsUpdate = true;
    geo.attributes.groesse.needsUpdate = true;
    geo.attributes.alpha.needsUpdate = true;
  }
}

export class KonfettiFeld {
  readonly mesh: THREE.InstancedMesh;
  private readonly n: number;
  private readonly p: Float32Array;
  private readonly v: Float32Array;
  private readonly r: Float32Array;
  private readonly w: Float32Array;
  private readonly leben: Float32Array;
  private readonly schwer: Float32Array;
  private readonly aktiv: Uint8Array;
  private frei = 0;
  private readonly hilf = new THREE.Object3D();

  constructor(n: number) {
    this.n = n;
    this.p = new Float32Array(3 * n);
    this.v = new Float32Array(3 * n);
    this.r = new Float32Array(3 * n);
    this.w = new Float32Array(3 * n);
    this.leben = new Float32Array(n);
    this.schwer = new Float32Array(n);
    this.aktiv = new Uint8Array(n);
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.36, 0.22),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }),
      n
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, zero);
      this.mesh.setColorAt(i, white);
    }
  }

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    col: THREE.Color,
    dauer: number,
    schwer = 9
  ): void {
    const i = this.frei;
    this.frei = (this.frei + 1) % this.n;
    this.p.set([x, y, z], 3 * i);
    this.v.set([vx, vy, vz], 3 * i);
    this.r.set([6 * Math.random(), 6 * Math.random(), 6 * Math.random()], 3 * i);
    this.w.set([(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14], 3 * i);
    this.leben[i] = dauer;
    this.schwer[i] = schwer;
    this.aktiv[i] = 1;
    this.mesh.setColorAt(i, col);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.n; i++) {
      if (!this.aktiv[i]) continue;
      dirty = true;
      this.leben[i] -= dt;
      const obj = this.hilf;
      if (this.leben[i] <= 0) {
        this.aktiv[i] = 0;
        obj.scale.setScalar(0);
      } else {
        const idx = 3 * i;
        this.v[idx + 1] -= this.schwer[i] * dt;
        const drag = Math.exp(-1.4 * dt);
        this.v[idx] *= drag;
        this.v[idx + 2] *= drag;
        this.p[idx] += this.v[idx] * dt;
        this.p[idx + 1] += this.v[idx + 1] * dt;
        this.p[idx + 2] += this.v[idx + 2] * dt;
        this.r[idx] += this.w[idx] * dt;
        this.r[idx + 1] += this.w[idx + 1] * dt;
        this.r[idx + 2] += this.w[idx + 2] * dt;
        obj.position.set(this.p[idx], this.p[idx + 1], this.p[idx + 2]);
        obj.rotation.set(this.r[idx], this.r[idx + 1], this.r[idx + 2]);
        obj.scale.setScalar(Math.min(1, this.leben[i] / 0.35));
      }
      obj.updateMatrix();
      this.mesh.setMatrixAt(i, obj.matrix);
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class InstanzDeko {
  readonly mesh: THREE.InstancedMesh;
  private readonly n: number;
  private frei = 0;
  private readonly hilf = new THREE.Object3D();
  private readonly farbe = new THREE.Color();

  constructor(geo: THREE.BufferGeometry, n: number, doubleSide = false) {
    this.n = n;
    this.mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      }),
      n
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, zero);
      this.mesh.setColorAt(i, this.farbe.setRGB(1, 1, 1));
    }
  }

  setze(
    x: number,
    y: number,
    z: number,
    skala: number,
    tint: number,
    col?: THREE.Color,
    tintRgb: [number, number, number] = [1, 1, 1]
  ): void {
    const i = this.frei;
    this.frei = (this.frei + 1) % this.n;
    const obj = this.hilf;
    obj.position.set(x, y, z);
    obj.rotation.set(0, Math.random() * Math.PI * 2, 0);
    obj.scale.set(skala, skala * (0.85 + 0.35 * Math.random()), skala);
    obj.updateMatrix();
    this.mesh.count = Math.max(this.mesh.count, i + 1);
    this.mesh.setMatrixAt(i, obj.matrix);
    this.mesh.setColorAt(
      i,
      col ??
        this.farbe.setRGB(
          (0.85 + 0.25 * tint) * tintRgb[0],
          (0.9 + 0.2 * tint) * tintRgb[1],
          (0.8 + 0.15 * tint) * tintRgb[2]
        )
    );
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export interface BatchEintrag {
  mesh: THREE.BatchedMesh;
  geometrien: Map<THREE.BufferGeometry, number>;
}

export class NaturStreu {
  private readonly n: number;
  private readonly ids: Array<{ mesh: THREE.BatchedMesh; ids: number[] }>;
  private frei = 0;
  private readonly hilf = new THREE.Object3D();
  private readonly farbe = new THREE.Color();

  constructor(modell: NaturModell, n: number, batches: Map<THREE.Material, BatchEintrag>) {
    this.n = n;
    this.ids = modell.teile.map((teil) => {
      const batch = batches.get(teil.material)!;
      const geoId = batch.geometrien.get(teil.geometrie)!;
      const list: number[] = [];
      for (let i = 0; i < n; i++) {
        const instId = batch.mesh.addInstance(geoId);
        batch.mesh.setColorAt(instId, this.farbe.setRGB(1, 1, 1));
        batch.mesh.setVisibleAt(instId, false);
        list.push(instId);
      }
      return { mesh: batch.mesh, ids: list };
    });
  }

  setze(
    x: number,
    y: number,
    z: number,
    rotY: number,
    skala: number,
    tint: number,
    tintRgb: [number, number, number] = [1, 1, 1]
  ): void {
    const i = this.frei;
    this.frei = (this.frei + 1) % this.n;
    const obj = this.hilf;
    obj.position.set(x, y, z);
    obj.rotation.set(0, rotY, 0);
    obj.scale.setScalar(skala);
    obj.updateMatrix();
    this.farbe.setRGB(
      (0.88 + 0.2 * tint) * tintRgb[0],
      (0.92 + 0.14 * tint) * tintRgb[1],
      (0.86 + 0.12 * tint) * tintRgb[2]
    );
    for (const part of this.ids) {
      const id = part.ids[i];
      part.mesh.setMatrixAt(id, obj.matrix);
      part.mesh.setColorAt(id, this.farbe);
      part.mesh.setVisibleAt(id, true);
    }
  }
}
