import * as THREE from 'three';
import type { WeatherType } from '../game/types';

interface WeatherPreset {
  skyColor: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  dirColor: THREE.Color;
  dirIntensity: number;
  rainOpacity: number;
  sunMotesOpacity: number;
  paverRoughness: number;
}

const PRESETS: Record<WeatherType, WeatherPreset> = {
  sol: {
    skyColor: new THREE.Color(0x5b8fd4),
    hemiSky: new THREE.Color(0xdbeafe),
    hemiGround: new THREE.Color(0x7c5840),
    hemiIntensity: 1.25,
    dirColor: new THREE.Color(0xfff3d1),
    dirIntensity: 1.55,
    rainOpacity: 0,
    sunMotesOpacity: 0.5,
    paverRoughness: 0.84,
  },
  noite: {
    skyColor: new THREE.Color(0x1b1d36),
    hemiSky: new THREE.Color(0x8fa8ff),
    hemiGround: new THREE.Color(0x3b261d),
    hemiIntensity: 0.95,
    dirColor: new THREE.Color(0xdbeafe),
    dirIntensity: 1.15,
    rainOpacity: 0,
    sunMotesOpacity: 0,
    paverRoughness: 0.82,
  },
  chuva: {
    skyColor: new THREE.Color(0x263147),
    hemiSky: new THREE.Color(0x94a3b8),
    hemiGround: new THREE.Color(0x2d2420),
    hemiIntensity: 0.85,
    dirColor: new THREE.Color(0xbae6fd),
    dirIntensity: 0.85,
    rainOpacity: 0.42,
    sunMotesOpacity: 0,
    paverRoughness: 0.44,
  },
  tempestade: {
    skyColor: new THREE.Color(0x121728),
    hemiSky: new THREE.Color(0x64748b),
    hemiGround: new THREE.Color(0x1e1918),
    hemiIntensity: 0.72,
    dirColor: new THREE.Color(0x93c5fd),
    dirIntensity: 0.68,
    rainOpacity: 0.65,
    sunMotesOpacity: 0,
    paverRoughness: 0.34,
  },
};

export class WeatherSystem {
  public readonly root = new THREE.Group();
  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private readonly dropCount = 420;

  private sunPoints: THREE.Points;
  private sunMat: THREE.PointsMaterial;
  private sunPositions: Float32Array;
  private readonly moteCount = 90;

  private splashRings: Array<{ mesh: THREE.Mesh; phase: number; speed: number }> = [];
  private lightningTimer = 6.5;
  private lightningFlash = 0;

