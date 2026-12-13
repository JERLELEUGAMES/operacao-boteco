import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GarrafaRigUniforms {
  uIdlePhase: { value: number };
  uAttackSwing: { value: number };
  uHitSquash: { value: number };
  uStunShake: { value: number };
  uCheerAmount: { value: number };
}

interface CachedGarrafaAsset {
  geometry: THREE.BufferGeometry;
  baseMaterial: THREE.MeshStandardMaterial;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rawMinY: number;
  rawMaxY: number;
}

let cachedAsset: CachedGarrafaAsset | null = null;
let loadPromise: Promise<CachedGarrafaAsset> | null = null;

export function isGarrafaModelLoaded(): boolean {
  return cachedAsset !== null;
}

export function preloadGarrafaModel(): Promise<CachedGarrafaAsset> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<CachedGarrafaAsset>((resolve, reject) => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      `${import.meta.env.BASE_URL}models/cartoon-man-beer.glb`,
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
          reject(new Error('No mesh found inside cartoon-man-beer.glb'));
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

        const targetHeight = 1.82;
        const scale = targetHeight / Math.max(size.y, 0.001);

        const srcMat = (
          Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        ) as THREE.MeshStandardMaterial;

        const baseMaterial = srcMat.clone();
        baseMaterial.metalness = Math.min(baseMaterial.metalness ?? 0, 0.22);
        baseMaterial.roughness = Math.max(baseMaterial.roughness ?? 0.62, 0.54);
        baseMaterial.envMapIntensity = 0.85;
        // Mesh has 0 boundary edges; FrontSide avoids any interior dark backface showing on bends.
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
        console.error('Failed to load cartoon-man-beer.glb:', err);
        reject(err);
      }
    );
  });

  return loadPromise;
}

export function createGarrafaUniforms(): GarrafaRigUniforms {
  return {
    uIdlePhase: { value: 0 },
    uAttackSwing: { value: 0 },
    uHitSquash: { value: 0 },
    uStunShake: { value: 0 },
    uCheerAmount: { value: 0 },
  };
}

