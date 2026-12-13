import * as THREE from 'three';
import type { HelperType } from '../config/helpersConfig';
import { createHelperModel } from './CharacterModels';
import { isCadeiraModelLoaded, preloadCadeiraModel } from './CadeiraModel';
import { isGarrafaModelLoaded, preloadGarrafaModel } from './GarrafaModel';

const portraitCache = new Map<HelperType, string>();
let failedWebgl = false;
let renderedGarrafaWithGlb = false;
let renderedCadeiraWithGlb = false;
let hooksRegistered = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((cb) => cb());
}

function ensureGlbHooks(): void {
  if (hooksRegistered || typeof window === 'undefined') return;
  hooksRegistered = true;

  if (!isGarrafaModelLoaded()) {
    void preloadGarrafaModel()
      .then(() => {
        renderedGarrafaWithGlb = false;
        portraitCache.delete('garrafa');
        notifyListeners();
      })
      .catch(() => {});
  }

  if (!isCadeiraModelLoaded()) {
    void preloadCadeiraModel()
      .then(() => {
        renderedCadeiraWithGlb = false;
        portraitCache.delete('cadeira');
        notifyListeners();
      })
      .catch(() => {});
  }
}

export function subscribeHelperPortraits(cb: () => void): () => void {
  ensureGlbHooks();
  listeners.add(cb);
  if (isGarrafaModelLoaded() && !renderedGarrafaWithGlb) {
    portraitCache.delete('garrafa');
    queueMicrotask(cb);
  }
  if (isCadeiraModelLoaded() && !renderedCadeiraWithGlb) {
    portraitCache.delete('cadeira');
    queueMicrotask(cb);
  }
  return () => listeners.delete(cb);
}

/**
 * Renders studio-lit 3D portraits directly from the actual in-game 3D Bebum models once,
 * returning cached data URLs for the UI cards & upgrade panels. Automatically re-renders
 * GLB-backed towers once their GLB asset finishes preloading.
 */
export function getHelperPortrait3D(type: HelperType): string | null {
  if (typeof window === 'undefined' || failedWebgl) return null;
  ensureGlbHooks();

  if (type === 'garrafa' && isGarrafaModelLoaded() && !renderedGarrafaWithGlb) {
    portraitCache.delete('garrafa');
  }
  if (type === 'cadeira' && isCadeiraModelLoaded() && !renderedCadeiraWithGlb) {
    portraitCache.delete('cadeira');
  }

  const existing = portraitCache.get(type);
  if (existing) return existing;

  let renderer: THREE.WebGLRenderer | null = null;
  try {
    const size = 144;
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);

    const framingForType: Record<
      HelperType,
      { pos: [number, number, number]; target: [number, number, number]; rotY: number }
    > = {
      // Bust / face + shoulders + signature bottle/chair framing with generous headroom above caps
      garrafa: { pos: [1.38, 1.56, 2.22], target: [0.02, 1.38, 0], rotY: -0.52 },
      cadeira: { pos: [1.46, 1.66, 2.38], target: [-0.04, 1.44, 0], rotY: -0.52 },
      pedrada: { pos: [1.48, 1.36, 2.26], target: [0.02, 1.02, 0], rotY: -0.58 },
      trabuco: { pos: [1.48, 1.36, 2.26], target: [0.02, 1.02, 0], rotY: -0.58 },
      latinha: { pos: [1.48, 1.36, 2.26], target: [0.02, 1.02, 0], rotY: -0.58 },
      copo: { pos: [1.48, 1.36, 2.26], target: [0.02, 1.02, 0], rotY: -0.58 },
    };

    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x451a03, 1.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 2.25);
    key.position.set(3.2, 4.5, 4.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xf59e0b, 1.4);
    rim.position.set(-3.0, 2.2, -2.5);
    scene.add(rim);

    const types: HelperType[] = portraitCache.size === 0
      ? ['garrafa', 'pedrada', 'trabuco', 'latinha', 'cadeira', 'copo']
      : [type];

    for (const hType of types) {
      const framing = framingForType[hType];
      camera.position.set(...framing.pos);
      camera.lookAt(...framing.target);
      camera.updateMatrixWorld();

      const rig = createHelperModel(hType);
      rig.root.rotation.y = framing.rotY;
      if (rig.hpBarBg) rig.hpBarBg.visible = false;
      if (rig.hpBarFill) rig.hpBarFill.visible = false;
      scene.add(rig.root);
      renderer.render(scene, camera);
      portraitCache.set(hType, renderer.domElement.toDataURL('image/png'));
      if (hType === 'garrafa' && isGarrafaModelLoaded()) {
        renderedGarrafaWithGlb = true;
      }
      if (hType === 'cadeira' && isCadeiraModelLoaded()) {
        renderedCadeiraWithGlb = true;
      }
      scene.remove(rig.root);
      rig.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.userData?.sharedGeometry) obj.geometry.dispose();
          if (!obj.userData?.sharedTextures) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        }
      });
    }
  } catch {
    failedWebgl = true;
    return null;
  } finally {
    renderer?.dispose();
  }

  return portraitCache.get(type) ?? null;
}
