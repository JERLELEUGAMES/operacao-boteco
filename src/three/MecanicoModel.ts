import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface MecanicoRigUniforms {
  uDrivePhase: { value: number };
  uDriveAmp: { value: number };
  uAttackSwing: { value: number };
  uHitSquash: { value: number };
  uSlowAmount: { value: number };
}

interface CachedMecanicoAsset {
  geometry: THREE.BufferGeometry;
  baseMaterial: THREE.MeshStandardMaterial;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rawMinY: number;
}

let cachedAsset: CachedMecanicoAsset | null = null;
let loadPromise: Promise<CachedMecanicoAsset> | null = null;

export function preloadMecanicoModel(): Promise<CachedMecanicoAsset> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<CachedMecanicoAsset>((resolve, reject) => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      `${import.meta.env.BASE_URL}models/mechanic_car.glb`,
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
          reject(new Error('No mesh found inside mechanic_car.glb'));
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

        // Fit width comfortably inside the 1.65-unit lane while keeping Kadett proportions
        const targetLength = 2.38;
        const scale = targetLength / Math.max(size.x, 0.001);

        const srcMat = (
          Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        ) as THREE.MeshStandardMaterial;

        const baseMaterial = srcMat.clone();
        baseMaterial.metalness = Math.min(baseMaterial.metalness ?? 0, 0.35);
        baseMaterial.roughness = Math.max(baseMaterial.roughness ?? 0.55, 0.44);
        baseMaterial.envMapIntensity = 1.15;
        // Sealed mesh (0 boundary edges): FrontSide avoids dark interior faces
        baseMaterial.side = THREE.FrontSide;
        baseMaterial.transparent = false;
        baseMaterial.alphaTest = 0;

        cachedAsset = {
          geometry,
          baseMaterial,
          scale,
          offsetX: -center.x * scale,
          offsetY: -box.min.y * scale,
          offsetZ: -center.z * scale,
          rawMinY: box.min.y,
        };

        dracoLoader.dispose();
        resolve(cachedAsset);
      },
      undefined,
      (err) => {
        dracoLoader.dispose();
        loadPromise = null;
        console.error('Failed to load mechanic_car.glb:', err);
        reject(err);
      }
    );
  });

  return loadPromise;
}

export function createMecanicoUniforms(): MecanicoRigUniforms {
  return {
    uDrivePhase: { value: 0 },
    uDriveAmp: { value: 1 },
    uAttackSwing: { value: 0 },
    uHitSquash: { value: 0 },
    uSlowAmount: { value: 0 },
  };
}

function buildRiggedMecanicoMesh(
  asset: CachedMecanicoAsset,
  uniforms: MecanicoRigUniforms
): THREE.Mesh {
  const mat = asset.baseMaterial.clone();
  const minY = asset.rawMinY.toFixed(4);

  mat.customProgramCacheKey = () => 'mecanico-kadett-rig-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDrivePhase = uniforms.uDrivePhase;
    shader.uniforms.uDriveAmp = uniforms.uDriveAmp;
    shader.uniforms.uAttackSwing = uniforms.uAttackSwing;
    shader.uniforms.uHitSquash = uniforms.uHitSquash;
    shader.uniforms.uSlowAmount = uniforms.uSlowAmount;

    shader.vertexShader =
      `
      uniform float uDrivePhase;
      uniform float uDriveAmp;
      uniform float uAttackSwing;
      uniform float uHitSquash;
      uniform float uSlowAmount;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      // Upper body of mechanic leaning out of the Kadett (+Z side, y > 0.12)
      float mechMask = smoothstep(0.08, 0.22, transformed.y) * smoothstep(-0.18, 0.12, transformed.z);
      // Outer arm / wrench area leaning furthest out
      float armOutMask = mechMask * smoothstep(0.24, 0.48, transformed.z);
      // Lower wheels & tires rumble over pavers
      float wheelMask = smoothstep(-0.20, -0.36, transformed.y);

      float rumble = sin(uDrivePhase * 3.0 + transformed.x * 2.5);
      transformed.y += wheelMask * rumble * 0.012 * uDriveAmp;

      // Car body suspension heave (excludes wheels at bottom)
      float bodyMask = smoothstep(-0.34, -0.14, transformed.y);
      transformed.y += bodyMask * abs(sin(uDrivePhase)) * 0.022 * uDriveAmp;

      // Mechanic torso bobbing & leaning out dynamically while driving/repairing
      float mechBob = sin(uDrivePhase * 1.5);
      transformed.y += mechMask * mechBob * 0.028 * uDriveAmp;
      transformed.z += mechMask * sin(uDrivePhase * 0.75) * 0.032 * uDriveAmp;
      transformed.x -= mechMask * (0.04 * uDriveAmp + uAttackSwing * 0.14);

      // Energetic outer arm / torso lunge during attack
      transformed.y += armOutMask * (sin(uDrivePhase * 2.0) * 0.03 + uAttackSwing * 0.09);
      transformed.z += armOutMask * uAttackSwing * 0.06;

      // Skid wobble when slowed by beer puddle
      transformed.x += bodyMask * sin(uDrivePhase * 2.6 + transformed.y * 5.0) * uSlowAmount * 0.018;

      // Impact squash & stretch
      float sqY = 1.0 - uHitSquash * 0.12;
      float sqXZ = 1.0 + uHitSquash * 0.09;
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
  mesh.receiveShadow = false;
  mesh.userData.sharedGeometry = true;
  mesh.userData.sharedTextures = true;
  return mesh;
}

export function attachMecanicoGlbToRig(
  hostGroup: THREE.Group,
  placeholderGroup: THREE.Group,
  uniforms: MecanicoRigUniforms,
  onMeshReady?: (mesh: THREE.Mesh) => void
): void {
  if (cachedAsset) {
    placeholderGroup.visible = false;
    const mesh = buildRiggedMecanicoMesh(cachedAsset, uniforms);
    hostGroup.add(mesh);
    onMeshReady?.(mesh);
    return;
  }

  void preloadMecanicoModel()
    .then((asset) => {
      let top: THREE.Object3D = hostGroup;
      while (top.parent) top = top.parent;
      if (!(top instanceof THREE.Scene)) return;
      placeholderGroup.visible = false;
      const mesh = buildRiggedMecanicoMesh(asset, uniforms);
      hostGroup.add(mesh);
      onMeshReady?.(mesh);
    })
    .catch(() => {
      // Leave placeholder visible if loading fails
    });
}