function buildRiggedGarrafaMesh(
  asset: CachedGarrafaAsset,
  uniforms: GarrafaRigUniforms
): THREE.Mesh {
  const mat = asset.baseMaterial.clone();
  const minY = asset.rawMinY.toFixed(4);
  const height = Math.max(asset.rawMaxY - asset.rawMinY, 0.001).toFixed(4);

  mat.customProgramCacheKey = () => 'garrafa-procedural-rig-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIdlePhase = uniforms.uIdlePhase;
    shader.uniforms.uAttackSwing = uniforms.uAttackSwing;
    shader.uniforms.uHitSquash = uniforms.uHitSquash;
    shader.uniforms.uStunShake = uniforms.uStunShake;
    shader.uniforms.uCheerAmount = uniforms.uCheerAmount;

    shader.vertexShader =
      `
      uniform float uIdlePhase;
      uniform float uAttackSwing;
      uniform float uHitSquash;
      uniform float uStunShake;
      uniform float uCheerAmount;

      vec3 garrafaRotX(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
      }
      vec3 garrafaRotY(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
      }
      vec3 garrafaRotZ(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
      }
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float nH = clamp((position.y - (${minY})) / (${height}), 0.0, 1.0);
      float nSide = sign(position.x);
      float nUpper = smoothstep(0.32, 0.90, nH);

      // Separate handling: posX throwing arm vs negX beer-holding raised arm
      float nArmHoriz = smoothstep(0.26, 0.40, abs(position.x));
      float nArmVert = smoothstep(-0.02, 0.14, position.y) * (1.0 - smoothstep(0.56, 0.76, position.y));
      float nArmMask = nArmHoriz * nArmVert;

      if (nArmMask > 0.001) {
        float nDropZ = 0.0;
        float nSwingX = 0.0;
        if (nSide > 0.0) {
          // Relaxed throwing arm drops from T-pose, draws back then whips forward on attack
          nDropZ = -1.08 + uAttackSwing * 0.56 + uCheerAmount * 1.15;
          nSwingX = sin(uIdlePhase * 2.4) * 0.14 + uAttackSwing * 1.42 + uCheerAmount * 0.45;
        } else {
          // Beer-holding arm (+Z rot drops from T-pose, elbow bends forward to +Z for natural toast pose)
          nDropZ = 0.48 + sin(uIdlePhase * 2.2) * 0.07 - uCheerAmount * 0.36;
          nSwingX = 0.22 + sin(uIdlePhase * 2.2) * 0.10 - uAttackSwing * 0.35 + uCheerAmount * 0.40;
        }
        vec3 nArm = garrafaRotZ(objectNormal, nDropZ);
        nArm = garrafaRotX(nArm, nSwingX);
        objectNormal = normalize(mix(objectNormal, nArm, nArmMask));
      }

      float nTwist = (sin(uIdlePhase * 1.8) * 0.06 + uAttackSwing * 0.24) * nUpper;
      objectNormal = normalize(garrafaRotY(objectNormal, nTwist));
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hNorm = clamp((transformed.y - (${minY})) / (${height}), 0.0, 1.0);
      float sideSign = sign(transformed.x);
      float upperMask = smoothstep(0.32, 0.90, hNorm);
      float headMask = smoothstep(0.72, 0.84, hNorm);

      // 1. Asymmetric Two-Arm Procedural Rig (handles held bottle on -X and free throwing arm on +X)
      float armHoriz = smoothstep(0.26, 0.40, abs(transformed.x));
      float armVert = smoothstep(-0.02, 0.14, transformed.y) * (1.0 - smoothstep(0.56, 0.76, transformed.y));
      float armMask = armHoriz * armVert;

      if (armMask > 0.001) {
        vec3 shoulder = vec3(sideSign * 0.30, 0.28, 0.0);
        vec3 elbow = vec3(sideSign * 0.58, 0.28, 0.0);
        float armDist = max(0.0, abs(transformed.x) - 0.30);
        float elbowMask = smoothstep(0.22, 0.44, armDist);
        vec3 armPos = transformed;

        if (sideSign > 0.0) {
          // +X arm: drops from horizontal T-pose to natural ready stance & throws bottles forward
          float elbowCurl = (0.45 + uAttackSwing * 0.42 + uCheerAmount * 0.25) * elbowMask;
          armPos = elbow + garrafaRotY(armPos - elbow, elbowCurl);
          vec3 dSh = armPos - shoulder;
          float dropZ = -1.08 + uAttackSwing * 0.56 + uCheerAmount * 1.15;
          float swingX = sin(uIdlePhase * 2.4) * 0.14 + uAttackSwing * 1.42 + uCheerAmount * 0.45;
          dSh = garrafaRotZ(dSh, dropZ);
          dSh = garrafaRotX(dSh, swingX);
          armPos = shoulder + dSh;
        } else {
          // -X arm holding the beer bottle: drop slightly from T-pose and bend elbow toward viewer (+Z)
          float leftCurl = (-0.65 - uCheerAmount * 0.22) * elbowMask;
          armPos = elbow + garrafaRotY(armPos - elbow, leftCurl);
          vec3 dSh = armPos - shoulder;
          float toastZ = 0.48 + sin(uIdlePhase * 2.2) * 0.07 - uCheerAmount * 0.36;
          float toastX = 0.22 + sin(uIdlePhase * 2.2) * 0.10 - uAttackSwing * 0.35 + uCheerAmount * 0.40;
          dSh = garrafaRotZ(dSh, toastZ);
          dSh = garrafaRotX(dSh, toastX);
          armPos = shoulder + dSh;
        }

        transformed = mix(transformed, armPos, armMask);
      }

      // 2. Cheerful tipsy sway + energetic breathing + throw lunge
      float tipsySway = sin(uIdlePhase * 2.1) * 0.045;
      transformed.x += upperMask * tipsySway;
      transformed.y += upperMask * sin(uIdlePhase * 3.2) * 0.018;
      transformed = garrafaRotY(transformed, upperMask * (sin(uIdlePhase * 1.8) * 0.06 + uAttackSwing * 0.24));
      transformed.z += upperMask * uAttackSwing * 0.26;
      transformed = garrafaRotX(transformed, upperMask * uAttackSwing * 0.18);

      // 3. Expressive head bob & stun dizzy wobble
      if (headMask > 0.001) {
        vec3 neck = vec3(0.0, 0.42, 0.0);
        vec3 hd = transformed - neck;
        hd = garrafaRotZ(hd, (sin(uIdlePhase * 1.9) * 0.07 + uStunShake * sin(uIdlePhase * 16.0) * 0.22) * headMask);
        hd = garrafaRotX(hd, (sin(uIdlePhase * 2.8) * 0.05 + uAttackSwing * 0.10) * headMask);
        transformed = neck + hd;
      }

      // 4. Hit/Upgrade squash & stretch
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
  mesh.receiveShadow = false;
  mesh.userData.sharedGeometry = true;
  mesh.userData.sharedTextures = true;
  return mesh;
}

export function attachGarrafaGlbToRig(
  hostGroup: THREE.Group,
  placeholderGroup: THREE.Group,
  uniforms: GarrafaRigUniforms,
  onMeshReady?: (mesh: THREE.Mesh) => void
): void {
  if (cachedAsset) {
    placeholderGroup.visible = false;
    const mesh = buildRiggedGarrafaMesh(cachedAsset, uniforms);
    hostGroup.add(mesh);
    onMeshReady?.(mesh);
    return;
  }

  void preloadGarrafaModel()
    .then((asset) => {
      let top: THREE.Object3D = hostGroup;
      while (top.parent) top = top.parent;
      if (!(top instanceof THREE.Scene)) return;
      placeholderGroup.visible = false;
      const mesh = buildRiggedGarrafaMesh(asset, uniforms);
      hostGroup.add(mesh);
      onMeshReady?.(mesh);
    })
    .catch(() => {
      // Keep placeholder visible if loading fails
    });
}
