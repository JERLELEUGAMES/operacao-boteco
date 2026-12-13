import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface OwnerRigUniforms {
  uIdlePhase: { value: number };
  uWipePhase: { value: number };
  uWipeAmp: { value: number };
  uDrinkAmount: { value: number };
  uHeadTurn: { value: number };
  uHeadNod: { value: number };
  uShockAmount: { value: number };
  uCommandAmount: { value: number };
  uCheerAmount: { value: number };
  uTipTalkAmount: { value: number };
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
    uHeadNod: { value: 0 },
    uShockAmount: { value: 0 },
    uCommandAmount: { value: 0 },
    uCheerAmount: { value: 0 },
    uTipTalkAmount: { value: 0 },
  };
}

function buildRiggedOwnerMesh(
  asset: CachedOwnerAsset,
  uniforms: OwnerRigUniforms
): THREE.Mesh {
  const mat = asset.baseMaterial.clone();
  const minY = asset.rawMinY.toFixed(4);
  const height = Math.max(asset.rawMaxY - asset.rawMinY, 0.001).toFixed(4);

  mat.customProgramCacheKey = () => 'owner-procedural-rig-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uIdlePhase = uniforms.uIdlePhase;
    shader.uniforms.uWipePhase = uniforms.uWipePhase;
    shader.uniforms.uWipeAmp = uniforms.uWipeAmp;
    shader.uniforms.uDrinkAmount = uniforms.uDrinkAmount;
    shader.uniforms.uHeadTurn = uniforms.uHeadTurn;
    shader.uniforms.uHeadNod = uniforms.uHeadNod;
    shader.uniforms.uShockAmount = uniforms.uShockAmount;
    shader.uniforms.uCommandAmount = uniforms.uCommandAmount;
    shader.uniforms.uCheerAmount = uniforms.uCheerAmount;
    shader.uniforms.uTipTalkAmount = uniforms.uTipTalkAmount;

    shader.vertexShader =
      `
      uniform float uIdlePhase;
      uniform float uWipePhase;
      uniform float uWipeAmp;
      uniform float uDrinkAmount;
      uniform float uHeadTurn;
      uniform float uHeadNod;
      uniform float uShockAmount;
      uniform float uCommandAmount;
      uniform float uCheerAmount;
      uniform float uTipTalkAmount;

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
      // Arm rig (handles all of Y=0.12..0.60 of bar_owner_character.glb without cutting off shoulders)
      float nArmMask = smoothstep(0.22, 0.36, abs(position.x)) * smoothstep(0.06, 0.20, position.y) * (1.0 - smoothstep(0.46, 0.66, position.y));
      if (nArmMask > 0.01) {
        float nSide = sign(position.x);
        float nShockOsc = uShockAmount * sin(uIdlePhase * 15.0 + nSide * 1.3) * 0.36;
        float nCmdRight = nSide > 0.0 ? uCommandAmount * (1.12 + sin(uIdlePhase * 7.8) * 0.34) : uCommandAmount * (0.42 + cos(uIdlePhase * 6.0) * 0.24);
        float nTipGesture = uTipTalkAmount * (nSide > 0.0
          ? (0.78 + sin(uIdlePhase * 5.2) * 0.28)
          : (0.46 + cos(uIdlePhase * 4.2) * 0.20));
        float nDrop = -nSide * (0.88 - uCheerAmount * (1.42 + sin(uIdlePhase * 9.0 + nSide) * 0.24) - uShockAmount * (1.18 + sin(uIdlePhase * 14.0) * 0.22) - nTipGesture - nCmdRight - (nSide > 0.0 ? uDrinkAmount * 0.92 : uDrinkAmount * 0.18));
        float nPitch = (nSide > 0.0 ? sin(uWipePhase) * 0.38 : cos(uWipePhase) * 0.18) * uWipeAmp + nShockOsc + (nSide > 0.0 ? uDrinkAmount * 0.65 + uCommandAmount * 0.68 : 0.0);
        vec3 nA = ownerRotZ(objectNormal, nDrop);
        nA = ownerRotX(nA, nPitch);
        objectNormal = normalize(mix(objectNormal, nA, nArmMask));
      }
      if (nHeadMask > 0.01) {
        vec3 nHead = ownerRotY(objectNormal, uHeadTurn);
        nHead = ownerRotX(nHead, uHeadNod - uDrinkAmount * 0.26 - uShockAmount * 0.20);
        objectNormal = normalize(mix(objectNormal, nHead, nHeadMask));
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

      // Arm & elbow rig covering Y = 0.08..0.64 so whole arm animates dynamically without ever freezing
      float armHoriz = smoothstep(0.22, 0.36, abs(transformed.x));
      float elbowFlex = smoothstep(0.42, 0.72, abs(transformed.x));
      float armVert = smoothstep(0.06, 0.20, transformed.y) * (1.0 - smoothstep(0.46, 0.66, transformed.y));
      float armMask = armHoriz * armVert;

      if (armMask > 0.001) {
        vec3 shoulder = vec3(sideSign * 0.28, 0.36, 0.0);
        vec3 elbow = vec3(sideSign * 0.56, 0.36, 0.0);

        // Forearm bends forward naturally toward viewer/counter when gesturing, drinking or terrified
        float elbowAngle = (
          uTipTalkAmount * (0.48 + sin(uIdlePhase * 5.2) * 0.18) +
          uWipeAmp * (sideSign > 0.0 ? 0.52 + cos(uWipePhase) * 0.22 : 0.22) +
          uCommandAmount * (sideSign > 0.0 ? 0.42 + sin(uIdlePhase * 7.8) * 0.25 : 0.28) +
          uDrinkAmount * (sideSign > 0.0 ? 0.78 : 0.12) +
          uShockAmount * (0.55 + sin(uIdlePhase * 15.0 + sideSign) * 0.24) +
          uCheerAmount * 0.35
        ) * elbowFlex;
        vec3 armPos = elbow + ownerRotY(transformed - elbow, sideSign * elbowAngle);
        vec3 d = armPos - shoulder;

        float tipRaise = uTipTalkAmount * (sideSign > 0.0
          ? (0.78 + sin(uIdlePhase * 5.2) * 0.28)
          : (0.46 + cos(uIdlePhase * 4.2) * 0.20));
        float cmdRaise = sideSign > 0.0
          ? uCommandAmount * (1.12 + sin(uIdlePhase * 7.8) * 0.34)
          : uCommandAmount * (0.42 + cos(uIdlePhase * 6.0) * 0.24);
        float shockRaise = uShockAmount * (1.18 + sin(uIdlePhase * 14.0 + sideSign * 1.1) * 0.28);
        float cheerRaise = uCheerAmount * (1.42 + sin(uIdlePhase * 9.0 + sideSign) * 0.26);

        float raiseAngle = cheerRaise + shockRaise + tipRaise + cmdRaise + (sideSign > 0.0 ? uDrinkAmount * 0.92 : uDrinkAmount * 0.18);
        float dropZ = -sideSign * (0.88 - raiseAngle);

        float wipeSwing = (sideSign > 0.0 ? sin(uWipePhase) * 0.40 : cos(uWipePhase) * 0.18) * uWipeAmp;
        float shockWave = uShockAmount * sin(uIdlePhase * 15.0 + sideSign * 1.3) * 0.36;
        float cmdWave = sideSign > 0.0 ? uCommandAmount * (0.68 + cos(uIdlePhase * 7.8) * 0.35) : uCommandAmount * sin(uIdlePhase * 5.5) * 0.26;
        float pitchX =
          wipeSwing +
          shockWave +
          cmdWave +
          (sideSign > 0.0 ? uDrinkAmount * 0.65 : 0.0) +
          uTipTalkAmount * (sideSign > 0.0
            ? (0.55 + cos(uIdlePhase * 4.6) * 0.26)
            : (0.34 + sin(uIdlePhase * 3.8) * 0.18)) +
          uCheerAmount * sin(uIdlePhase * 8.6 + sideSign) * 0.36;

        d = ownerRotZ(d, dropZ);
        d = ownerRotX(d, pitchX);
        transformed = mix(transformed, shoulder + d, armMask);
      }

      // Expressive upper-body lean, twist & natural breathing
      float torsoTwist = upperMask * (
        sin(uWipePhase) * 0.075 * uWipeAmp +
        uTipTalkAmount * sin(uIdlePhase * 2.6) * 0.11 +
        uCommandAmount * sin(uIdlePhase * 4.0) * 0.08
      );
      transformed = ownerRotY(transformed, torsoTwist);
      transformed.x += upperMask * (sin(uWipePhase) * 0.032 * uWipeAmp + uTipTalkAmount * sin(uIdlePhase * 2.1) * 0.025);
      transformed.y += upperMask * (sin(uIdlePhase * 2.4) * 0.016 + abs(sin(uIdlePhase * 4.8)) * 0.012 * uTipTalkAmount);
      transformed.z += upperMask * (uTipTalkAmount * 0.032 + uCommandAmount * 0.045 - uShockAmount * 0.035);

      // Head turning + expressive nodding/tilting when talking or reacting
      if (headMask > 0.001) {
        vec3 neck = vec3(0.0, 0.36, 0.0);
        vec3 hd = transformed - neck;
        hd = ownerRotZ(hd, (uTipTalkAmount * sin(uIdlePhase * 2.3) * 0.09 + uCheerAmount * sin(uIdlePhase * 5.0) * 0.06) * headMask);
        hd = ownerRotY(hd, (uHeadTurn + uTipTalkAmount * sin(uIdlePhase * 1.9) * 0.16) * headMask);
        hd = ownerRotX(hd, (uHeadNod - uDrinkAmount * 0.28 - uShockAmount * 0.22 + uTipTalkAmount * sin(uIdlePhase * 5.4) * 0.08) * headMask);
        transformed = neck + hd;
      }

      // Shock recoil stretch
      float shockStretch = 1.0 + uShockAmount * 0.065;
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
