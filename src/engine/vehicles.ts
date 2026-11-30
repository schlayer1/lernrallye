import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FahrzeugArt } from './types';

export interface DrehRad {
  teil: THREE.Group;
  radius: number;
}

export interface FahrzeugModell {
  art: FahrzeugArt;
  gruppe: THREE.Group;
  aufbau: THREE.Group;
  lenkraeder: THREE.Group[];
  drehraeder: DrehRad[];
  flammen: THREE.Mesh[];
  auspuffe: THREE.Vector3[];
  schild: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  lenkrad: THREE.Group | THREE.Mesh;
  fahrer: THREE.Group;
  schatten: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
}

export interface FahrzeugFarben {
  lack?: number;
  anzug?: number;
}

function stdMat(color: number, roughness = 0.4, metalness = 0.1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function lackMat(color: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    metalness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
}

function baueSchatten(tex: THREE.Texture, breite: number, laenge: number) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(breite, laenge),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

function gruppiereTeile(parent: THREE.Group, teile: THREE.Mesh[], pivot: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pivot);
  for (const t of teile) {
    t.position.sub(pivot);
    g.add(t);
  }
  parent.add(g);
  return g;
}

function baueSchild(radius: number, y: number) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 20),
    new THREE.MeshBasicMaterial({
      color: 5231103,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  m.position.y = y;
  m.visible = false;
  return m;
}

function flammenMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 1.15, 0.25),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function baueMotorrad(schattenTex: THREE.Texture, farben?: FahrzeugFarben): FahrzeugModell {
  const lack = lackMat(farben?.lack ?? 2060256);
  const heck = lackMat(0xffffff);
  const akzent = stdMat(0xff3b6b, 0.3, 0.2);
  const dunkel = stdMat(2303534, 0.55, 0.3);
  const chrom = stdMat(0xe8ecf2, 0.15, 0.95);
  const reifen = stdMat(1579036, 0.92, 0);
  const anzug = stdMat(1382172, 0.7, 0.05);
  const helm = stdMat(farben?.anzug ?? 0xffc531, 0.25, 0.2);
  const visier = stdMat(858922, 0.05, 0.6);
  const scheibe = new THREE.MeshStandardMaterial({
    color: 0x9fd8ff,
    roughness: 0.05,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
  });

  const gruppe = new THREE.Group();
  const aufbau = new THREE.Group();
  gruppe.add(aufbau);
  const fahrerTeile: THREE.Mesh[] = [];

  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), lack);
  tank.scale.set(0.95, 0.75, 1.5);
  tank.position.set(0, 0.98, -0.12);
  aufbau.add(tank);

  const front = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 14, 0, 2 * Math.PI, 0, 0.62 * Math.PI),
    lack
  );
  front.scale.set(0.9, 1.1, 1.35);
  front.rotation.x = -1.25;
  front.position.set(0, 0.92, -0.58);
  aufbau.add(front);

  const scheinwerfer = new THREE.Mesh(
    new THREE.CircleGeometry(0.1, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff6c9, toneMapped: false })
  );
  scheinwerfer.position.set(0, 0.92, -0.97);
  scheinwerfer.rotation.y = Math.PI;
  aufbau.add(scheinwerfer);

  const wind = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), scheibe);
  wind.position.set(0, 1.2, -0.66);
  wind.rotation.x = -0.75;
  aufbau.add(wind);

  for (const s of [-1, 1]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.7), akzent);
    fl.position.set(0.24 * s, 0.78, -0.28);
    fl.rotation.x = 0.18;
    aufbau.add(fl);
  }

  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.55), dunkel);
  motor.position.set(0, 0.56, 0.02);
  aufbau.add(motor);

  const zyl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.44, 16), chrom);
  zyl.rotation.z = Math.PI / 2;
  zyl.position.set(0, 0.5, -0.12);
  aufbau.add(zyl);

  const sitz = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.55), dunkel);
  sitz.position.set(0, 0.98, 0.36);
  sitz.rotation.x = -0.1;
  aufbau.add(sitz);

  const heckTeil = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 4), heck);
  heckTeil.rotation.set(Math.PI / 2 - 0.15, Math.PI / 4, 0);
  heckTeil.scale.set(1, 1, 0.6);
  heckTeil.position.set(0, 1.04, 0.78);
  aufbau.add(heckTeil);

  const ruecklicht = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.06, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false })
  );
  ruecklicht.position.set(0, 1.05, 1.08);
  aufbau.add(ruecklicht);

  const schwinge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.78), chrom);
  schwinge.position.set(0.12, 0.42, 0.45);
  schwinge.rotation.x = 0.1;
  aufbau.add(schwinge);

  const flammen: THREE.Mesh[] = [];
  const auspuffe: THREE.Vector3[] = [];
  const flMat = flammenMaterial();

  for (const s of [-1, 1]) {
    const rohr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 14), chrom);
    rohr.rotation.x = Math.PI / 2 - 0.35;
    rohr.position.set(0.2 * s, 0.72, 0.82);
    aufbau.add(rohr);

    const flamme = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 12, 1, true), flMat);
    flamme.geometry.translate(0, 0.35, 0);
    flamme.rotation.x = Math.PI / 2 - 0.35;
    flamme.position.set(0.2 * s, 0.82, 1.1);
    flamme.scale.setScalar(0.001);
    aufbau.add(flamme);
    flammen.push(flamme);
    auspuffe.push(new THREE.Vector3(0.2 * s, 0.82, 1.12));
  }

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 12), anzug);
  torso.position.set(0, 1.32, 0.12);
  torso.rotation.x = -1;
  fahrerTeile.push(torso);

  const weste = new THREE.Mesh(new THREE.CapsuleGeometry(0.205, 0.2, 6, 12), lack);
  weste.position.copy(torso.position);
  weste.rotation.copy(torso.rotation);
  weste.scale.set(1.01, 0.6, 0.6);
  fahrerTeile.push(weste);

  const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 16), helm);
  kopf.position.set(0, 1.58, -0.24);
  fahrerTeile.push(kopf);

  const visierMesh = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.215,
      22,
      12,
      1.22 * Math.PI,
      0.56 * Math.PI,
      0.32 * Math.PI,
      0.3 * Math.PI
    ),
    visier
  );
  visierMesh.position.copy(kopf.position);
  fahrerTeile.push(visierMesh);

  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 4, 10), anzug);
    arm.position.set(0.2 * s, 1.3, -0.28);
    arm.rotation.set(1, 0, 0.18 * s);
    fahrerTeile.push(arm);

    const bein = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.44, 4, 10), anzug);
    bein.position.set(0.22 * s, 0.9, 0.28);
    bein.rotation.set(-0.6, 0, 0);
    fahrerTeile.push(bein);

    const schuh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.24), dunkel);
    schuh.position.set(0.24 * s, 0.62, 0.1);
    fahrerTeile.push(schuh);
  }

  const fahrer = gruppiereTeile(aufbau, fahrerTeile, new THREE.Vector3(0, 1, 0.25));
  const lenkraeder: THREE.Group[] = [];
  const drehraeder: DrehRad[] = [];

  const lenkrad = new THREE.Group();
  lenkrad.position.set(0, 1.05, -0.62);
  lenkrad.rotation.x = -0.32;
  aufbau.add(lenkrad);

  const stange = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.66, 8), dunkel);
  stange.rotation.z = Math.PI / 2;
  stange.position.set(0, 0.06, 0.12);
  lenkrad.add(stange);

  for (const s of [-1, 1]) {
    const gabel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 10), chrom);
    gabel.position.set(0.11 * s, -0.36, 0);
    lenkrad.add(gabel);
  }

  for (const [zPos, istVorne] of [
    [-0.78, true],
    [0.78, false],
  ] as const) {
    const radDreh = new THREE.Group();
    const mantel = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.08, 12, 30), reifen);
    mantel.rotation.y = Math.PI / 2;
    radDreh.add(mantel);

    const felge = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 6), chrom);
    felge.rotation.z = Math.PI / 2;
    radDreh.add(felge);

    const nabe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), akzent);
    nabe.rotation.z = Math.PI / 2;
    radDreh.add(nabe);

    const radHalter = new THREE.Group();
    radHalter.position.set(0, 0.36, zPos);
    radHalter.add(radDreh);
    gruppe.add(radHalter);
    if (istVorne) lenkraeder.push(radHalter);
    drehraeder.push({ teil: radDreh, radius: 0.36 });
  }

  const schild = baueSchild(1.45, 0.95);
  gruppe.add(schild);
  gruppe.scale.setScalar(1.55);

  return {
    art: 'motorrad',
    gruppe,
    aufbau,
    lenkraeder,
    drehraeder,
    flammen,
    auspuffe,
    schild,
    lenkrad,
    fahrer,
    schatten: baueSchatten(schattenTex, 2.2, 5.4),
  };
}

