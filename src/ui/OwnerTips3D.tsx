import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createOwnerModel } from '../three/CharacterModels';
import { updateOwnerTipsAnimation, type OwnerTipMood } from '../three/Animations';

interface OwnerTips3DProps {
  mood: OwnerTipMood;
  pulseKey?: number;
}

export const OwnerTips3D: React.FC<OwnerTips3DProps> = ({ mood, pulseKey = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef<OwnerTipMood>(mood);
  const pulseRef = useRef<number>(0);
  const [fallback, setFallback] = useState(false);

  moodRef.current = mood;

  useEffect(() => {
    if (pulseKey > 0) {
      pulseRef.current = 1;
    }
  }, [pulseKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(124, 132, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.24;
    } catch {
      setFallback(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(27, 124 / 132, 0.1, 15);
    camera.position.set(0.1, 1.38, 3.12);
    camera.lookAt(0, 1.16, 0);

    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x4a1d06, 1.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 2.3);
    key.position.set(2.2, 3.8, 3.6);
    scene.add(key);

    const warmFill = new THREE.DirectionalLight(0xfbbf24, 1.15);
    warmFill.position.set(-2.4, 2.0, 2.0);
    scene.add(warmFill);

    const rim = new THREE.DirectionalLight(0xf59e0b, 1.35);
    rim.position.set(-1.6, 2.8, -2.5);
    scene.add(rim);

    const rig = createOwnerModel();
    // body already rotates +PI/2; slight -0.22 faces the owner directly toward the viewer with a friendly 3/4 angle
    rig.root.rotation.y = -0.22;
    scene.add(rig.root);

    let rafId = 0;
    let disposed = false;
    let lastRender = 0;
    let prevTs = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastRender < 32) return; // ~30 fps keeps UI super light
      const dt = Math.min(0.08, (now - prevTs) / 1000);
      prevTs = now;
      lastRender = now;
      elapsed += dt;

      if (pulseRef.current > 0) {
        pulseRef.current = Math.max(0, pulseRef.current - dt * 1.4);
      }

      updateOwnerTipsAnimation(rig, moodRef.current, elapsed, pulseRef.current);
      renderer?.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      rig.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.userData.sharedGeometry) obj.geometry.dispose();
          if (!obj.userData.sharedTextures) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        }
      });
      renderer?.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className="owner-tips-fallback" aria-hidden="true">
        🍺
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={124}
      height={132}
      className="owner-tips-canvas"
      aria-hidden="true"
    />
  );
};
