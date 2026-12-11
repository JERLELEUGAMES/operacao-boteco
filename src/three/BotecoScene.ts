import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { COOLER_BARRICADE_X, COOLER_CRATE_HP, COOLER_ICE_X } from '../config/coolerConfig';
import {
  logicalToWorldX,
  rowToWorldZ,
} from '../config/gameConfig';
import type { HelperType } from '../config/helpersConfig';
import type { GameEngine } from '../game/GameEngine';
import type { GameEventPayload } from '../game/types';
import {
  updateEnemyAnimation,
  updateFriendAnimation,
  updateHelperAnimation,
  updateOwnerAnimation,
} from './Animations';
import {
  createBeerPuddleModel,
  createEnemyModel,
  createGorjetaModel,
  createHelperModel,
  createProjectileModel,
  type CharacterRig,
} from './CharacterModels';
import { buildCoolerProps } from './CoolerProps';
import { EffectsManager } from './EffectsManager';
import { preloadEsposaModel } from './EsposaModel';
import { buildLaneMarkers } from './LaneMarkers';
import { buildBotecoMap, type BotecoMapHandles } from './MapBuilder';
import { buildSidewalkProps } from './SidewalkProps';
import { WeatherSystem } from './WeatherSystem';

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
}

export class BotecoScene {
  private container: HTMLElement;
  private engine: GameEngine;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mapHandles: BotecoMapHandles;
  private effects = new EffectsManager();
  private weatherSystem = new WeatherSystem();
  private coolerProps = buildCoolerProps();
  private laneMarkers = buildLaneMarkers();
  private sidewalkProps = buildSidewalkProps();
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private barWarmLight!: THREE.PointLight;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private onThunder?: () => void;

  private helperRigs = new Map<string, CharacterRig>();
  private enemyRigs = new Map<string, CharacterRig>();
  private projectileMeshes = new Map<string, THREE.Group>();
  private puddleMeshes = new Map<string, THREE.Group>();
  private pickupMeshes = new Map<string, THREE.Group>();

  private ghostPreview: CharacterRig | null = null;
  private ghostType: HelperType | null = null;
  private menuShowcaseGroup = new THREE.Group();
  private menuWaiters: CharacterRig[] = [];

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private hoveredTile: { row: number; col: number } | null = null;
  private elapsed = 0;

  // 360-degree Spherical Orbit Camera State
  private readonly orbitTarget = new THREE.Vector3(-0.9, 0.55, -0.35);
  private defaultAzimuth = -0.02;
  private defaultPolar = 0.81;
  private defaultDistance = 28.8;
  private azimuth = -0.02;
  private targetAzimuth = -0.02;
  private polar = 0.81;
  private targetPolar = 0.81;
  private distance = 28.8;
  private targetDistance = 28.8;
  private autoOrbit360 = false;

  private boardPointerId: number | null = null;
  private touchPoints = new Map<number, { x: number; y: number }>();
  private multiTouch = false;
  private pinchDistance = 0;
  private resizeObserver: ResizeObserver | null = null;
  private pointerDownButton = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerPos = { x: 0, y: 0 };
  private isDraggingOrbit = false;

  constructor(container: HTMLElement, engine: GameEngine, onThunder?: () => void) {
    this.container = container;
    this.engine = engine;
    this.onThunder = onThunder;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b1d36);
    this.scene.fog = new THREE.Fog(0x1b1d36, 36, 74);

    this.camera = new THREE.PerspectiveCamera(
      30,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      110
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    // Subtle PBR environment light for GLB characters + async preloading
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.55;
    roomEnv.dispose();
    pmrem.dispose();
    void preloadEsposaModel();

    this.setupLights();
    this.mapHandles = buildBotecoMap();
    this.scene.add(this.mapHandles.root);
    this.scene.add(this.effects.root);
    this.scene.add(this.weatherSystem.root);
    this.scene.add(this.coolerProps.root, this.laneMarkers.root, this.sidewalkProps.root);

    this.buildMenuShowcase();
    this.scene.add(this.menuShowcaseGroup);

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      0.24, // subtle cinematic bloom strength
      0.42, // radius
      0.88  // threshold: only neon signs, bulbs & fire embers bloom
    );
    this.composer.addPass(bloomPass);
    this.composer.addPass(new OutputPass());

