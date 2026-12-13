import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface CadeiraRigUniforms {
  uIdlePhase: { value: number };
  uAttackSwing: { value: number };
  uHitSquash: { value: number };
  uStunShake: { value: number };
  uCheerAmount: { value: number };
}

interface CachedCadeiraAsset {
  geometry: THREE.BufferGeometry;
  baseMaterial: THREE.MeshStandardMaterial;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rawMinY: number;
  rawMaxY: number;
}

let cachedAsset: CachedCadeiraAsset | null = null;
let loadPromise: Promise<CachedCadeiraAsset> | null = null;

export function isCadeiraModelLoaded(): boolean {
  return cachedAsset !== null;
}

export function preloadCadeiraModel(): Promise<CachedCadeiraAsset> {
  if (cachedAsset) return Promise.resolve(cachedAsset);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<CachedCadeiraAsset>((resolve, reject) => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      `${import.meta.env.BASE_URL}models/man_with_chair.glb`,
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
          reject(new Error('No mesh found inside man_with_chair.glb'));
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

        // Grandão stands taller & heavier than basic Bebuns (~1.98m)
        const targetHeight = 1.98;
        const scale = targetHeight / Math.max(size.y, 0.001);

        const srcMat = (
          Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        ) as THREE.MeshStandardMaterial;

        const baseMaterial = srcMat.clone();
        baseMaterial.metalness = Math.min(baseMaterial.metalness ?? 0, 0.22);
        baseMaterial.roughness = Math.max(baseMaterial.roughness ?? 0.62, 0.54);
        baseMaterial.envMapIntensity = 0.85;
        baseMaterial.side = THREE.FrontSide;
        baseMaterial.transparent = false;
        baseMaterial.alphaTest = 0;

        // Torso/feet center sits near x = +0.10 due to held chair extending to x = -1.0
        cachedAsset = {
          geometry,
          baseMaterial,
          scale,
          offsetX: -0.1 * scale,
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
        console.error('Failed to load man_with_chair.glb:', err);
        reject(err);
      }
    );
  });

  return loadPromise;
}

export function createCadeiraUniforms(): CadeiraRigUniforms {
  return {
    uIdlePhase: { value: 0 },
    uAttackSwing: { value: 0 },
    uHitSquash: { value: 0 },
    uStunShake: { value: 0 },
    uCheerAmount: { value: 0 },
  };
}

