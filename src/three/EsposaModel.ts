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
        baseMaterial.metalness = Math.min(baseMaterial.metalness ?? 0, 0.22);
        baseMaterial.roughness = Math.max(baseMaterial.roughness ?? 0.65, 0.58);
        baseMaterial.envMapIntensity = 1.05;
        // The mesh is sealed (0 open edges), so render front faces only:
        // DoubleSide would expose dark interior faces wherever the rig bends.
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
  mat.customProgramCacheKey = () => 'esposa-procedural-rig-v2';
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

      vec3 esposaRotX(vec3 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
      }

      vec3 esposaRotY(vec3 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
      }

      vec3 esposaRotZ(vec3 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
      }
      ` + shader.vertexShader;

    // Rotate vertex normals alongside the arm & torso rig so lighting stays accurate
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float nSideSign = sign(position.x);
      float nStride = sin(uWalkPhase);
      float nHNorm = clamp((position.y - (${minY})) / (${height}), 0.0, 1.0);
      float nUpperMask = smoothstep(0.32, 0.92, nHNorm);

      float nArmHoriz = smoothstep(0.24, 0.36, abs(position.x));
      float nArmVert = smoothstep(0.06, 0.17, position.y) * smoothstep(0.52, 0.38, position.y);
      float nArmMask = nArmHoriz * nArmVert;

      if (nArmMask > 0.001) {
        float nArmDist = max(0.0, abs(position.x) - 0.27);
        float nElbowMask = smoothstep(0.22, 0.42, nArmDist);
        float nElbowCurl = (0.36 + max(0.0, -nSideSign * nStride) * 0.24 * uWalkAmp + uAttackSwing * 0.52) * nElbowMask;
        float nDropZ = -nSideSign * (1.06 - uAttackSwing * 0.38);
        float nSwingX = -nSideSign * nStride * 0.56 * uWalkAmp + uAttackSwing * 1.18;

        vec3 nArm = esposaRotY(objectNormal, nSideSign * nElbowCurl);
        nArm = esposaRotZ(nArm, nDropZ);
        nArm = esposaRotX(nArm, nSwingX);
        objectNormal = normalize(mix(objectNormal, nArm, nArmMask));
      }

      float nTwist = -nStride * nUpperMask * 0.20 * uWalkAmp;
      objectNormal = normalize(esposaRotY(objectNormal, nTwist));
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hNorm = clamp((transformed.y - (${minY})) / (${height}), 0.0, 1.0);
      float sideSign = sign(transformed.x);
      float stride = sin(uWalkPhase);
      float legMask = smoothstep(0.46, 0.05, hNorm);
      float upperMask = smoothstep(0.32, 0.92, hNorm);
      float hipMask = sin(hNorm * 3.14159);

      // 1. Arm & Elbow Rig (drops arms from T-pose and swings opposite to legs)
      float armHoriz = smoothstep(0.24, 0.36, abs(transformed.x));
      float armVert = smoothstep(0.06, 0.17, transformed.y) * smoothstep(0.52, 0.38, transformed.y);
      float armMask = armHoriz * armVert;

      if (armMask > 0.001) {
        vec3 shoulder = vec3(sideSign * 0.27, 0.27, 0.0);
        vec3 elbow = vec3(sideSign * 0.55, 0.27, 0.0);
        float armDist = max(0.0, abs(transformed.x) - 0.27);
        float elbowMask = smoothstep(0.22, 0.42, armDist);

        // Bend forearm forward naturally around elbow
        float elbowCurl = (0.36 + max(0.0, -sideSign * stride) * 0.24 * uWalkAmp + uAttackSwing * 0.52) * elbowMask;
        vec3 armPos = elbow + esposaRotY(transformed - elbow, sideSign * elbowCurl);

        // Lower arm from T-pose down beside torso, then swing forward/back from shoulder
        vec3 dShoulder = armPos - shoulder;
        float dropZ = -sideSign * (1.06 - uAttackSwing * 0.38);
        float swingX = -sideSign * stride * 0.56 * uWalkAmp + uAttackSwing * 1.18;
        dShoulder = esposaRotZ(dShoulder, dropZ);
        dShoulder = esposaRotX(dShoulder, swingX);

        transformed = mix(transformed, shoulder + dShoulder, armMask);
      }

      // 2. Alternating left/right foot step & lift on lower half
      transformed.z += sideSign * stride * legMask * 0.23 * uWalkAmp;
      transformed.y += max(0.0, sideSign * stride) * legMask * 0.14 * uWalkAmp;

      // 3. Hip sway & counter-twisting upper torso/shoulders
      transformed.x += stride * hipMask * 0.07 * uWalkAmp;
      float twist = -stride * upperMask * 0.20 * uWalkAmp;
      transformed = esposaRotY(transformed, twist);

      // 4. Attack lunge whip forward + downward slam
      transformed.z += upperMask * uAttackSwing * 0.34;
      transformed.y -= upperMask * uAttackSwing * 0.10;

      // 5. Sluggish shiver when slowed in beer puddle
      transformed.x += sin(uWalkPhase * 2.2 + hNorm * 4.0) * uSlowAmount * 0.025;

      // 6. Impact squash & stretch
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
