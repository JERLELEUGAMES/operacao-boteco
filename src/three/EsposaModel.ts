import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface EsposaRigUniforms {
  uWalkPhase: { value: number };
  uWalkAmp: { value: number };
  uAttackSwing: { value: number };
  uHitSquash: { value: number };
  uSlowAmount: { value: number };
}

interface CachedEsposaAsset {
  geometry: THREE.BufferGeometry;
  baseMaterial: THREE.MeshStandardMaterial;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rawMinY: number;
  rawMaxY: number;
}

let cachedAsset: CachedEsposaAsset | null = null;
let loadPromise: Promise<CachedEsposaAsset> | null = null;

export function preloadEsposaModel(): Promise<CachedEsposaAsset> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<CachedEsposaAsset>((resolve, reject) => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      `${import.meta.env.BASE_URL}models/angry_woman_character.glb`,
      (gltf) => {
        let foundMesh: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!foundMesh && obj instanceof THREE.Mesh) {
            foundMesh = obj;
          }
        });

        if (!foundMesh) {
          dracoLoader.dispose();
          loadPromise = null;
          reject(new Error('No mesh found inside angry_woman_character.glb'));
          return;
        }

        const mesh = foundMesh as THREE.Mesh;
        const geometry = mesh.geometry;
        geometry.computeBoundingBox();
        const box = geometry.boundingBox ?? new THREE.Box3();
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetHeight = 1.84;
        const scale = targetHeight / Math.max(size.y, 0.001);

        const srcMat = (
          Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        ) as THREE.MeshStandardMaterial;

        const baseMaterial = srcMat.clone();
        baseMaterial.metalness = Math.min(baseMaterial.metalness ?? 0, 0.25);
        baseMaterial.roughness = Math.max(baseMaterial.roughness ?? 0.65, 0.55);
        baseMaterial.envMapIntensity = 1.15;

        cachedAsset = {
          geometry,
          baseMaterial,
          scale,
          offsetX: -center.x * scale,
          offsetY: -box.min.y * scale,
          offsetZ: -center.z * scale,
          rawMinY: box.min.y,
          rawMaxY: box.max.y,
        };

        dracoLoader.dispose();
        resolve(cachedAsset);
      },
      undefined,
      (err) => {
        dracoLoader.dispose();
        loadPromise = null;
        console.error('Failed to load angry_woman_character.glb:', err);
        reject(err);
      }
    );
  });

  return loadPromise;
}

export function createEsposaUniforms(): EsposaRigUniforms {
  return {
    uWalkPhase: { value: 0 },
    uWalkAmp: { value: 1 },
    uAttackSwing: { value: 0 },
    uHitSquash: { value: 0 },
    uSlowAmount: { value: 0 },
  };
}

function buildRiggedEsposaMesh(
  asset: CachedEsposaAsset,
  uniforms: EsposaRigUniforms
): THREE.Mesh {
  const mat = asset.baseMaterial.clone();
  const minY = asset.rawMinY.toFixed(4);
  const height = Math.max(asset.rawMaxY - asset.rawMinY, 0.001).toFixed(4);

  // Share one compiled GPU shader program across all Esposa instances
  mat.customProgramCacheKey = () => 'esposa-procedural-rig-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWalkPhase = uniforms.uWalkPhase;
    shader.uniforms.uWalkAmp = uniforms.uWalkAmp;
    shader.uniforms.uAttackSwing = uniforms.uAttackSwing;
    shader.uniforms.uHitSquash = uniforms.uHitSquash;
    shader.uniforms.uSlowAmount = uniforms.uSlowAmount;

    shader.vertexShader =
      `
      uniform float uWalkPhase;
      uniform float uWalkAmp;
      uniform float uAttackSwing;
      uniform float uHitSquash;
      uniform float uSlowAmount;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hNorm = clamp((transformed.y - (${minY})) / (${height}), 0.0, 1.0);
      float sideSign = sign(transformed.x);
      float stride = sin(uWalkPhase);
      float legMask = smoothstep(0.48, 0.05, hNorm);
      float upperMask = smoothstep(0.32, 0.92, hNorm);
      float hipMask = sin(hNorm * 3.14159);

      // Alternating left/right foot step & lift on lower half
      transformed.z += sideSign * stride * legMask * 0.24 * uWalkAmp;
      transformed.y += max(0.0, sideSign * stride) * legMask * 0.14 * uWalkAmp;

      // Hip sway & counter-twisting upper torso/shoulders
      transformed.x += stride * hipMask * 0.075 * uWalkAmp;
      float twist = -stride * upperMask * 0.22 * uWalkAmp;
      float ct = cos(twist);
      float st = sin(twist);
      float rx = transformed.x * ct - transformed.z * st;
      float rz = transformed.x * st + transformed.z * ct;
      transformed.x = rx;
      transformed.z = rz;

      // Attack lunge whip forward + downward slam
      transformed.z += upperMask * uAttackSwing * 0.36;
      transformed.y -= upperMask * uAttackSwing * 0.11;

      // Sluggish shiver when slowed in beer puddle
      transformed.x += sin(uWalkPhase * 2.2 + hNorm * 4.0) * uSlowAmount * 0.025;

      // Impact squash & stretch
      float sqY = 1.0 - uHitSquash * 0.14;
      float sqXZ = 1.0 + uHitSquash * 0.11;
      transformed.y = (${minY}) + (transformed.y - (${minY})) * sqY;
      transformed.x *= sqXZ;
      transformed.z *= sqXZ;
      `
    );
  };

  const mesh = new THREE.Mesh(asset.geometry, mat);
  mesh.scale.setScalar(asset.scale);
  mesh.position.set(asset.offsetX, asset.offsetY, asset.offsetZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedGeometry = true;
  mesh.userData.sharedTextures = true;
  return mesh;
}

/**
 * Attaches the rigged 3D GLB Esposa mesh into `hostGroup` immediately if cached,
 * or asynchronously once preloading finishes, removing `placeholderGroup`.
 */
export function attachEsposaGlbToRig(
  hostGroup: THREE.Group,
  placeholderGroup: THREE.Group,
  uniforms: EsposaRigUniforms,
  onMeshReady?: (mesh: THREE.Mesh) => void
): void {
  if (cachedAsset) {
    placeholderGroup.visible = false;
    const mesh = buildRiggedEsposaMesh(cachedAsset, uniforms);
    hostGroup.add(mesh);
    onMeshReady?.(mesh);
    return;
  }

  void preloadEsposaModel().then((asset) => {
    // Only attach if the rig is still mounted inside a Three.js Scene
    let top: THREE.Object3D = hostGroup;
    while (top.parent) top = top.parent;
    if (!(top instanceof THREE.Scene)) return;
    placeholderGroup.visible = false;
    const mesh = buildRiggedEsposaMesh(asset, uniforms);
    hostGroup.add(mesh);
    onMeshReady?.(mesh);
  }).catch(() => {
    // Leave the placeholder visible if the model could not be loaded.
  });
}