  constructor() {
    // 1. Rain LineSegments (single draw call!)
    this.rainPositions = new Float32Array(this.dropCount * 6);
    for (let i = 0; i < this.dropCount; i++) {
      const x = (Math.random() - 0.5) * 24;
      const y = Math.random() * 14;
      const z = (Math.random() - 0.5) * 16;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x - 0.14;
      this.rainPositions[idx + 4] = y - 0.55;
      this.rainPositions[idx + 5] = z + 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc7e6ff,
      transparent: true,
      opacity: 0,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.root.add(this.rainLines);

    // 2. Ground Splash Rings (lightweight subtle puddles during rain)
    const ringGeo = new THREE.RingGeometry(0.08, 0.14, 12);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((Math.random() - 0.5) * 15, 0.036, (Math.random() - 0.5) * 9);
      this.root.add(mesh);
      this.splashRings.push({ mesh, phase: Math.random(), speed: 1.4 + Math.random() * 0.8 });
    }

    // 3. Sun Warm Golden Motes
    this.sunPositions = new Float32Array(this.moteCount * 3);
    for (let i = 0; i < this.moteCount; i++) {
      this.sunPositions[i * 3] = (Math.random() - 0.5) * 20;
      this.sunPositions[i * 3 + 1] = 0.5 + Math.random() * 6;
      this.sunPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const sunGeo = new THREE.BufferGeometry();
    sunGeo.setAttribute('position', new THREE.BufferAttribute(this.sunPositions, 3));
    this.sunMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.1,
      transparent: true,
      opacity: 0,
    });
    this.sunPoints = new THREE.Points(sunGeo, this.sunMat);
    this.sunPoints.frustumCulled = false;
    this.root.add(this.sunPoints);
  }

  public update(
    dt: number,
    weather: WeatherType,
    scene: THREE.Scene,
    hemi: THREE.HemisphereLight,
    dirLight: THREE.DirectionalLight,
    paverMats: THREE.MeshStandardMaterial[],
    onThunder?: () => void
  ): void {
    const preset = PRESETS[weather];
    const blend = Math.min(1, dt * 1.8);

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(preset.skyColor, blend);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.lerp(preset.skyColor, blend);
    }

    hemi.color.lerp(preset.hemiSky, blend);
    hemi.groundColor.lerp(preset.hemiGround, blend);
    hemi.intensity += (preset.hemiIntensity - hemi.intensity) * blend;

    // Moderate storm lightning flash
    if (weather === 'tempestade') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 6;
        this.lightningFlash = 1.0;
        onThunder?.();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }

    dirLight.color.lerp(preset.dirColor, blend);
    const targetDirIntensity = preset.dirIntensity + this.lightningFlash * 1.9;
    dirLight.intensity += (targetDirIntensity - dirLight.intensity) * Math.min(1, dt * 12);

    for (const m of paverMats) {
      m.roughness += (preset.paverRoughness - m.roughness) * blend;
    }

    const targetEnvIntensity =
      weather === 'sol'
        ? 0.85
        : weather === 'chuva'
        ? 0.74
        : weather === 'tempestade'
        ? 0.62 + this.lightningFlash * 0.55
        : 0.52;
    scene.environmentIntensity += (targetEnvIntensity - scene.environmentIntensity) * blend;

    // Rain update
    this.rainMat.opacity += (preset.rainOpacity - this.rainMat.opacity) * blend;
    this.rainLines.visible = this.rainMat.opacity > 0.02;
    if (this.rainLines.visible) {
      const fallSpeed = weather === 'tempestade' ? 20 : 14;
      for (let i = 0; i < this.dropCount; i++) {
        const idx = i * 6;
        this.rainPositions[idx] -= fallSpeed * 0.14 * dt;
        this.rainPositions[idx + 1] -= fallSpeed * dt;
        this.rainPositions[idx + 2] += fallSpeed * 0.06 * dt;

        if (this.rainPositions[idx + 1] < 0) {
          this.rainPositions[idx] = (Math.random() - 0.5) * 24;
          this.rainPositions[idx + 1] = 12 + Math.random() * 3;
          this.rainPositions[idx + 2] = (Math.random() - 0.5) * 16;
        }
        this.rainPositions[idx + 3] = this.rainPositions[idx] - 0.14;
        this.rainPositions[idx + 4] = this.rainPositions[idx + 1] - 0.55;
        this.rainPositions[idx + 5] = this.rainPositions[idx + 2] + 0.08;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Ground splash rings
    for (const s of this.splashRings) {
      s.mesh.visible = this.rainLines.visible;
      if (!s.mesh.visible) continue;
      s.phase += dt * s.speed;
      if (s.phase >= 1) {
        s.phase = 0;
        s.mesh.position.set((Math.random() - 0.5) * 15, 0.036, (Math.random() - 0.5) * 9);
      }
      s.mesh.scale.setScalar(0.5 + s.phase * 1.4);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity =
        (1 - s.phase) * this.rainMat.opacity * 0.65;
    }

    // Sun motes
    this.sunMat.opacity += (preset.sunMotesOpacity - this.sunMat.opacity) * blend;
    this.sunPoints.visible = this.sunMat.opacity > 0.02;
    if (this.sunPoints.visible) {
      for (let i = 0; i < this.moteCount; i++) {
        this.sunPositions[i * 3 + 1] += Math.sin(dt * 2 + i) * 0.01 + dt * 0.2;
        if (this.sunPositions[i * 3 + 1] > 6.8) {
          this.sunPositions[i * 3 + 1] = 0.5;
        }
      }
      (this.sunPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.sunPoints.geometry.dispose();
    this.sunMat.dispose();
    if (this.splashRings.length > 0) {
      this.splashRings[0].mesh.geometry.dispose();
      for (const s of this.splashRings) {
        (s.mesh.material as THREE.Material).dispose();
      }
    }
  }
}
