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

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setStatus('error');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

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

    let rafId = 0;
    let lastFrame = -1;
    const start = performance.now();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const animate = (now: number) => {
      if (disposed) return;
      const seconds = (now - start) / 1000;
      const frame = Math.floor(seconds * 30);
      if (frame !== lastFrame) {
        lastFrame = frame;
        pivot.rotation.y = Math.sin(seconds * 0.9) * 0.22;
        pivot.rotation.x = Math.sin(seconds * 0.7) * 0.05;
        pivot.position.y = Math.sin(seconds * 2.0) * 0.06;
        renderer.render(scene, camera);
      }
      rafId = window.requestAnimationFrame(animate);
    };

    const fitLogo = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.position.set(0, 0.04, Math.max(4.35, 7 / camera.aspect));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (pivot.children.length > 0) renderer.render(scene, camera);
    };
    const sizeObserver = new ResizeObserver(fitLogo);
    sizeObserver.observe(host);

    loadOperacaoBotecoLogo()
      .then((model) => {
        if (disposed) return;
        pivot.add(model);
        fitLogo();
        setStatus('loaded');
        if (!reducedMotion.matches) rafId = window.requestAnimationFrame(animate);
      })
      .catch(() => {
        if (!disposed) setStatus('error');
      });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      sizeObserver.disconnect();
      // Keep cached geometry/materials intact across StrictMode / menu re-entries
      pivot.clear();
      envRT.dispose();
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
