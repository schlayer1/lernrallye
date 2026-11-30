import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { NaturModell, NaturTeil } from './types';

const NATUR_NAMEN = [
  'CommonTree_3',
  'CommonTree_4',
  'CommonTree_5',
  'Pine_1',
  'Pine_2',
  'Pine_4',
  'Pine_5',
  'Bush_Common',
  'Bush_Common_Flowers',
  'Fern_1',
  'Plant_1_Big',
  'Plant_7_Big',
  'Flower_3_Group',
  'Flower_4_Group',
  'Grass_Common_Short',
  'Grass_Common_Tall',
  'Grass_Wispy_Short',
  'Rock_Medium_1',
  'Rock_Medium_2',
  'Rock_Medium_3',
  'Mushroom_Common',
  'Pebble_Round_1',
  'Pebble_Round_3',
];

export const windUniform = { value: 0 };

const WIND_PATTERN = /leaf|leaves|grass|flower/i;

let cachePromise: Promise<Record<string, NaturModell> | null> | null = null;

/** Lädt alle 23 GLTF-Naturmodelle einmalig aus /natur/ und bereitet BatchedMesh-Teile vor. */
export function ladeNatur(): Promise<Record<string, NaturModell> | null> {
  if (cachePromise) return cachePromise;

  cachePromise = (async () => {
    try {
      THREE.Cache.enabled = true;
      const loader = new GLTFLoader();
      const matCache = new Map<string, THREE.MeshStandardMaterial>();

      const eintraege = await Promise.all(
        NATUR_NAMEN.map(async (name): Promise<[string, NaturModell]> => {
          const gltf = await loader.loadAsync(`/natur/${name}.gltf`);
          gltf.scene.updateMatrixWorld(true);
          const gruppen = new Map<
            string,
            { material: THREE.MeshStandardMaterial; teile: THREE.BufferGeometry[] }
          >();

          gltf.scene.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return;
            const origMat = obj.material as THREE.MeshStandardMaterial;
            const key = origMat.name || origMat.uuid;
            let mat = matCache.get(key);
            if (!mat) {
              const transparent = origMat.alphaTest > 0 || origMat.transparent;
              mat = new THREE.MeshStandardMaterial({
                map: origMat.map,
                color: origMat.color,
                roughness: 1,
                metalness: 0,
                alphaTest: transparent ? 0.45 : 0,
                side: transparent ? THREE.DoubleSide : THREE.FrontSide,
              });
              if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
              if (WIND_PATTERN.test(key)) {
                mat.onBeforeCompile = (shader) => {
                  shader.uniforms.uWind = windUniform;
                  shader.vertexShader = shader.vertexShader
                    .replace('#include <common>', '#include <common>\nuniform float uWind;')
                    .replace(
                      '#include <begin_vertex>',
                      `#include <begin_vertex>
        vec4 windPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        windPos = instanceMatrix * windPos;
        #endif
        #ifdef USE_BATCHING
        windPos = batchingMatrix * windPos;
        #endif
        float windHoehe = max(0.0, transformed.y);
        float windWert = sin(uWind * 1.6 + windPos.x * 0.35 + windPos.z * 0.27) * 0.05 + sin(uWind * 2.9 + windPos.x * 0.9) * 0.02;
        transformed.x += windWert * windHoehe;
        transformed.z += windWert * windHoehe * 0.6;`
                    );
                };
                mat.customProgramCacheKey = () => 'lernrallye-wind';
              }
              matCache.set(key, mat);
            }

            const geo = obj.geometry.clone();
            geo.applyMatrix4(obj.matrixWorld);
            for (const attr of Object.keys(geo.attributes)) {
              if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
                geo.deleteAttribute(attr);
              }
            }
            if (!geo.attributes.uv) {
              geo.setAttribute(
                'uv',
                new THREE.Float32BufferAttribute(new Float32Array(2 * geo.attributes.position.count), 2)
              );
            }
            if (!geo.index) {
              geo.setIndex([...Array(geo.attributes.position.count).keys()]);
            }

            const bucket = gruppen.get(key) ?? { material: mat, teile: [] };
            bucket.teile.push(geo);
            gruppen.set(key, bucket);
          });

          const teile: NaturTeil[] = [];
          let hoehe = 0;
          for (const bucket of gruppen.values()) {
            const merged =
              (bucket.teile.length > 1 ? mergeGeometries(bucket.teile) : bucket.teile[0]) ??
              bucket.teile[0];
            merged.computeBoundingBox();
            hoehe = Math.max(hoehe, merged.boundingBox?.max.y ?? 0);
            teile.push({ geometrie: merged, material: bucket.material });
          }

          return [name, { teile, hoehe }];
        })
      );

      return Object.fromEntries(eintraege);
    } catch {
      cachePromise = null;
      return null;
    }
  })();

  return cachePromise;
}
