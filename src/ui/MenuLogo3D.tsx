import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let logoModelPromise: Promise<THREE.Group> | null = null;

function loadOperacaoBotecoLogo(): Promise<THREE.Group> {
  if (logoModelPromise) return logoModelPromise;

  logoModelPromise = new Promise<THREE.Group>((resolve, reject) => {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      `${import.meta.env.BASE_URL}models/operacao_boteco.glb`,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 3.55 / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));

        model.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                m.envMapIntensity = 1.35;
                m.metalness = Math.min(m.metalness, 0.7);
                m.needsUpdate = true;
              }
            }
          }
        });

        dracoLoader.dispose();
        resolve(model);
      },
      undefined,
      (err) => {
        dracoLoader.dispose();
        logoModelPromise = null;
        console.error('Failed to load operacao_boteco.glb:', err);
        reject(err);
      }
    );
  });

  return logoModelPromise;
}

export const MenuLogo3D: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(300, host.clientWidth || 440);
    const height = Math.max(170, host.clientHeight || 188);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50);
    camera.position.set(0, 0.04, 4.35);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setStatus('error');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    const hemi = new THREE.HemisphereLight(0xfef08a, 0x3b1d0a, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(3, 5, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfde68a, 1.0);
    fillLight.position.set(-4, 1.5, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf59e0b, 1.4);
    rimLight.position.set(-4, 2, -4);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let disposed = false;

    loadOperacaoBotecoLogo()
      .then((model) => {
        if (disposed) return;
        pivot.clear();
        pivot.add(model);
        setStatus('loaded');
      })
      .catch(() => {
        if (!disposed) {
          setStatus('error');
        }
      });

    let rafId = 0;
    const start = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      const t = (now - start) / 1000;
      pivot.rotation.y = Math.sin(t * 0.9) * 0.22;
      pivot.rotation.x = Math.sin(t * 0.7) * 0.05;
      pivot.position.y = Math.sin(t * 2.0) * 0.06;
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      // Keep cached geometry/materials intact across StrictMode / menu re-entries
      pivot.clear();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="menu-logo-3d-wrap" data-logo-state={status}>
      <div ref={hostRef} className="menu-logo-3d-canvas" />
      {status !== 'loaded' && (
        <div className="menu-logo-fallback">
          <h1 className="menu-title">OPERAÇÃO BOTECO</h1>
        </div>
      )}
    </div>
  );
};
