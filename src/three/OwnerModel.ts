import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface OwnerRigUniforms {
  uIdlePhase: { value: number };
  uWipePhase: { value: number };
  uWipeAmp: { value: number };
  uDrinkAmount: { value: number };
  uHeadTurn: { value: number };
  uShockAmount: { value: number };
  uCommandAmount: { value: number };
  uCheerAmount: { value: number };
}

interface CachedOwnerAsset {
  geometry: THREE.BufferGeometry;
  baseMaterial: THREE.MeshStandardMaterial;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rawMinY: number;
  rawMaxY: number;
}

let cachedAsset: CachedOwnerAsset | null = null;
let loadPromise: Promise<CachedOwnerAsset> | null = null;

export function preloadOwnerModel(): Promise<CachedOwnerAsset> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<CachedOwnerAsset>((resolve, reject) => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      `${import.meta.env.BASE_URL}models/bar_owner_character.glb`,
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
          reject(new Error('No mesh found inside bar_owner_character.glb'));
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

        const targetHeight = 1.9;
        const scale = targetHeight / Math.max(size.y, 0.001);

        const srcMat = (
          Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        ) as THREE.MeshStandardMaterial;

        const baseMaterial = srcMat.clone();
        baseMaterial.metalness = Math.min(baseMaterial.metalness ?? 0, 0.22);
        baseMaterial.roughness = Math.max(baseMaterial.roughness ?? 0.65, 0.56);
        baseMaterial.envMapIntensity = 1.15;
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
          rawMaxY: box.max.y,
        };

        dracoLoader.dispose();
        resolve(cachedAsset);
      },
      undefined,
      (err) => {
        dracoLoader.dispose();
        loadPromise = null;
        console.error('Failed to load bar_owner_character.glb:', err);
        reject(err);
      }
    );
  });

  return loadPromise;
}

export function createOwnerUniforms(): OwnerRigUniforms {
  return {
    uIdlePhase: { value: 0 },
    uWipePhase: { value: 0 },
    uWipeAmp: { value: 0.7 },
    uDrinkAmount: { value: 0 },
    uHeadTurn: { value: 0 },
    uShockAmount: { value: 0 },
    uCommandAmount: { value: 0 },
    uCheerAmount: { value: 0 },
  };
}