function baueKart(schattenTex: THREE.Texture, farben?: FahrzeugFarben): FahrzeugModell {
  const lack = lackMat(farben?.lack ?? 0xe8332f);
  const gelb = lackMat(0xffc531);
  const dunkel = stdMat(2501171, 0.55, 0.2);
  const chrom = stdMat(0xe8ecf2, 0.15, 0.95);
  const reifen = stdMat(1579036, 0.92, 0);
  const weiss = stdMat(0xf7f7f7, 0.3, 0.05);
  const anzug = stdMat(farben?.anzug ?? 2060256, 0.6, 0);
  const visier = stdMat(858922, 0.05, 0.6);

  const gruppe = new THREE.Group();
  const aufbau = new THREE.Group();
  gruppe.add(aufbau);
  const fahrerTeile: THREE.Mesh[] = [];

  const form = new THREE.Shape();
  form.moveTo(-0.62, -1.15);
  form.lineTo(0.62, -1.15);
  form.lineTo(0.7, 0.15);
  form.lineTo(0.4, 1.22);
  form.lineTo(-0.4, 1.22);
  form.lineTo(-0.7, 0.15);
  form.closePath();

  const chasGeo = new THREE.ExtrudeGeometry(form, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSize: 0.09,
    bevelThickness: 0.09,
    bevelSegments: 4,
    curveSegments: 6,
  });
  chasGeo.rotateX(-Math.PI / 2);
  const chassis = new THREE.Mesh(chasGeo, lack);
  chassis.position.y = 0.2;
  aufbau.add(chassis);

  const bumper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 1, 6, 12), weiss);
  bumper.rotation.z = Math.PI / 2;
  bumper.position.set(0, 0.3, -1.38);
  aufbau.add(bumper);

  const haube = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 20, 12, 0, 2 * Math.PI, 0, Math.PI / 2),
    gelb
  );
  haube.scale.set(1, 0.55, 1.5);
  haube.position.set(0, 0.5, -0.78);
  aufbau.add(haube);

  for (const s of [-1, 1]) {
    const seite = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.85, 6, 12), gelb);
    seite.rotation.x = Math.PI / 2;
    seite.position.set(0.74 * s, 0.36, 0.12);
    aufbau.add(seite);
  }

  const lehne = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.7, 0.16), dunkel);
  lehne.position.set(0, 0.85, 0.52);
  lehne.rotation.x = -0.25;
  aufbau.add(lehne);

  const heckBlock = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.38, 0.45), dunkel);
  heckBlock.position.set(0, 0.55, 0.95);
  aufbau.add(heckBlock);

  const flammen: THREE.Mesh[] = [];
  const auspuffe: THREE.Vector3[] = [];
  const flMat = flammenMaterial();

  for (const s of [-1, 1]) {
    const rohr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 14), chrom);
    rohr.rotation.x = Math.PI / 2 - 0.25;
    rohr.position.set(0.24 * s, 0.66, 1.28);
    aufbau.add(rohr);

    const flamme = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.8, 12, 1, true), flMat);
    flamme.geometry.translate(0, 0.4, 0);
    flamme.rotation.x = Math.PI / 2 - 0.25;
    flamme.position.set(0.24 * s, 0.71, 1.48);
    flamme.scale.setScalar(0.001);
    aufbau.add(flamme);
    flammen.push(flamme);
    auspuffe.push(new THREE.Vector3(0.24 * s, 0.72, 1.5));
  }

  const flügel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.38), lack);
  flügel.position.set(0, 1.08, 1.22);
  flügel.rotation.x = 0.12;
  aufbau.add(flügel);

  for (const s of [-1, 1]) {
    const seite = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.44), gelb);
    seite.position.set(0.75 * s, 1.08, 1.22);
    aufbau.add(seite);
    const stuetze = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), dunkel);
    stuetze.position.set(0.3 * s, 0.83, 1.18);
    aufbau.add(stuetze);
  }

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.32, 6, 14), anzug);
  torso.position.set(0, 1.02, 0.3);
  torso.rotation.x = -0.2;
  fahrerTeile.push(torso);

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), weiss);
  helm.position.set(0, 1.55, 0.24);
  fahrerTeile.push(helm);

  const kamm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32), lack);
  kamm.rotation.y = Math.PI / 2;
  kamm.position.copy(helm.position);
  fahrerTeile.push(kamm);

  const visierMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.305, 24, 12, 1.2 * Math.PI, 0.6 * Math.PI, 0.3 * Math.PI, 0.32 * Math.PI),
    visier
  );
  visierMesh.position.copy(helm.position);
  fahrerTeile.push(visierMesh);

  const lenkrad = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 24), dunkel);
  lenkrad.position.set(0, 0.98, -0.28);
  lenkrad.rotation.x = -0.9;
  aufbau.add(lenkrad);

  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 4, 10), anzug);
    arm.position.set(0.2 * s, 1.08, 0);
    arm.rotation.set(1.2, 0, -0.25 * s);
    fahrerTeile.push(arm);
  }

  const fahrer = gruppiereTeile(aufbau, fahrerTeile, new THREE.Vector3(0, 0.95, 0.35));
  const lenkraeder: THREE.Group[] = [];
  const drehraeder: DrehRad[] = [];

  for (const [x, z, r, w, vorne] of [
    [-0.82, -0.82, 0.3, 0.3, true],
    [0.82, -0.82, 0.3, 0.3, true],
    [-0.86, 0.82, 0.37, 0.42, false],
    [0.86, 0.82, 0.37, 0.42, false],
  ] as const) {
    const halter = new THREE.Group();
    halter.position.set(x, r, z);
    const radDreh = new THREE.Group();
    halter.add(radDreh);

    const gummi = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 26), reifen);
    gummi.rotation.z = Math.PI / 2;
    radDreh.add(gummi);

    const kante = new THREE.Mesh(new THREE.TorusGeometry(0.98 * r, 0.035, 6, 26), dunkel);
    kante.rotation.y = Math.PI / 2;
    radDreh.add(kante);

    const felge = new THREE.Mesh(new THREE.CylinderGeometry(0.58 * r, 0.58 * r, w + 0.02, 6), chrom);
    felge.rotation.z = Math.PI / 2;
    radDreh.add(felge);

    const nabe = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * r, 0.22 * r, w + 0.05, 12), gelb);
    nabe.rotation.z = Math.PI / 2;
    radDreh.add(nabe);

    gruppe.add(halter);
    if (vorne) lenkraeder.push(halter);
    drehraeder.push({ teil: radDreh, radius: r });
  }

  const schild = baueSchild(1.75, 0.8);
  gruppe.add(schild);
  gruppe.scale.setScalar(1.55);

  return {
    art: 'kart',
    gruppe,
    aufbau,
    lenkraeder,
    drehraeder,
    flammen,
    auspuffe,
    schild,
    lenkrad,
    fahrer,
    schatten: baueSchatten(schattenTex, 4, 5.6),
  };
}