    this.updateCameraFraming();
    this.bindEvents();
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0x8fa8ff, 0x3b261d, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xdbeafe, 1.15);
    this.dirLight.position.set(10, 20, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 55;
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 14;
    this.dirLight.shadow.camera.bottom = -14;
    this.scene.add(this.dirLight);

    // Warm rim directional light from behind-left for depth & silhouette pop
    const rimDir = new THREE.DirectionalLight(0xffb74d, 0.45);
    rimDir.position.set(-14, 9, -12);
    this.scene.add(rimDir);

    // Warm golden boteco counter & shelf glow
    this.barWarmLight = new THREE.PointLight(0xffb74d, 7.6, 16);
    this.barWarmLight.position.set(-8.9, 3.0, -1.0);
    this.scene.add(this.barWarmLight);

    // Warm string-light patio spill
    const patioFill = new THREE.PointLight(0xffcc80, 4.4, 26);
    patioFill.position.set(-1.5, 5.2, -3.5);
    this.scene.add(patioFill);

    // Warm entrance gate lantern on the right
    const gateWarmLight = new THREE.PointLight(0xfbbf24, 4.6, 13);
    gateWarmLight.position.set(9.2, 3.3, 0);
    this.scene.add(gateWarmLight);

    // Subtle warm bounce on foreground sidewalk & tables
    const sidewalkBounce = new THREE.PointLight(0xf59e0b, 2.8, 15);
    sidewalkBounce.position.set(1.2, 2.2, 5.2);
    this.scene.add(sidewalkBounce);

    // Cool cyan beverage freezer spill
    const freezerLight = new THREE.PointLight(0x7dd3fc, 3.6, 7.5);
    freezerLight.position.set(-8.2, 1.6, -4.3);
    this.scene.add(freezerLight);
  }

  private buildMenuShowcase(): void {
    // Showcase 3 animated Bebuns on the dungeon field while on the main menu
    const types: Array<{ type: HelperType; row: number; col: number }> = [
      { type: 'garrafa', row: 1, col: 1 },
      { type: 'cadeira', row: 2, col: 3 },
      { type: 'copo', row: 3, col: 2 },
    ];
    for (const item of types) {
      const rig = createHelperModel(item.type);
      rig.root.position.set(logicalToWorldX(item.col + 0.5), 0.04, rowToWorldZ(item.row));
      this.menuShowcaseGroup.add(rig.root);
      this.menuWaiters.push(rig);
    }
  }

  public updateCameraFraming(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;

    const distScale = aspect < 1.35 ? 1.35 / aspect : 1.0;
    const baseDist = 27.5 * Math.min(1.45, distScale);
    const defOffset = new THREE.Vector3(-0.4, baseDist * 0.72, baseDist * 0.76);
    this.defaultDistance = defOffset.length();
    this.defaultPolar = Math.acos(defOffset.y / this.defaultDistance);
    this.defaultAzimuth = Math.atan2(defOffset.x, defOffset.z);

    if (Math.abs(this.azimuth - this.defaultAzimuth) < 0.05) {
      this.azimuth = this.defaultAzimuth;
      this.targetAzimuth = this.defaultAzimuth;
      this.polar = this.defaultPolar;
      this.targetPolar = this.defaultPolar;
      this.distance = this.defaultDistance;
      this.targetDistance = this.defaultDistance;
    }

    this.applyCameraSpherical();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  private applyCameraSpherical(): void {
    const sinPhi = Math.sin(this.polar);
    const ox = this.distance * sinPhi * Math.sin(this.azimuth);
    const oy = this.distance * Math.cos(this.polar);
    const oz = this.distance * sinPhi * Math.cos(this.azimuth);
    this.camera.position.set(
      this.orbitTarget.x + ox,
      this.orbitTarget.y + oy,
      this.orbitTarget.z + oz
    );
    this.camera.lookAt(this.orbitTarget);
  }

  public toggleAutoOrbit360(): boolean {
    this.autoOrbit360 = !this.autoOrbit360;
    return this.autoOrbit360;
  }

  public isAutoOrbiting(): boolean {
    return this.autoOrbit360;
  }

  public resetCameraView(): void {
    this.autoOrbit360 = false;
    this.targetAzimuth = this.defaultAzimuth;
    this.targetPolar = this.defaultPolar;
    this.targetDistance = this.defaultDistance;
  }

  public nudgeOrbit(deltaAzimuth: number): void {
    this.autoOrbit360 = false;
    this.targetAzimuth += deltaAzimuth;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('lostpointercapture', this.onPointerCancel);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenu);
    this.resizeObserver = new ResizeObserver(this.onResize);
    this.resizeObserver.observe(this.container);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.setZoomDistance(this.targetDistance + e.deltaY * 0.015);
  };

  private setZoomDistance(distance: number): void {
    const maxDistance = this.camera.aspect < 1 ? this.defaultDistance * 1.6 : 38;
    this.targetDistance = Math.min(maxDistance, Math.max(15, distance));
  }

  private getPinchDistance(): number {
    const [first, second] = this.touchPoints.values();
    return first && second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
  };

  private onResize = (): void => {
    this.updateCameraFraming();
  };

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerLeave = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') this.onPointerCancel(e);
  };

  private onPointerCancel = (e: PointerEvent): void => {
    this.finishPointer(e);
    this.hoveredTile = null;
    this.mapHandles.hoverHighlight.visible = false;
    if (this.ghostPreview) {
      this.ghostPreview.root.visible = false;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.touchPoints.has(e.pointerId)) {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.multiTouch) {
        const distance = this.getPinchDistance();
        if (distance > 0 && this.pinchDistance > 0) {
          this.setZoomDistance(this.targetDistance * this.pinchDistance / distance);
        }
        this.pinchDistance = distance;
        return;
      }
    }

    if (this.boardPointerId === e.pointerId) {
      const dx = e.clientX - this.lastPointerPos.x;
      const dy = e.clientY - this.lastPointerPos.y;
      const distFromDown = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      const canLeftOrbit = this.pointerDownButton === 0 && (!this.engine.selectedCard || e.pointerType === 'touch');
      const isOrbitButton = this.pointerDownButton === 2 || this.pointerDownButton === 1;

      if ((isOrbitButton || canLeftOrbit) && (this.isDraggingOrbit || distFromDown > 8)) {
        this.isDraggingOrbit = true;
        this.autoOrbit360 = false;
        this.targetAzimuth -= dx * 0.008;
        this.targetPolar = Math.min(1.32, Math.max(0.32, this.targetPolar - dy * 0.006));
        this.renderer.domElement.style.cursor = 'grabbing';
        this.lastPointerPos = { x: e.clientX, y: e.clientY };
        return;
      }
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
    }

    if (this.engine.phase !== 'playing') {
      this.hoveredTile = null;
      this.mapHandles.hoverHighlight.visible = false;
      return;
    }

    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // Check pickups first for cursor hint
    const pickupTargets = Array.from(this.pickupMeshes.values());
    const pickupHits = this.raycaster.intersectObjects(pickupTargets, true);
    if (pickupHits.length > 0) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.hoveredTile = null;
      return;
    }

    const tileObjects = this.mapHandles.tileMeshes.flat();
    const hits = this.raycaster.intersectObjects(tileObjects, false);
    if (hits.length > 0) {
      const { row, col } = hits[0].object.userData as { row: number; col: number };
      this.hoveredTile = { row, col };
      this.renderer.domElement.style.cursor = this.engine.selectedCard
        ? 'crosshair'
        : this.engine.getHelperAt(row, col)
        ? 'pointer'
        : 'default';
    } else {
      this.hoveredTile = null;
      this.renderer.domElement.style.cursor = 'default';
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.renderer.domElement.setPointerCapture(e.pointerId);
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size > 1) {
        this.multiTouch = true;
        this.autoOrbit360 = false;
        this.hoveredTile = null;
        this.pinchDistance = this.getPinchDistance();
      }
    }

    if (this.boardPointerId !== null || this.multiTouch) return;
    this.boardPointerId = e.pointerId;
    this.pointerDownButton = e.button;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    this.isDraggingOrbit = false;
  };

  private finishPointer(e: PointerEvent): void {
    if (e.pointerId === this.boardPointerId) {
      this.boardPointerId = null;
      this.isDraggingOrbit = false;
    }
    if (this.touchPoints.delete(e.pointerId)) {
      this.pinchDistance = this.getPinchDistance();
      if (this.touchPoints.size === 0) this.multiTouch = false;
    }
  }

  private onPointerUp = (e: PointerEvent): void => {
    const distance = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    const isTap = e.pointerId === this.boardPointerId && !this.isDraggingOrbit && !this.multiTouch && distance <= 8;
    this.finishPointer(e);
    if (!isTap || e.button !== 0 || this.engine.phase !== 'playing') return;

    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // Priority 1: Click collectible Gorjeta
    const pickupTargets = Array.from(this.pickupMeshes.values());
    const pickupHits = this.raycaster.intersectObjects(pickupTargets, true);
    if (pickupHits.length > 0) {
      const id = pickupHits[0].object.userData?.id as string | undefined;
      if (id && this.engine.collectGorjeta(id)) {
        return;
      }
    }

    // Priority 2: Click a tile (place selected card OR select placed helper on that tile)
    const tileObjects = this.mapHandles.tileMeshes.flat();
    const tileHits = this.raycaster.intersectObjects(tileObjects, false);
    if (tileHits.length > 0) {
      const { row, col } = tileHits[0].object.userData as { row: number; col: number };
      if (this.engine.selectedCard) {
        const placed = this.engine.placeHelper(row, col);
        if (!placed) {
          const existing = this.engine.getHelperAt(row, col);
          if (existing) {
            this.engine.selectPlacedHelper(existing.id);
          }
        }
      } else {
        const existing = this.engine.getHelperAt(row, col);
        this.engine.selectPlacedHelper(existing ? existing.id : null);
      }
      return;
    }

    // Priority 3: Direct click on a placed helper mesh
    const helperRoots = Array.from(this.helperRigs.values()).map((r) => r.root);
    const helperHits = this.raycaster.intersectObjects(helperRoots, true);
    if (helperHits.length > 0) {
      let curr: THREE.Object3D | null = helperHits[0].object;
      while (curr && !curr.userData?.helperId) {
        curr = curr.parent;
      }
      if (curr?.userData?.helperId) {
        this.engine.selectPlacedHelper(curr.userData.helperId as string);
        return;
      }
    }

    this.engine.selectPlacedHelper(null);
  };

  public handleGameEvent(event: GameEventPayload): void {
    this.effects.handleGameEvent(event);
  }

  public projectToScreen(logicalX: number, row: number, yOffset = 1.65): ProjectedPoint {
    const v = new THREE.Vector3(
      logicalToWorldX(logicalX),
      yOffset,
      rowToWorldZ(row)
    );
    v.project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: this.container.offsetLeft + (v.x * 0.5 + 0.5) * w,
      y: this.container.offsetTop + (-v.y * 0.5 + 0.5) * h,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  public update(dt: number): void {
    this.elapsed += dt;
    const phase = this.engine.phase;

    // 360-degree Smooth Camera Orbit + Main Menu Showcase
    if (phase === 'menu') {
      this.menuShowcaseGroup.visible = true;
      this.targetAzimuth = this.defaultAzimuth + Math.sin(this.elapsed * 0.4) * 0.12;
      this.menuWaiters.forEach((rig, idx) => {
        rig.body.position.y = Math.sin(this.elapsed * 2.8 + idx) * 0.035;
        rig.body.rotation.z = Math.sin(this.elapsed * 1.9 + idx) * 0.045;
      });
    } else {
      this.menuShowcaseGroup.visible = false;
      if (this.autoOrbit360) {
        this.targetAzimuth += dt * 0.65;
      }
    }

    const damp = Math.min(1, dt * 10);
    this.azimuth += (this.targetAzimuth - this.azimuth) * damp;
    this.polar += (this.targetPolar - this.polar) * damp;
    this.distance += (this.targetDistance - this.distance) * damp;
    this.applyCameraSpherical();

    // String lights, churrasqueira fire/embers/smoke, swaying plants, TV soccer & Brazilian flag
    this.barWarmLight.intensity = 7.4 + Math.sin(this.elapsed * 7.5) * 0.4;
    this.mapHandles.churrasqueiraGlow.intensity = 4.6 + Math.sin(this.elapsed * 13) * 0.9;
    this.mapHandles.flameMeshes.forEach((flame, idx) => {
      flame.scale.y = 0.85 + Math.sin(this.elapsed * 16 + idx * 1.4) * 0.3;
      flame.rotation.z = Math.sin(this.elapsed * 10 + idx) * 0.14;
    });
    this.mapHandles.smokePuffs.forEach((puff, idx) => {
      const cycle = (this.elapsed * 0.45 + idx * 0.2) % 1;
      puff.position.y = 5.25 + cycle * 2.1;
      puff.position.x = Math.sin(this.elapsed * 1.4 + idx) * (0.18 + cycle * 0.25);
      puff.position.z = Math.cos(this.elapsed * 1.2 + idx) * (0.12 + cycle * 0.2);
      puff.scale.setScalar(0.75 + cycle * 1.15);
      (puff.material as THREE.MeshStandardMaterial).opacity = Math.max(0, (1 - cycle) * 0.42);
    });
    this.mapHandles.swayPlants.forEach((plant, idx) => {
      const foliage = plant.getObjectByName('foliage');
      if (foliage) {
        foliage.rotation.z = Math.sin(this.elapsed * 1.8 + idx * 1.3) * 0.04;
      }
    });
    this.mapHandles.fireEmbers.forEach((ember, idx) => {
      const cycle = (this.elapsed * 1.2 + idx * 0.25) % 1;
      ember.position.y = 1.35 + cycle * 1.1;
      ember.position.x = Math.sin(this.elapsed * 4 + idx) * 0.22;
    });
    this.mapHandles.stringLights.forEach((bulb, idx) => {
      const mat = bulb.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.55 + Math.sin(this.elapsed * 3.0 + idx * 0.6) * 0.3;
    });
    this.mapHandles.flagMesh.rotation.y = Math.sin(this.elapsed * 2.4) * 0.06;
    this.mapHandles.tvUpdate(this.elapsed);

    // Metal shutter is hidden during play and drops down smoothly on defeat
    this.mapHandles.shutterMesh.visible = phase === 'defeat';
    const targetShutterY = phase === 'defeat' ? 1.55 : 5.25;
    this.mapHandles.shutterMesh.position.y +=
      (targetShutterY - this.mapHandles.shutterMesh.position.y) * Math.min(1, dt * 5);

    // Owner & Hiding Friend animations
    updateOwnerAnimation(
      this.mapHandles.ownerRig,
      phase,
      Boolean(this.engine.ownerAlertText),
      this.elapsed
    );
    updateFriendAnimation(
      this.mapHandles.friendRig,
      phase,
      Boolean(this.engine.ownerAlertText),
      this.elapsed
    );

    if (phase !== 'paused') {
      this.effects.update(dt);
      this.weatherSystem.update(
        dt,
        phase === 'menu' ? 'noite' : this.engine.weather,
        this.scene,
        this.hemiLight,
        this.dirLight,
        this.mapHandles.paverMats,
        this.onThunder
      );
    }

    this.syncEntities(phase === 'paused' ? 0 : dt);
    this.syncCoolerProps();
    this.syncLaneMarkers();
    this.sidewalkProps.update(this.engine);
    this.updateHighlights();
    this.composer.render();
  }

  private syncCoolerProps(): void {
    const props = this.coolerProps;
    const defense = this.engine.coolerDefense;
    props.ice.visible = Boolean(defense && defense.ice > 0);
    props.barricade.visible = Boolean(defense && defense.crateHp > 0);
    if (!defense) return;

    const z = rowToWorldZ(defense.row);
    props.ice.position.set(logicalToWorldX(COOLER_ICE_X), 0, z);
    props.barricade.position.set(logicalToWorldX(COOLER_BARRICADE_X), 0, z);
    props.cubes.forEach((cube, index) => { cube.visible = index < defense.ice; });
    const remainingCrates = Math.ceil(defense.crateHp / COOLER_CRATE_HP);
    props.crates.forEach((crate, index) => { crate.visible = index < remainingCrates; });
  }

  private syncLaneMarkers(): void {
    const { labels } = this.laneMarkers;
    const playing = this.engine.phase === 'playing';
    const incoming = playing ? this.engine.waveSystem.incomingRows : [];
    const chargingBoss = playing
      ? this.engine.enemies.find((enemy) => enemy.type === 'chefe' && enemy.state === 'scream_charge')
      : undefined;

    const labelX = logicalToWorldX(this.camera.aspect < 0.95 ? 5.5 : 9.9);
    labels.forEach((label, row) => {
      label.position.x = labelX;
      const threatened = chargingBoss?.row === row;
      const targeted = incoming.includes(row);
      label.visible = incoming.length > 0 || threatened;
      label.material.color.setHex(threatened ? 0xfda4af : targeted ? 0xfcd34d : 0xe2e8f0);
      label.material.opacity = targeted || threatened ? 1 : 0.55;
    });

    const warning = this.mapHandles.laneDangerMesh;
    warning.visible = Boolean(chargingBoss);
    if (chargingBoss) {
      warning.position.z = rowToWorldZ(chargingBoss.row);
      (warning.material as THREE.MeshBasicMaterial).opacity =
        0.25 + Math.abs(Math.sin(this.elapsed * 16)) * 0.3;
    }
  }

  private updateHighlights(): void {
    const selectedCard = this.engine.selectedCard;
    if (this.engine.phase === 'playing' && selectedCard && this.hoveredTile) {
      const { row, col } = this.hoveredTile;
      const valid = this.engine.canPlaceHelper(row, col, selectedCard);
      const wx = logicalToWorldX(col + 0.5);
      const wz = rowToWorldZ(row);

      this.mapHandles.hoverHighlight.visible = true;
      this.mapHandles.hoverHighlight.position.set(wx, 0.04, wz);
      (this.mapHandles.hoverHighlight.material as THREE.MeshBasicMaterial).color.setHex(
        valid ? 0x22c55e : 0xef4444
      );

      this.ensureGhost(selectedCard);
      if (this.ghostPreview) {
        this.ghostPreview.root.visible = true;
        this.ghostPreview.root.position.set(wx, 0.04, wz);
      }
    } else {
      this.mapHandles.hoverHighlight.visible = false;
      if (this.ghostPreview) {
        this.ghostPreview.root.visible = false;
      }
    }

    // Selected placed helper ring
    const selectedHelper = this.engine.selectedHelperId
      ? this.engine.helpers.find((h) => h.id === this.engine.selectedHelperId && !h.dead)
      : null;
    if (selectedHelper && this.engine.phase === 'playing') {
      this.mapHandles.selectedHighlight.visible = true;
      this.mapHandles.selectedHighlight.position.set(
        logicalToWorldX(selectedHelper.x),
        0.045,
        rowToWorldZ(selectedHelper.row)
      );
    } else {
      this.mapHandles.selectedHighlight.visible = false;
    }

  }

  private ensureGhost(type: HelperType): void {
    if (this.ghostType === type && this.ghostPreview) return;
    if (this.ghostPreview) {
      this.scene.remove(this.ghostPreview.root);
      this.disposeObject(this.ghostPreview.root);
    }
    const rig = createHelperModel(type);
    rig.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        const m = (obj.material as THREE.Material).clone();
        if ('transparent' in m) {
          m.transparent = true;
          m.opacity = 0.55;
        }
        obj.material = m;
      }
    });
    this.ghostPreview = rig;
    this.ghostType = type;
    this.scene.add(rig.root);
  }

  private syncEntities(dt: number): void {
    // 1. Helpers
    const activeHelperIds = new Set(this.engine.helpers.map((h) => h.id));
    for (const [id, rig] of this.helperRigs) {
      if (!activeHelperIds.has(id)) {
        this.scene.remove(rig.root);
        this.disposeObject(rig.root);
        this.helperRigs.delete(id);
      }
    }

    for (const helper of this.engine.helpers) {
      let rig = this.helperRigs.get(helper.id);
      if (!rig) {
        rig = createHelperModel(helper.type);
        rig.root.userData.helperId = helper.id;
        this.scene.add(rig.root);
        this.helperRigs.set(helper.id, rig);
      }
      rig.root.position.set(logicalToWorldX(helper.x), 0.04, rowToWorldZ(helper.row));
      updateHelperAnimation(rig, helper, this.elapsed, dt, this.camera.quaternion);
    }

    // 2. Enemies
    const activeEnemyIds = new Set(this.engine.enemies.map((e) => e.id));
    for (const [id, rig] of this.enemyRigs) {
      if (!activeEnemyIds.has(id)) {
        this.scene.remove(rig.root);
        this.disposeObject(rig.root);
        this.enemyRigs.delete(id);
      }
    }

    for (const enemy of this.engine.enemies) {
      let rig = this.enemyRigs.get(enemy.id);
      if (!rig) {
        rig = createEnemyModel(enemy.type);
        this.scene.add(rig.root);
        this.enemyRigs.set(enemy.id, rig);
      }
      rig.root.position.set(logicalToWorldX(enemy.x), 0.04, rowToWorldZ(enemy.row));
      updateEnemyAnimation(rig, enemy, this.elapsed, dt, this.camera.quaternion);
    }

    // 3. Projectiles
    const activeProjIds = new Set(this.engine.projectiles.map((p) => p.id));
    for (const [id, mesh] of this.projectileMeshes) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject(mesh);
        this.projectileMeshes.delete(id);
      }
    }

    for (const proj of this.engine.projectiles) {
      let mesh = this.projectileMeshes.get(proj.id);
      if (!mesh) {
        mesh = createProjectileModel(proj.kind);
        this.scene.add(mesh);
        this.projectileMeshes.set(proj.id, mesh);
      }
      const arc = Math.sin((proj.x % 2) * Math.PI) * 0.14;
      mesh.position.set(logicalToWorldX(proj.x), 0.92 + arc, rowToWorldZ(proj.row));
      mesh.rotation.z -= dt * 8;
      mesh.rotation.y += dt * 4;
    }

    // 4. Beer Puddles (Véio do Copo)
    const activePuddleIds = new Set(this.engine.puddles.map((p) => p.id));
    for (const [id, mesh] of this.puddleMeshes) {
      if (!activePuddleIds.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject(mesh);
        this.puddleMeshes.delete(id);
      }
    }

    for (const puddle of this.engine.puddles) {
      let mesh = this.puddleMeshes.get(puddle.id);
      if (!mesh) {
        mesh = createBeerPuddleModel();
        this.scene.add(mesh);
        this.puddleMeshes.set(puddle.id, mesh);
      }
      mesh.position.set(logicalToWorldX(puddle.x), 0.01, rowToWorldZ(puddle.row));
      const fade = Math.min(1, (puddle.lifetime - puddle.age) / 1.2);
      mesh.scale.setScalar(0.85 + Math.sin(this.elapsed * 3) * 0.04 * fade);
      mesh.visible = fade > 0.25 || Math.floor(this.elapsed * 10) % 2 === 0;
    }

    // 5. Ficha Pickups
    const activePickupIds = new Set(this.engine.pickups.map((p) => p.id));
    for (const [id, mesh] of this.pickupMeshes) {
      if (!activePickupIds.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject(mesh);
        this.pickupMeshes.delete(id);
      }
    }

    for (const pickup of this.engine.pickups) {
      let mesh = this.pickupMeshes.get(pickup.id);
      if (!mesh) {
        mesh = createGorjetaModel(pickup.id);
        this.scene.add(mesh);
        this.pickupMeshes.set(pickup.id, mesh);
      }
      const bob = Math.sin(this.elapsed * 3.8 + pickup.x) * 0.14;
      mesh.position.set(logicalToWorldX(pickup.x), 0.08 + bob, rowToWorldZ(pickup.row));
      mesh.rotation.y += dt * 2.2;

      // Blink when close to disappearing (last 2.5s)
      const timeLeft = pickup.lifetime - pickup.age;
      if (timeLeft < 2.5) {
        mesh.visible = Math.floor(this.elapsed * 10) % 2 === 0;
      } else {
        mesh.visible = true;
      }
    }
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!obj.userData?.sharedGeometry) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  public clearTransientEffects(): void {
    this.effects.clear();
  }

  public dispose(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('pointercancel', this.onPointerCancel);
    dom.removeEventListener('lostpointercapture', this.onPointerCancel);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    this.resizeObserver?.disconnect();
    this.weatherSystem.dispose();
    this.effects.clear();
    this.composer.dispose();
    for (const sprite of this.laneMarkers.labels) {
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
    this.envRenderTarget?.dispose();
    this.disposeObject(this.scene);
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
