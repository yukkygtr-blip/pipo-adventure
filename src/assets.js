import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const BASE = './assets/';
const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const hdrLoader = new HDRLoader();

// PBR material sources (CC0, Poly Haven / ambientCG). tile = metres covered by one texture tile.
const MATS = {
  grass: { dir: 'materials/grass/Grass004_1K-JPG/', color: 'Grass004_1K-JPG_Color.jpg', normal: 'Grass004_1K-JPG_NormalGL.jpg', rough: 'Grass004_1K-JPG_Roughness.jpg', ao: 'Grass004_1K-JPG_AmbientOcclusion.jpg', tile: 2.2 },
  rock: { dir: 'materials/rock/Rock030_1K-JPG/', color: 'Rock030_1K-JPG_Color.jpg', normal: 'Rock030_1K-JPG_NormalGL.jpg', rough: 'Rock030_1K-JPG_Roughness.jpg', ao: 'Rock030_1K-JPG_AmbientOcclusion.jpg', tile: 3 },
  sand: { dir: 'materials/sand/Ground031_1K-JPG/', color: 'Ground031_1K-JPG_Color.jpg', normal: 'Ground031_1K-JPG_NormalGL.jpg', rough: 'Ground031_1K-JPG_Roughness.jpg', ao: 'Ground031_1K-JPG_AmbientOcclusion.jpg', tile: 2.5 },
  snow: { dir: 'materials/snow/Snow006_1K-JPG/', color: 'Snow006_1K-JPG_Color.jpg', normal: 'Snow006_1K-JPG_NormalGL.jpg', rough: 'Snow006_1K-JPG_Roughness.jpg', ao: 'Snow006_1K-JPG_AmbientOcclusion.jpg', tile: 3 },
  wood: { dir: 'materials/wood/wood_planks_1k/', color: 'wood_planks_diff_1k.jpg', normal: 'wood_planks_nor_gl_1k.jpg', rough: 'wood_planks_rough_1k.jpg', ao: 'wood_planks_ao_1k.jpg', tile: 1.5 },
  metal: { dir: 'materials/metal/metal_plate_1k/', color: 'metal_plate_diff_1k.jpg', normal: 'metal_plate_nor_gl_1k.jpg', rough: 'metal_plate_rough_1k.jpg', ao: 'metal_plate_ao_1k.jpg', metal: 'metal_plate_metal_1k.jpg', tile: 1.2 },
};

export const MODELS = {
  rockFace1: 'models/rock_face_01_1k.glb',
  rockFace2: 'models/rock_face_02_1k.glb',
  fern: 'models/fern_02_1k.glb',
  shrub: 'models/shrub_03_1k.glb',
  flower: 'models/flower_gazania_1k.glb',
  crate: 'models/wooden_crate_02_1k.glb',
  stump: 'models/tree_stump_01_1k.glb',
  quiver: 'models/dead_quiver_trunk_1k.glb',
};

export const HDRIS = {
  meadow: 'hdri/meadow_2_2k.hdr',
  sunrise: 'hdri/klippad_sunrise_2_2k.hdr',
  snow: 'hdri/snowy_hillside_2k.hdr',
};

const texCache = new Map();
function loadTex(path, srgb) {
  const key = path + srgb;
  if (texCache.has(key)) return texCache.get(key);
  const t = texLoader.load(BASE + path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

const matCache = new Map();
/** World-UV PBR material. Geometry UVs must be in metres (see worldBox). */
export function pbr(name, opts = {}) {
  const key = name + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const m = MATS[name];
  const p = (f) => m.dir + f;
  const mat = new THREE.MeshStandardMaterial({
    map: loadTex(p(m.color), true),
    normalMap: loadTex(p(m.normal), false),
    roughnessMap: loadTex(p(m.rough), false),
    aoMap: loadTex(p(m.ao), false),
    aoMapIntensity: 0.9,
    roughness: 1,
    metalness: m.metal ? 1 : 0,
    metalnessMap: m.metal ? loadTex(p(m.metal), false) : null,
    color: opts.tint ? new THREE.Color(opts.tint) : new THREE.Color(0xffffff),
  });
  // Scale UVs (metres) by tile size with a shader-free trick: use texture.repeat on a cloned set.
  const rep = 1 / (opts.tile || m.tile);
  for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap']) {
    if (!mat[k]) continue;
    mat[k] = mat[k].clone();
    mat[k].repeat.set(rep, rep);
    mat[k].needsUpdate = true;
  }
  if (opts.normalScale) mat.normalScale.set(opts.normalScale, opts.normalScale);
  matCache.set(key, mat);
  return mat;
}

// Artifact builds (VITE_PACKED=1) ship .glb/.hdr as base64 text, since that host serves only web file types.
const PACKED = import.meta.env.VITE_PACKED === '1';
async function fetchBin(path) {
  if (!PACKED) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.arrayBuffer();
  }
  const r = await fetch(path + '.b64.txt');
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  const txt = (await r.text()).trim();
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(txt).buffer;
  const bin = atob(txt);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

const gltfCache = new Map();
export function loadModel(key) {
  if (!gltfCache.has(key)) {
    gltfCache.set(key, fetchBin(BASE + MODELS[key]).then((buf) => new Promise((res, rej) => gltfLoader.parse(buf, BASE + 'models/', (g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      res(g.scene);
    }, rej))));
  }
  return gltfCache.get(key);
}

export async function preloadModels(keys) {
  const out = {};
  await Promise.all(keys.map(async (k) => { out[k] = await loadModel(k); }));
  return out;
}

export async function loadHDR(key) {
  const d = hdrLoader.parse(await fetchBin(BASE + HDRIS[key]));
  const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.flipY = true;
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.needsUpdate = true;
  return t;
}

/** Box geometry whose UVs are in metres so tiling textures keep real-world scale. */
export function worldBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const n = g.attributes.normal;
  const pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (ny > 0.5) uv.setXY(i, x, z);
    else if (nx > 0.5) uv.setXY(i, z, y);
    else uv.setXY(i, x, y);
  }
  g.setAttribute('uv1', uv.clone());
  return g;
}

export function worldCylinder(r, h, seg = 32) {
  const g = new THREE.CylinderGeometry(r, r, h, seg, 1);
  const uv = g.attributes.uv, pos = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, pos.getX(i), pos.getZ(i));
    else uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, pos.getY(i));
  }
  g.setAttribute('uv1', uv.clone());
  return g;
}