function buildRiggedOwnerMesh(
  asset: CachedOwnerAsset,
  uniforms: OwnerRigUniforms
): THREE.Mesh {
  const mat = asset.baseMaterial.clone();
  const minY = asset.rawMinY.toFixed(4);
  const height = Math.max(asset.rawMaxY - asset.rawMinY, 0.001).toFixed(4);

  mat.customProgramCacheKey = () => 'owner-procedural-rig-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIdlePhase = uniforms.uIdlePhase;
    shader.uniforms.uWipePhase = uniforms.uWipePhase;
    shader.uniforms.uWipeAmp = uniforms.uWipeAmp;
    shader.uniforms.uDrinkAmount = uniforms.uDrinkAmount;
    shader.uniforms.uHeadTurn = uniforms.uHeadTurn;
    shader.uniforms.uShockAmount = uniforms.uShockAmount;
    shader.uniforms.uCommandAmount = uniforms.uCommandAmount;
    shader.uniforms.uCheerAmount = uniforms.uCheerAmount;

    shader.vertexShader =
      `
      uniform float uIdlePhase;
      uniform float uWipePhase;
      uniform float uWipeAmp;
      uniform float uDrinkAmount;
      uniform float uHeadTurn;
      uniform float uShockAmount;
      uniform float uCommandAmount;
      uniform float uCheerAmount;

      vec3 ownerRotX(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
      }
      vec3 ownerRotY(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
      }
      vec3 ownerRotZ(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
      }
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float nH = clamp((position.y - (${minY})) / (${height}), 0.0, 1.0);
      float nHeadMask = smoothstep(0.68, 0.80, nH);
      float nArmMask = smoothstep(0.24, 0.38, abs(position.x)) * smoothstep(0.05, 0.20, position.y) * smoothstep(0.55, 0.36, position.y);
      if (nArmMask > 0.01) {
        float nSide = sign(position.x);
        float nDrop = -nSide * (0.85 - uCheerAmount * 1.45 - uShockAmount * 1.15 - (nSide > 0.0 ? uCommandAmount * 1.1 : 0.0));
        objectNormal = normalize(mix(objectNormal, ownerRotZ(objectNormal, nDrop), nArmMask));
      }
      if (nHeadMask > 0.01) {
        objectNormal = normalize(mix(objectNormal, ownerRotY(objectNormal, uHeadTurn), nHeadMask));
      }
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hNorm = clamp((transformed.y - (${minY})) / (${height}), 0.0, 1.0);
      float sideSign = sign(transformed.x);
      float upperMask = smoothstep(0.45, 0.92, hNorm);
      float headMask = smoothstep(0.68, 0.80, hNorm);

      // Arm rig (handles both T-pose arms and expressive gestures)
      float armHoriz = smoothstep(0.24, 0.38, abs(transformed.x));
      float armVert = smoothstep(0.05, 0.20, transformed.y) * smoothstep(0.55, 0.36, transformed.y);
      float armMask = armHoriz * armVert;

      if (armMask > 0.001) {
        vec3 shoulder = vec3(sideSign * 0.26, 0.26, 0.0);
        vec3 d = transformed - shoulder;

        // Relaxed counter pose lowered by default; raises on cheer/shock/command/drink
        float raiseAngle = uCheerAmount * 1.45 + uShockAmount * 1.15;
        if (sideSign > 0.0) {
          raiseAngle += uCommandAmount * 1.1 + uDrinkAmount * 0.85;
        }
        float dropZ = -sideSign * (0.88 - raiseAngle);
        float pitchX =
          (sin(uWipePhase) * 0.22 * uWipeAmp) +
          (sideSign > 0.0 ? uDrinkAmount * 0.55 + uCommandAmount * 0.75 : 0.0) +
          uCheerAmount * sin(uIdlePhase * 4.0 + sideSign) * 0.25;

        d = ownerRotZ(d, dropZ);
        d = ownerRotX(d, pitchX);
        transformed = mix(transformed, shoulder + d, armMask);
      }

      // Wiping glass subtle upper-body sway + breathing
      transformed.x += upperMask * sin(uWipePhase) * 0.032 * uWipeAmp;
      transformed.y += upperMask * sin(uIdlePhase * 2.2) * 0.014;

      // Head turning toward entrance + tilt back on drink or shock
      if (headMask > 0.001) {
        vec3 neck = vec3(0.0, 0.36, 0.0);
        vec3 hd = transformed - neck;
        hd = ownerRotY(hd, uHeadTurn * headMask);
        hd = ownerRotX(hd, (-uDrinkAmount * 0.28 - uShockAmount * 0.22) * headMask);
        transformed = neck + hd;
      }

      // Shock recoil stretch
      float shockStretch = 1.0 + uShockAmount * 0.06;
      transformed.y = (${minY}) + (transformed.y - (${minY})) * shockStretch;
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

export function attachOwnerGlbToRig(
  hostGroup: THREE.Group,
  placeholderGroup: THREE.Group,
  uniforms: OwnerRigUniforms,
  onMeshReady?: (mesh: THREE.Mesh) => void
): void {
  if (cachedAsset) {
    placeholderGroup.visible = false;
    const mesh = buildRiggedOwnerMesh(cachedAsset, uniforms);
    hostGroup.add(mesh);
    onMeshReady?.(mesh);
    return;
  }

  void preloadOwnerModel()
    .then((asset) => {
      let top: THREE.Object3D = hostGroup;
      while (top.parent) top = top.parent;
      if (!(top instanceof THREE.Scene)) return;
      placeholderGroup.visible = false;
      const mesh = buildRiggedOwnerMesh(asset, uniforms);
      hostGroup.add(mesh);
      onMeshReady?.(mesh);
    })
    .catch(() => {
      // Keep fallback visible if loading fails
    });
}