function buildRiggedCadeiraMesh(
  asset: CachedCadeiraAsset,
  uniforms: CadeiraRigUniforms
): THREE.Mesh {
  const mat = asset.baseMaterial.clone();
  const minY = asset.rawMinY.toFixed(4);
  const height = Math.max(asset.rawMaxY - asset.rawMinY, 0.001).toFixed(4);

  mat.customProgramCacheKey = () => 'cadeira-procedural-rig-v1';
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

      vec3 cadRotX(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
      }
      vec3 cadRotY(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
      }
      vec3 cadRotZ(vec3 v, float a) {
        float c = cos(a); float s = sin(a);
        return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
      }
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float nH = clamp((position.y - (${minY})) / (${height}), 0.0, 1.0);
      float nUpper = smoothstep(0.34, 0.90, nH);

      // Chair + left arm move together as a rigid assembly around left shoulder (all smoothsteps lo < hi)
      float nChairMask = (1.0 - smoothstep(-0.32, -0.14, position.x)) * smoothstep(-0.26, -0.06, position.y);
      // Free right arm on +X drops naturally from T-pose
      float nRightMask = smoothstep(0.32, 0.44, position.x) * smoothstep(0.02, 0.16, position.y) * (1.0 - smoothstep(0.40, 0.55, position.y));

      float chairPitch = 0.16 + sin(uIdlePhase * 2.2) * 0.07 + uAttackSwing * 1.28 - uCheerAmount * 0.35;
      float chairYaw = 0.12 + uAttackSwing * 0.62 - uCheerAmount * 0.18;
      float chairRoll = -0.05 + cos(uIdlePhase * 1.9) * 0.04 + uAttackSwing * 0.25 + uCheerAmount * 0.32;

      if (nChairMask > 0.001) {
        vec3 nCh = cadRotZ(objectNormal, chairRoll);
        nCh = cadRotX(nCh, chairPitch);
        nCh = cadRotY(nCh, chairYaw);
        objectNormal = normalize(mix(objectNormal, nCh, nChairMask));
      } else if (nRightMask > 0.001) {
        float rDrop = -0.92 + uCheerAmount * 1.15 - uAttackSwing * 0.28;
        float rSwing = sin(uIdlePhase * 2.2) * 0.12 - uAttackSwing * 0.55 + uCheerAmount * 0.35;
        vec3 nR = cadRotZ(objectNormal, rDrop);
        nR = cadRotX(nR, rSwing);
        objectNormal = normalize(mix(objectNormal, nR, nRightMask));
      }

      float nTorsoTwist = sin(uIdlePhase * 1.7) * 0.04 + uAttackSwing * 0.34;
      objectNormal = normalize(cadRotY(objectNormal, nTorsoTwist * nUpper));
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hNorm = clamp((transformed.y - (${minY})) / (${height}), 0.0, 1.0);
      float upperMask = smoothstep(0.34, 0.90, hNorm);
      float headMask = smoothstep(0.74, 0.86, hNorm) * smoothstep(-0.18, -0.05, transformed.x);

      // 1. Left Arm + Held Chair rigid strike rig (X < -0.14, Y > -0.26)
      float chairMask = (1.0 - smoothstep(-0.32, -0.14, transformed.x)) * smoothstep(-0.26, -0.06, transformed.y);
      // 2. Right Free Arm balancing rig (X > +0.32)
      float rightArmMask = smoothstep(0.32, 0.44, transformed.x) * smoothstep(0.02, 0.16, transformed.y) * (1.0 - smoothstep(0.40, 0.55, transformed.y));

      float cPitch = 0.16 + sin(uIdlePhase * 2.2) * 0.07 + uAttackSwing * 1.28 - uCheerAmount * 0.35;
      float cYaw = 0.12 + uAttackSwing * 0.62 - uCheerAmount * 0.18;
      float cRoll = -0.05 + cos(uIdlePhase * 1.9) * 0.04 + uAttackSwing * 0.25 + uCheerAmount * 0.32;

      if (chairMask > 0.001) {
        vec3 leftShoulder = vec3(-0.14, 0.22, 0.03);
        vec3 dc = transformed - leftShoulder;
        dc = cadRotZ(dc, cRoll);
        dc = cadRotX(dc, cPitch);
        dc = cadRotY(dc, cYaw);
        // Subtle lift upward during cheer or heavy smash follow-through
        vec3 swung = leftShoulder + dc + vec3(uAttackSwing * 0.06, uCheerAmount * 0.18, uAttackSwing * 0.16);
        transformed = mix(transformed, swung, chairMask);
      }

      if (rightArmMask > 0.001) {
        vec3 rightShoulder = vec3(0.32, 0.26, 0.0);
        vec3 rightElbow = vec3(0.58, 0.26, 0.0);
        float armDist = max(0.0, transformed.x - 0.32);
        float rElbowMask = smoothstep(0.18, 0.40, armDist);
        float rCurl = (0.42 + uAttackSwing * 0.25) * rElbowMask;
        vec3 rPos = rightElbow + cadRotY(transformed - rightElbow, rCurl);

        vec3 dr = rPos - rightShoulder;
        float rDrop = -0.92 + uCheerAmount * 1.15 - uAttackSwing * 0.28;
        float rSwing = sin(uIdlePhase * 2.2) * 0.12 - uAttackSwing * 0.55 + uCheerAmount * 0.35;
        dr = cadRotZ(dr, rDrop);
        dr = cadRotX(dr, rSwing);
        transformed = mix(transformed, rightShoulder + dr, rightArmMask);
      }

      // 3. Heavy bouncer torso twist, guard sway & forward chair-bash lunge
      float guardSway = sin(uIdlePhase * 2.0) * 0.035;
      float torsoTwist = (sin(uIdlePhase * 1.7) * 0.04 + uAttackSwing * 0.34) * upperMask;
      transformed = cadRotY(transformed, torsoTwist);
      transformed.x += upperMask * guardSway;
      transformed.y += upperMask * sin(uIdlePhase * 3.0) * 0.015;
      transformed.z += upperMask * uAttackSwing * 0.22;
      transformed = cadRotX(transformed, upperMask * uAttackSwing * 0.16);

      // 4. Head bob & stun rattle (mask excludes held chair)
      if (headMask > 0.001) {
        vec3 neck = vec3(0.10, 0.42, 0.0);
        vec3 hd = transformed - neck;
        hd = cadRotZ(hd, (sin(uIdlePhase * 1.8) * 0.04 + uStunShake * sin(uIdlePhase * 16.0) * 0.20) * headMask);
        hd = cadRotX(hd, (uAttackSwing * 0.09) * headMask);
        transformed = neck + hd;
      }

      // 5. Block impact & upgrade squash/stretch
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

export function attachCadeiraGlbToRig(
  hostGroup: THREE.Group,
  placeholderGroup: THREE.Group,
  uniforms: CadeiraRigUniforms,
  onMeshReady?: (mesh: THREE.Mesh) => void
): void {
  if (cachedAsset) {
    placeholderGroup.visible = false;
    const mesh = buildRiggedCadeiraMesh(cachedAsset, uniforms);
    hostGroup.add(mesh);
    onMeshReady?.(mesh);
    return;
  }

  void preloadCadeiraModel()
    .then((asset) => {
      let top: THREE.Object3D = hostGroup;
      while (top.parent) top = top.parent;
      if (!(top instanceof THREE.Scene)) return;
      placeholderGroup.visible = false;
      const mesh = buildRiggedCadeiraMesh(asset, uniforms);
      hostGroup.add(mesh);
      onMeshReady?.(mesh);
    })
    .catch(() => {
      // Keep fallback visible if loading fails
    });
}