function verschmelzeMeshes(
  gruppe: THREE.Group,
  ueberspringen: Set<THREE.Object3D>,
  vertexMat: THREE.MeshStandardMaterial | null
): void {
  const istVertex = vertexMat !== null;
  const buckets = new Map<THREE.Material, THREE.Mesh[]>();

  for (const child of gruppe.children) {
    if (!(child instanceof THREE.Mesh) || ueberspringen.has(child) || Array.isArray(child.material)) {
      continue;
    }
    const mat = child.material as THREE.Material;
    if (mat.transparent) continue;
    const key = vertexMat ?? mat;
    const list = buckets.get(key) ?? [];
    list.push(child);
    buckets.set(key, list);
  }

  for (const [mat, meshes] of buckets) {
    if (meshes.length < 2) continue;
    const geos = meshes.map((m) => {
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') g.deleteAttribute(attr);
      }
      const count = g.attributes.position.count;
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(2 * count), 2));
      }
      if (istVertex) {
        const col = (m.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1);
        const arr = new Float32Array(3 * count);
        for (let i = 0; i < count; i++) arr.set([col.r, col.g, col.b], 3 * i);
        g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      }
      g.clearGroups();
      return g;
    });

    const merged = mergeGeometries(geos);
    if (!merged) continue;
    for (const g of geos) g.dispose();
    const combined = new THREE.Mesh(merged, mat);
    for (const m of meshes) gruppe.remove(m);
    gruppe.add(combined);
  }
}

export function baueFahrzeug(
  art: FahrzeugArt,
  schattenTex: THREE.Texture,
  farben?: FahrzeugFarben
): FahrzeugModell {
  const fz = art === 'motorrad' ? baueMotorrad(schattenTex, farben) : baueKart(schattenTex, farben);
  const skip = new Set<THREE.Object3D>([...fz.flammen, fz.schild, fz.schatten]);
  if (fz.lenkrad) skip.add(fz.lenkrad);
  const radSet = new Set(fz.drehraeder.map((r) => r.teil));
  const gruppen: THREE.Group[] = [];
  fz.gruppe.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) && obj instanceof THREE.Group) gruppen.push(obj);
  });
  const radMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    metalness: 0.35,
  });
  for (const g of gruppen) {
    verschmelzeMeshes(g, skip, radSet.has(g) ? radMat : null);
  }
  return fz;
}
