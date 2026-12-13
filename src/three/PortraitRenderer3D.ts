import * as THREE from 'three';
import type { HelperType } from '../config/helpersConfig';
import { createHelperModel } from './CharacterModels';

const portraitCache = new Map<HelperType, string>();
let renderedAll = false;

/**
 * Renders studio-lit 3D portraits directly from the actual in-game 3D Bebum models once,
 * returning cached transparent/warm-backed data URLs for the UI cards & upgrade panels.
 */
export function getHelperPortrait3D(type: HelperType): string | null {
  const existing = portraitCache.get(type);
  if (existing) return existing;
  if (renderedAll || typeof window === 'undefined') return null;

  renderedAll = true;
  let renderer: THREE.WebGLRenderer | null = null;

  try {
    const size = 144;
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 20);
    camera.position.set(1.9, 1.45, 2.35);
    camera.lookAt(0.08, 0.92, 0);

    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x451a03, 1.3);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 2.2);
    key.position.set(3.2, 4.5, 4.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xf59e0b, 1.4);
    rim.position.set(-3.0, 2.2, -2.5);
    scene.add(rim);

    const types: HelperType[] = ['garrafa', 'pedrada', 'trabuco', 'latinha', 'cadeira', 'copo'];
    for (const hType of types) {
      const rig = createHelperModel(hType);
      // Slight angled hero pose facing camera & showing held signature prop
      rig.root.rotation.y = -0.58;
      if (rig.hpBarBg) rig.hpBarBg.visible = false;
      if (rig.hpBarFill) rig.hpBarFill.visible = false;
      scene.add(rig.root);
      renderer.render(scene, camera);
      portraitCache.set(hType, renderer.domElement.toDataURL('image/png'));
      scene.remove(rig.root);
      rig.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  } catch {
    // Graceful SVG fallback in headless / non-WebGL environments
    return null;
  } finally {
    renderer?.dispose();
  }

  return portraitCache.get(type) ?? null;
}
