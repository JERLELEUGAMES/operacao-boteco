import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { AudioSettings } from '../audio/SoundManager';
import { COOLER_BARRICADE_X, COOLER_CRATE_HP, COOLER_ICE_X } from '../config/coolerConfig';
import {
  colToLogicalX,
  logicalToWorldX,
  rowToWorldZ,
} from '../config/gameConfig';
import type { HelperSpecialization, HelperType } from '../config/helpersConfig';
import type { GameEngine } from '../game/GameEngine';
import { previewAim } from '../game/HelperRange';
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
import { validSupportTarget } from '../game/SupportSystem';
import { buildCarameloModel } from './CarameloModel';
import { buildCoolerProps } from './CoolerProps';
import { buildPetiscos } from './Petiscos';
import { EffectsManager } from './EffectsManager';
import { preloadCadeiraModel } from './CadeiraModel';
import { preloadEsposaModel } from './EsposaModel';
import { preloadGarrafaModel } from './GarrafaModel';
import { CutsceneDirector, type CutsceneKind, type CutsceneUiState } from './CutsceneDirector';
import { buildLaneMarkers } from './LaneMarkers';
import { preloadMecanicoModel } from './MecanicoModel';
import { preloadOwnerModel } from './OwnerModel';
import { JUNCTION_WAVE, visualRow } from '../game/Junction';
import { createRangePaint } from './RangePaint';
import { createArmorMarker, createRoutePaint } from './RoutePaint';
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
  private resizeCount = 0;
  private composer: EffectComposer | null = null;
  private readonly compactRendering: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mapHandles: BotecoMapHandles;
  private effects = new EffectsManager();
  private cutscene = new CutsceneDirector();
  private weatherSystem = new WeatherSystem();
  private coolerProps = buildCoolerProps();
  private laneMarkers = buildLaneMarkers();
  private routePaint = createRoutePaint();
  private rangePaint = createRangePaint();
  public upgradePreview?: HelperSpecialization;
  private armorMarkers = new Map<string, ReturnType<typeof createArmorMarker>>();
  private sidewalkProps = buildSidewalkProps();
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private barWarmLight!: THREE.PointLight;
  private patioFillLight!: THREE.PointLight;
  private gateWarmLight!: THREE.PointLight;
  private sidewalkBounceLight!: THREE.PointLight;
  private warmLightFactor = 1.0;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private onThunder?: () => void;

  private helperRigs = new Map<string, CharacterRig>();
  private enemyRigs = new Map<string, CharacterRig>();
  private projectileMeshes = new Map<string, THREE.Group>();
  private puddleMeshes = new Map<string, THREE.Group>();
  private caramelo = buildCarameloModel();
  private petiscos = buildPetiscos();
  private pickupMeshes = new Map<string, THREE.Group>();

  private ghostPreview: CharacterRig | null = null;
  private ghostType: HelperType | null = null;
  private menuShowcaseGroup = new THREE.Group();
  private menuWaiters: CharacterRig[] = [];

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private hoveredTile: { row: number; col: number } | null = null;
  private elapsed = 0;
  private nextShadowUpdate = 0;

  // 360-degree Spherical Orbit Camera State
  private readonly orbitTarget = new THREE.Vector3(0.4, 0.5, 0.25);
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
    this.scene.background = new THREE.Color(0x0d1226);
    this.scene.fog = new THREE.Fog(0x0d1226, 36, 74);

    this.camera = new THREE.PerspectiveCamera(
      30,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      180
    );

    this.compactRendering = container.clientWidth <= 768 || window.matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.compactRendering,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.compactRendering ? 1.25 : 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Subtle PBR environment light (kept restrained so shadows stay deep & crisp)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.28;
    roomEnv.dispose();
    pmrem.dispose();
    void preloadEsposaModel().catch(() => {
      // Keep the placeholder available while the model cannot be loaded.
    });
    void preloadGarrafaModel().catch(() => {
      // Keep the placeholder available while the model cannot be loaded.
    });
    void preloadCadeiraModel().catch(() => {
      // Keep the placeholder available while the model cannot be loaded.
    });
    void preloadMecanicoModel().catch(() => {
      // Keep the placeholder available while the model cannot be loaded.
    });
    void preloadOwnerModel().catch(() => {
      // Keep the placeholder available while the model cannot be loaded.
    });

    this.setupLights();
    this.mapHandles = buildBotecoMap();
    this.scene.add(this.mapHandles.root);
    this.scene.add(this.effects.root);
    this.scene.add(this.cutscene.root);
    this.scene.add(this.weatherSystem.root);
    this.scene.add(this.coolerProps.root, this.laneMarkers.root, this.sidewalkProps.root);
    this.scene.add(this.routePaint.mesh, this.rangePaint.mesh, this.caramelo.root);

    this.buildMenuShowcase();
    this.scene.add(this.menuShowcaseGroup);

    if (!this.compactRendering) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(1);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(), 0.3, 0.5, 0.82));
      this.composer.addPass(new OutputPass());
    }

    this.updateCameraFraming();
    this.bindEvents();
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0x5b7bb8, 0x281308, 0.38);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffdfad, 2.35);
    this.dirLight.position.set(11, 13.5, 11.5);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.setScalar(this.compactRendering ? 1024 : 2048);
    this.dirLight.shadow.bias = -0.0003;
    this.dirLight.shadow.normalBias = 0.018;
    this.dirLight.shadow.camera.near = 3;
    this.dirLight.shadow.camera.far = 48;
    this.dirLight.shadow.camera.left = -13.8;
    this.dirLight.shadow.camera.right = 13.8;
    this.dirLight.shadow.camera.top = 10.5;
    this.dirLight.shadow.camera.bottom = -10.5;
    this.scene.add(this.dirLight);

    // Cool night-blue back rim light for clear silhouette separation against shadows
    const rimDir = new THREE.DirectionalLight(0x7aa6ff, 0.58);
    rimDir.position.set(-14, 10, -12);
    this.scene.add(rimDir);

    // Warm golden boteco counter & shelf glow with real localized shadow casting
    this.barWarmLight = new THREE.PointLight(0xffad42, 13.5, 16, 1.45);
    this.barWarmLight.position.set(-8.3, 3.15, -0.9);
    if (!this.compactRendering) {
      this.barWarmLight.castShadow = true;
      this.barWarmLight.shadow.mapSize.setScalar(512);
      this.barWarmLight.shadow.bias = -0.0008;
    }
    this.scene.add(this.barWarmLight);

    // Restrained string-light patio spill so center courtyard keeps crisp directional shadows
    this.patioFillLight = new THREE.PointLight(0xffb86c, 2.4, 24, 1.5);
    this.patioFillLight.position.set(-1.0, 5.2, -3.5);
    this.scene.add(this.patioFillLight);

    // Warm entrance gate lantern on the right
    this.gateWarmLight = new THREE.PointLight(0xffb74d, 4.2, 12, 1.4);
    this.gateWarmLight.position.set(9.2, 3.2, 0);
    this.scene.add(this.gateWarmLight);

    // Subtle warm bounce on foreground sidewalk & tables
    this.sidewalkBounceLight = new THREE.PointLight(0xf59e0b, 1.6, 12, 1.5);
    this.sidewalkBounceLight.position.set(1.2, 2.2, 5.2);
    this.scene.add(this.sidewalkBounceLight);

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

    // Reserve the nearest corners of all nine columns plus the entrance markers.
    const targetDistance = Math.max(h < 400 ? 19 : 23, 32 / aspect + 2.5);
    const baseDist = Math.min(31, targetDistance);
    this.camera.zoom = baseDist / targetDistance;
    const defOffset = new THREE.Vector3(-0.4, baseDist * 0.72, baseDist * 0.76);
    this.defaultDistance = defOffset.length();
    this.defaultPolar = Math.acos(defOffset.y / this.defaultDistance);
    this.defaultAzimuth = Math.atan2(defOffset.x, defOffset.z);

    if (!this.autoOrbit360) {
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
    this.resizeCount++;
  }

  // Resizing the shared canvas clears even a previously rendered, paused scene.
  public get canvasRevision(): number { return this.resizeCount; }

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
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = Math.max(36, this.distance + 7);
      this.scene.fog.far = this.scene.fog.near + 38;
    }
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
    const maxDistance = Math.max(38, this.defaultDistance * 1.35);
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
        this.hoveredTile = null;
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

    this.updateHover(e);
  };

  private updateHover(e: PointerEvent): void {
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
    if (!this.engine.support.selected && pickupHits.length > 0) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.hoveredTile = null;
      return;
    }

    const tileObjects = this.mapHandles.tileMeshes.flat();
    const hits = this.raycaster.intersectObjects(tileObjects, false);
    if (hits.length > 0) {
      const { row, col } = hits[0].object.userData as { row: number; col: number };
      this.hoveredTile = { row, col };
      this.renderer.domElement.style.cursor = this.engine.selectedCard || this.engine.support.selected
        ? 'crosshair'
        : this.engine.getHelperAt(row, col)
        ? 'pointer'
        : 'default';
    } else {
      this.hoveredTile = null;
      this.renderer.domElement.style.cursor = 'default';
    }
  }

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
    if (e.pointerType === 'touch' && this.engine.selectedCard) this.updateHover(e);
  };

  private finishPointer(e: PointerEvent): void {
    if (e.pointerId === this.boardPointerId) {
      this.boardPointerId = null;
      this.isDraggingOrbit = false;
    }
    if (this.touchPoints.delete(e.pointerId)) {
      this.hoveredTile = null;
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

    // Aiming takes precedence over rewards. A character's head can project onto
    // another row, so accept a hit on the model as well as on its floor tile.
    const action = this.engine.support.selected;
    if (action) {
      const [tile] = this.raycaster.intersectObjects(this.mapHandles.tileMeshes.flat(), false);
      if (action === 'caipirinha') {
        const id = this.hitCharacter(this.helperRigs);
        const ally = id && this.engine.helpers.find(h => h.id === id);
        if (ally && this.engine.aimSupport(ally.row, ally.col)) return;
      } else if (action === 'pedra') {
        const id = this.hitCharacter(this.enemyRigs);
        const foe = id && this.engine.enemies.find(e => e.id === id && e.state !== 'dying');
        if (foe && this.engine.aimSupport(foe.row)) return;
      }
      if (tile) {
        const { row, col } = tile.object.userData;
        if (!this.engine.aimSupport(row, col)) {
          const hint = action === 'caipirinha' ? 'Escolha uma torre ferida' : 'Corredor vazio';
          this.engine.addBubble(hint, col + 0.5, row, 'warning', 1);
        }
      }
      return;
    }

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

    this.engine.selectPlacedHelper(this.hitCharacter(this.helperRigs));
  };

  private hitCharacter(rigs: Map<string, CharacterRig>): string | null {
    const roots = Array.from(rigs.values(), r => r.root);
    const [hit] = this.raycaster.intersectObjects(roots, true);
    let node: THREE.Object3D | null = hit?.object ?? null;
    while (node && !node.userData.entityId) node = node.parent;
    return node?.userData.entityId ?? null;
  }

  public startCutscene(kind: CutsceneKind, audio: AudioSettings, onComplete: () => void): CutsceneUiState {
    this.resetCameraView();
    const exposure = this.renderer.toneMappingExposure;
    if (kind !== 'intro') {
      this.effects.clear();
      this.mapHandles.friendRig.root.visible = false;
      this.renderer.toneMappingExposure = 0.72;
    }
    this.cutscene.start(kind, this.camera.position, this.orbitTarget, audio, () => {
      this.mapHandles.ownerRig.root.visible = true;
      this.mapHandles.friendRig.root.visible = true;
      this.renderer.toneMappingExposure = exposure;
      this.applyCameraSpherical();
      onComplete();
    });
    return this.cutscene.getUiState();
  }

  public skipCutscene(): void {
    this.cutscene.skip();
  }

  public setCutsceneAudio(settings: AudioSettings): void {
    this.cutscene.setAudioSettings(settings);
  }

  public isCutsceneActive(): boolean {
    return this.cutscene.active;
  }

  public getCutsceneUiState(): CutsceneUiState {
    return this.cutscene.getUiState();
  }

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

  public update(frameTime: number): void {
    const dt = Math.min(frameTime, 0.05);
    this.elapsed += dt;
    const phase = this.engine.phase;

    // 360-degree Smooth Camera Orbit + Main Menu Showcase (or Cutscene)
    if (this.cutscene.active) {
      this.menuShowcaseGroup.visible = false;
      this.mapHandles.ownerRig.root.visible = false;
      this.cutscene.update(frameTime, this.camera);
    } else {
      this.mapHandles.ownerRig.root.visible = true;
      if (phase === 'menu') {
        this.menuShowcaseGroup.visible = true;
        this.targetAzimuth = this.defaultAzimuth + Math.sin(this.elapsed * 0.4) * 0.12;
        this.menuWaiters.forEach((rig, idx) => {
          if (rig.garrafaUniforms) {
            rig.garrafaUniforms.uIdlePhase.value = this.elapsed + idx;
          }
          if (rig.cadeiraUniforms) {
            rig.cadeiraUniforms.uIdlePhase.value = this.elapsed + idx;
          }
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
    }

    // String lights, churrasqueira fire/embers/smoke, swaying plants, TV soccer & Brazilian flag
    this.barWarmLight.intensity = (13.2 + Math.sin(this.elapsed * 7.5) * 0.7) * this.warmLightFactor;
    this.patioFillLight.intensity = 2.4 * this.warmLightFactor;
    this.gateWarmLight.intensity = (4.2 + Math.sin(this.elapsed * 5.2) * 0.25) * this.warmLightFactor;
    this.sidewalkBounceLight.intensity = 1.6 * this.warmLightFactor;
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
      mat.emissiveIntensity =
        (1.45 + Math.sin(this.elapsed * 3.0 + idx * 0.6) * 0.3) * this.warmLightFactor;
    });
    this.mapHandles.flagMesh.rotation.y = Math.sin(this.elapsed * 2.4) * 0.06;
    this.mapHandles.progress.update(
      this.elapsed,
      this.engine.completedTurns,
      this.engine.trincaUnlocked,
      this.engine.completedOrders
    );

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
      this.warmLightFactor = this.weatherSystem.update(
        dt,
        phase === 'menu' ? 'noite' : this.engine.weather,
        this.scene,
        this.hemiLight,
        this.dirLight,
        this.mapHandles.paverMats,
        this.onThunder,
        this.elapsed
      );
    }

    this.syncEntities(phase === 'paused' ? 0 : dt);
    const dog = this.engine.support.dog;
    this.caramelo.root.visible = dog.targetRow !== null;
    if (this.caramelo.root.visible) {
      this.caramelo.update(dog, phase === 'paused' ? 0 : dt, this.camera.quaternion);
    }
    this.syncCoolerProps();
    this.syncLaneMarkers();
    this.sidewalkProps.update(this.engine);
    this.updateHighlights();
    if (this.elapsed >= this.nextShadowUpdate) {
      this.renderer.shadowMap.needsUpdate = true;
      this.nextShadowUpdate = this.elapsed + 1 / 30;
    }
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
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

    this.routePaint.mesh.visible = playing && this.engine.waveSystem.currentWaveNumber === JUNCTION_WAVE
      && (incoming.length > 0 || this.engine.junction !== null);
    if (this.routePaint.mesh.visible) this.routePaint.paint(this.engine.junction);
    const labelX = logicalToWorldX(9.45);
    labels.forEach((label, row) => {
      label.position.x = labelX;
      const threatened = chargingBoss?.row === row;
      const targeted = incoming.includes(row);
      label.visible = incoming.length > 0 || threatened || this.engine.support.selected !== null;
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
    this.rangePaint.mesh.visible = false;
    const selectedCard = this.engine.selectedCard;
    if (this.engine.phase === 'playing' && selectedCard && this.hoveredTile) {
      const { row, col } = this.hoveredTile;
      const valid = this.engine.canPlaceHelper(row, col, selectedCard);
      const x = colToLogicalX(col);
      const wx = logicalToWorldX(x);
      const wz = rowToWorldZ(row);
      if (valid) this.rangePaint.show({ type: selectedCard, row, x, level: 1 }, this.engine.junction);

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

    const action = this.engine.support.selected;
    if (action && this.hoveredTile && this.engine.phase === 'playing') {
      const { row, col } = this.hoveredTile;
      const marker = this.mapHandles.hoverHighlight;
      const valid = validSupportTarget(action, row, col, this.engine.enemies, this.engine.helpers);
      marker.visible = true;
      marker.position.set(logicalToWorldX(col + 0.5), 0.04, rowToWorldZ(row));
      (marker.material as THREE.MeshBasicMaterial).color.setHex(valid ? 0x53e5c7 : 0xef4444);
    }

    // Selected placed helper ring
    const selectedHelper = this.engine.selectedHelperId
      ? this.engine.helpers.find((h) => h.id === this.engine.selectedHelperId && !h.dead)
      : null;
    if (selectedHelper && this.engine.phase === 'playing') {
      this.rangePaint.show(previewAim(selectedHelper, this.upgradePreview), this.engine.junction);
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
        rig.root.userData.entityId = helper.id;
        this.scene.add(rig.root);
        this.helperRigs.set(helper.id, rig);
      }
      rig.root.visible = !this.cutscene.active;
      rig.root.position.set(logicalToWorldX(helper.x), 0.04, rowToWorldZ(helper.row));
      updateHelperAnimation(rig, helper, this.elapsed, dt, this.camera.quaternion);
    }

    // 2. Enemies
    const activeEnemyIds = new Set(this.engine.enemies.map((e) => e.id));
    for (const [id, rig] of this.enemyRigs) {
      if (!activeEnemyIds.has(id)) {
        this.armorMarkers.get(id)?.dispose();
        this.armorMarkers.delete(id);
        this.scene.remove(rig.root);
        this.disposeObject(rig.root);
        this.enemyRigs.delete(id);
      }
    }

    for (const enemy of this.engine.enemies) {
      let rig = this.enemyRigs.get(enemy.id);
      if (!rig) {
        rig = createEnemyModel(enemy.type, enemy.bossName);
        rig.root.userData.entityId = enemy.id;
        this.scene.add(rig.root);
        this.enemyRigs.set(enemy.id, rig);
      }
      rig.root.position.set(logicalToWorldX(enemy.x), 0.04, rowToWorldZ(visualRow(enemy, this.engine.junction)));
      let marker = this.armorMarkers.get(enemy.id);
      if (!marker && enemy.armor > 0) {
        marker = createArmorMarker();
        marker.sprite.position.set(0, 2.45, 0);
        rig.root.add(marker.sprite);
        this.armorMarkers.set(enemy.id, marker);
      }
      if (marker) {
        marker.sprite.visible = enemy.armor > 0 && enemy.state !== 'dying';
        marker.update(enemy.armor);
      }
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
      let row = proj.row;
      if (proj.sourceRow !== undefined && proj.sourceX !== undefined && proj.aimX !== undefined) {
        const travel = Math.max(0.1, proj.aimX - proj.sourceX - 0.42);
        row = THREE.MathUtils.lerp(proj.sourceRow, row, Math.min(1, (proj.x - proj.sourceX) / travel));
      }
      mesh.position.set(logicalToWorldX(proj.x), 0.92 + arc, rowToWorldZ(row));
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
        mesh = pickup.kind === 'ficha'
          ? createGorjetaModel(pickup.id)
          : this.petiscos.create(pickup.kind, pickup.id);
        this.scene.add(mesh);
        this.pickupMeshes.set(pickup.id, mesh);
      }
      const bob = Math.sin(pickup.age * 3.8 + pickup.x) * 0.1;
      const isCoin = pickup.kind === 'ficha';
      const hop = Math.sin(Math.min(1, pickup.age / 0.48) * Math.PI);
      const y = isCoin ? 0.13 : 0.93 + 0.62 * hop;
      mesh.position.set(logicalToWorldX(pickup.x), y + bob, rowToWorldZ(pickup.row));
      if (isCoin) mesh.rotation.y += dt * 2.2;
      const remaining = pickup.lifetime - pickup.age;
      mesh.scale.setScalar(remaining < 1.5 ? 0.88 + Math.sin(remaining * 9) * 0.14 : 1);
    }
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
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

  public renderStreet(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.render(scene, camera);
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
    this.petiscos.dispose();
    this.routePaint.texture.dispose();
    this.rangePaint.texture.dispose();
    for (const marker of this.armorMarkers.values()) marker.dispose();
    this.effects.clear();
    this.cutscene.dispose();
    this.composer?.passes.forEach((pass) => pass.dispose());
    this.composer?.dispose();
    this.mapHandles.progress.dispose();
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
