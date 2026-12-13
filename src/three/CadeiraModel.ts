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

  mat.customProgramCacheKey = () => 'cadeira-procedural-rig-v3';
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

      // Right arm + red plastic chair on -X move as one rigid assembly (all smoothsteps lo < hi)
      float nArmBand = (1.0 - smoothstep(-0.38, -0.22, position.x)) * smoothstep(0.06, 0.20, position.y);
      float nChairBand = (1.0 - smoothstep(-0.50, -0.36, position.x)) * smoothstep(-0.35, -0.20, position.y);
      float nChairMask = max(nArmBand, nChairBand);

      // Free left arm on +X: past x=0.52 the entire arm/hand must have uniform weight 1.0 regardless of Y so palm/wrist never tear
      float nLeftShoulderBand = smoothstep(0.42, 0.54, position.x) * smoothstep(0.12, 0.20, position.y) * (1.0 - smoothstep(0.38, 0.50, position.y));
      float nLeftPureArmBand = smoothstep(0.52, 0.58, position.x) * (1.0 - smoothstep(0.38, 0.50, position.y));
      float nLeftMask = max(nLeftShoulderBand, nLeftPureArmBand);

      float nWindUp = max(0.0, -uAttackSwing);
      float nStrike = max(0.0, uAttackSwing);
      // Raise in XY (negative rotZ lifts -X), sweep forward from -X to +Z (negative rotY), slam down (positive rotX)
      float nArmRaise = -0.32 + sin(uIdlePhase * 2.2) * 0.05 + nStrike * 0.16 - nWindUp * 0.68 - uCheerAmount * 0.72;
      float nArmSweep = -0.58 + cos(uIdlePhase * 1.9) * 0.05 - nStrike * 0.94 + nWindUp * 0.36 - uCheerAmount * 0.24;
      float nSmashPitch = 0.12 + sin(uIdlePhase * 2.2) * 0.04 + nStrike * 0.68 - nWindUp * 0.28 - uCheerAmount * 0.30;

      if (nChairMask > 0.001) {
        vec3 nCh = cadRotZ(objectNormal, nArmRaise);
        nCh = cadRotY(nCh, nArmSweep);
        nCh = cadRotX(nCh, nSmashPitch);
        objectNormal = normalize(mix(objectNormal, nCh, nChairMask));
      } else if (nLeftMask > 0.001) {
        float nArmDist = max(0.0, position.x - 0.42);
        float nElbowMask = smoothstep(0.10, 0.24, nArmDist);
        float nCurl = (0.68 + nWindUp * 0.22 - nStrike * 0.18) * nElbowMask;
        float lDrop = -1.08 + uCheerAmount * 1.25;
        float lSwing = -0.36 + sin(uIdlePhase * 2.2) * 0.08 + nStrike * 0.72 - nWindUp * 0.35 + uCheerAmount * 0.25;
        vec3 nL = cadRotY(objectNormal, nCurl);
        nL = cadRotZ(nL, lDrop);
        nL = cadRotX(nL, lSwing);
        objectNormal = normalize(mix(objectNormal, nL, nLeftMask));
      }

      // Negative rotY pulls -X (chair shoulder) forward (+Z) during smash
      float nTorsoTwist = sin(uIdlePhase * 1.7) * 0.04 - nStrike * 0.36 + nWindUp * 0.24;
      objectNormal = normalize(cadRotY(objectNormal, nTorsoTwist * nUpper));
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hNorm = clamp((transformed.y - (${minY})) / (${height}), 0.0, 1.0);
      float upperMask = smoothstep(0.34, 0.90, hNorm);
      float headMask = smoothstep(0.74, 0.86, hNorm) * smoothstep(-0.20, -0.05, transformed.x);

      // 1. Right Arm + Red Plastic Chair rigid bash assembly (X < -0.22)
      float cArmBand = (1.0 - smoothstep(-0.38, -0.22, transformed.x)) * smoothstep(0.06, 0.20, transformed.y);
      float cChairBand = (1.0 - smoothstep(-0.50, -0.36, transformed.x)) * smoothstep(-0.35, -0.20, transformed.y);
      float chairMask = max(cArmBand, cChairBand);

      // 2. Free Left Arm brawler guard / counterbalance (+X): uniform 1.0 mask across full forearm/wrist/hand (x >= 0.58)
      float lShoulderBand = smoothstep(0.42, 0.54, transformed.x) * smoothstep(0.12, 0.20, transformed.y) * (1.0 - smoothstep(0.38, 0.50, transformed.y));
      float lPureArmBand = smoothstep(0.52, 0.58, transformed.x) * (1.0 - smoothstep(0.38, 0.50, transformed.y));
      float leftArmMask = max(lShoulderBand, lPureArmBand);

      float windUp = max(0.0, -uAttackSwing);
      float strike = max(0.0, uAttackSwing);

      float armRaise = -0.32 + sin(uIdlePhase * 2.2) * 0.05 + strike * 0.16 - windUp * 0.68 - uCheerAmount * 0.72;
      float armSweep = -0.58 + cos(uIdlePhase * 1.9) * 0.05 - strike * 0.94 + windUp * 0.36 - uCheerAmount * 0.24;
      float smashPitch = 0.12 + sin(uIdlePhase * 2.2) * 0.04 + strike * 0.68 - windUp * 0.28 - uCheerAmount * 0.30;

      if (chairMask > 0.001) {
        vec3 chairShoulder = vec3(-0.26, 0.25, 0.02);
        vec3 dc = transformed - chairShoulder;
        dc = cadRotZ(dc, armRaise);
        dc = cadRotY(dc, armSweep);
        dc = cadRotX(dc, smashPitch);
        vec3 swung = chairShoulder + dc + vec3(strike * 0.08, uCheerAmount * 0.20 + windUp * 0.08, strike * 0.14);
        transformed = mix(transformed, swung, chairMask);
      }

      if (leftArmMask > 0.001) {
        vec3 leftShoulder = vec3(0.42, 0.26, -0.02);
        vec3 leftElbow = vec3(0.60, 0.25, -0.03);
        float armDist = max(0.0, transformed.x - 0.42);
        // Elbow bend finishes cleanly before the wrist (x = 0.52..0.66), so wrist & fingers rotate rigidly
        float lElbowMask = smoothstep(0.10, 0.24, armDist);
        float lCurl = (0.68 + windUp * 0.22 - strike * 0.18) * lElbowMask;
        vec3 lPos = leftElbow + cadRotY(transformed - leftElbow, lCurl);

        vec3 dl = lPos - leftShoulder;
        float lDrop = -1.08 + uCheerAmount * 1.25;
        float lSwing = -0.36 + sin(uIdlePhase * 2.2) * 0.08 + strike * 0.72 - windUp * 0.35 + uCheerAmount * 0.25;
        dl = cadRotZ(dl, lDrop);
        dl = cadRotX(dl, lSwing);
        transformed = mix(transformed, leftShoulder + dl, leftArmMask);
      }

      // 3. Brawler torso twist & forward lunge into the chair smash
      float guardSway = sin(uIdlePhase * 2.0) * 0.03;
      float torsoTwist = (sin(uIdlePhase * 1.7) * 0.04 - strike * 0.36 + windUp * 0.24) * upperMask;
      transformed = cadRotY(transformed, torsoTwist);
      transformed.x += upperMask * guardSway;
      transformed.y += upperMask * sin(uIdlePhase * 3.0) * 0.015;
      transformed.z += upperMask * (strike * 0.24 - windUp * 0.08);
      transformed = cadRotX(transformed, upperMask * (strike * 0.18 - windUp * 0.08));

      // 4. Head bob & stun rattle (excludes held chair)
      if (headMask > 0.001) {
        vec3 neck = vec3(0.10, 0.42, 0.0);
        vec3 hd = transformed - neck;
        hd = cadRotZ(hd, (sin(uIdlePhase * 1.8) * 0.04 + uStunShake * sin(uIdlePhase * 16.0) * 0.20) * headMask);
        hd = cadRotX(hd, (strike * 0.10 - windUp * 0.06) * headMask);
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
