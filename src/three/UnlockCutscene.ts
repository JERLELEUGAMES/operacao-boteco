import * as THREE from 'three';
import type { CutsceneAudio, CutsceneCueId } from '../audio/CutsceneAudio';
import { HELPERS_CONFIG, LATINHA_TARGETS_PER_CAN, type UnlockableHelper } from '../config/helpersConfig';
import { createBeerPuddleModel, createHelperModel, createProjectileModel, type CharacterRig } from './CharacterModels';
import type { CutsceneUiState } from './CutsceneDirector';
import { createBeerCrate, createSoccerBall } from './MapProps';

const ACTION = 2.1;
const REVEAL = 4.4;
export const UNLOCK_DURATION = 7.2;

const LINES = {
  copo: {
    setup: 'Ô, Véio, segura essa bola!',
    punchline: 'Com gelo ou sem gelo?',
    highlight: 'gelo',
    tip: 'A poça desacelera quem passa por ela.',
  },
  pedrada: {
    setup: 'Ô, Tio, dá pra baixar as caixas?',
    punchline: 'Quer as três de uma vez?',
    highlight: 'três',
    tip: 'Golpes pesados contra alvos blindados.',
  },
  latinha: {
    setup: 'Três de uma vez, Majestade?',
    punchline: 'Põe na fila e deixa comigo!',
    highlight: 'fila',
    tip: `Cada lata acerta até ${LATINHA_TARGETS_PER_CAN} alvos em fila.`,
  },
  trabuco: {
    setup: 'Quem encheu o bar de balão?',
    punchline: 'Já, já eu esvazio!',
    highlight: 'esvazio',
    tip: 'Rajadas rápidas de longo alcance.',
  },
} satisfies Record<UnlockableHelper, { setup: string; punchline: string; highlight: string; tip: string }>;

type Impact = (cue: CutsceneCueId, time: number, x: number, y: number) => void;

const clamp = (n: number) => THREE.MathUtils.clamp(n, 0, 1);
const smooth = THREE.MathUtils.smoothstep;

// Each gag has its own props and runs on the same clock as the camera, including on slow frames.
function stageAction(kind: UnlockableHelper, rig: CharacterRig, props: THREE.Group) {
  if (kind === 'copo') {
    const ball = createSoccerBall();
    const puddle = createBeerPuddleModel();
    puddle.position.x = 1.42;
    props.add(puddle, ball);
    const drops = Array.from({ length: 12 }, (_, i) => {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6),
        new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffb21b : 0xfff7dc }));
      props.add(drop);
      return drop;
    });
    return (t: number, impact: Impact) => {
      impact('espuma', 0.78, 1.4, 0.15);
      const pour = smooth(t, 0, 0.35) - smooth(t, 0.9, 1.5);
      rig.rightArm.rotation.x = -0.6 - 1.05 * pour;
      drops.forEach((drop, i) => {
        const p = clamp((t - 0.3 - i * 0.037) / 0.48);
        drop.visible = p > 0 && p < 1;
        drop.position.set(0.36 + p, 1.05 * (1 - p) + 1.35 * p * (1 - p), -0.2 + p * Math.sin(i) * 0.2);
      });
      puddle.scale.setScalar(smooth(t, 0.7, 1.25) * (1.1 + 0.05 * Math.sin(t * 15)));
      // Roll freely up to the foam, then brake inside the puddle.
      const x = t < 1.1 ? 3.95 - 1.8 * t : 1.25 + 0.72 * (1 - clamp((t - 1.1) / 0.8)) ** 2;
      ball.position.set(x, 0.21 + 0.06 * smooth(t, 1.05, 1.2), 0);
      ball.rotation.z = -x / 0.2;
    };
  }

  if (kind === 'pedrada') {
    const rock = createProjectileModel('stone');
    const stack = (['blue', 'red', 'yellow'] as const).map(color => createBeerCrate(color, false));
    props.add(rock, ...stack);
    return (t: number, impact: Impact) => {
      impact('caixotes', 1.26, 2.08, 0.7);
      const windup = smooth(t, 0, 0.36) - smooth(t, 0.36, 0.65);
      rig.rightArm.rotation.x = -0.8 - 1.85 * windup - 0.66 * smooth(t, 0.42, 0.6);
      rig.body.rotation.x = -0.19 * windup + 0.15 * smooth(t, 0.38, 0.66);
      rig.prop.visible = t < 0.58;
      const flight = clamp((t - 0.58) / 0.68);
      rock.visible = t >= 0.58;
      rock.position.set(0.44 + 1.64 * flight, 1.17 - 0.47 * flight + 2.8 * flight * (1 - flight)
        - 0.51 * smooth(t, 1.26, 1.6), -0.16);
      rock.rotation.z = -flight * 7;
      stack.forEach((crate, i) => {
        const p = clamp((t - 1.26) / (0.52 + i * 0.15));
        crate.position.set(2.38 + [0.08, 0.95, -0.82][i] * p,
          0.43 * i * (1 - p) + (i + 1) * p * (1 - p), -0.16 + p * (i - 1) * 0.6);
        crate.rotation.y = p * (i + 0.3);
        crate.rotation.z = i === 1 ? -p * Math.PI * 2 : Math.sin(p * Math.PI) * 0.3;
      });
    };
  }

  if (kind === 'latinha') {
    const can = createProjectileModel('can');
    can.scale.setScalar(1.45);
    props.add(can);
    const bottles = Array.from({ length: LATINHA_TARGETS_PER_CAN }, (_, i) => {
      const crate = createBeerCrate('yellow', false);
      crate.position.set(1.38 + i * 0.72, 0, -0.14);
      const bottle = createProjectileModel('bottle');
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0x15803d }));
      neck.position.x = -0.22;
      neck.rotation.z = Math.PI / 2;
      bottle.add(neck);
      bottle.scale.setScalar(1.6);
      bottle.rotation.z = -Math.PI / 2;
      props.add(crate, bottle);
      return bottle;
    });
    return (t: number, impact: Impact) => {
      rig.rightArm.rotation.x = -0.7 - 1.45 * smooth(t, 0, 0.36) + 0.97 * smooth(t, 0.36, 0.57);
      rig.prop.visible = t < 0.52;
      can.visible = !rig.prop.visible;
      can.position.set(0.42 + (t - 0.52) * 2.88, 1 - 0.15 * smooth(t, 0.52, 0.86), -0.14);
      can.rotation.z = -t * 14;
      bottles.forEach((bottle, i) => {
        const hit = 0.85 + i * 0.25;
        impact('garrafas', hit, 1.38 + i * 0.72, 0.85);
        const p = clamp((t - hit) / 0.86);
        bottle.position.set(1.38 + i * 0.72 + 0.35 * p, 0.72 - 0.6 * p + 3.2 * p * (1 - p), -0.14 + p * 0.8);
        bottle.rotation.z = -Math.PI * (0.5 + 1.5 * p);
      });
    };
  }

  const balloons = [0xfb394d, 0x0bcff9, 0xffcb25].map((color, i) => {
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.22 }));
    balloon.scale.y = 1.22;
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.6, 4),
      new THREE.MeshBasicMaterial({ color: 0xffedc7 }));
    string.position.y = -0.8;
    balloon.add(string);
    const puff = createProjectileModel('pellet');
    props.add(balloon, puff);
    return { balloon, puff, x: 1.55 + i * 0.69, y: [0.82, 1.42, 1.05][i] };
  });
  return (t: number, impact: Impact) => {
    let recoil = 0;
    balloons.forEach(({ balloon, puff, x, y }, i) => {
      const start = 0.38 + 0.35 * i;
      impact('baloes', start + 0.43, x, y);
      const p = (t - start) / 0.43;
      balloon.visible = p < 1;
      balloon.position.set(x, y + 0.05 * Math.sin(t * 6 + i), -0.16);
      puff.visible = p >= 0 && p < 1;
      puff.position.set(0.85 + p * (x - 0.85), 0.76 + p * (y - 0.76), -0.16);
      recoil += Math.sin(clamp(p * 1.4) * Math.PI);
    });
    rig.rightArm.rotation.x = -0.18 - 0.24 * recoil;
    rig.body.rotation.x = -0.09 * recoil;
  };
}

// View in stage coordinates. Fit the action horizontally even on a portrait phone.
function frame(camera: THREE.PerspectiveCamera, root: THREE.Group, x: number, y: number,
  yaw: number, pitch: number, height: number, width: number) {
  const distance = Math.max(height, width / camera.aspect)
    / (2 * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)));
  const target = new THREE.Vector3(x, y, 0);
  camera.position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw).add(target);
  root.localToWorld(camera.position);
  camera.lookAt(root.localToWorld(target));
}

export class UnlockCutscene {
  readonly root = new THREE.Group();
  private readonly rig: CharacterRig;
  private readonly props = new THREE.Group();
  private readonly act: (time: number, impact: Impact) => void;
  private readonly confetti = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.045, 0.095, 0.012), new THREE.MeshBasicMaterial(), 36
  );
  private readonly fleck = new THREE.Object3D();
  private previous = 0;

  constructor(private readonly kind: UnlockableHelper) {
    this.root.position.set(-4.35, 0.04, 0.6);
    this.root.rotation.y = 0.74;
    this.rig = createHelperModel(kind);
    if (this.rig.levelBadge) this.rig.levelBadge.visible = false;
    this.rig.root.position.y = -0.04;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24),
      new THREE.MeshBasicMaterial({ color: 0x210c03, transparent: true, opacity: 0.3 }));
    shadow.rotation.x = -Math.PI / 2;
    this.root.add(this.rig.root, this.props, shadow, this.confetti);
    this.confetti.frustumCulled = false;
    this.act = stageAction(kind, this.rig, this.props);
    const colors = [HELPERS_CONFIG[kind].accentColor, '#fff3bc', '#ffb800'];
    for (let i = 0; i < 36; i++) {
      this.confetti.setColorAt(i, new THREE.Color(colors[i % 3]));
    }
  }

  // One draw call for the short hits and the larger celebratory shower.
  private scatter(age: number, x: number, y: number, celebration = false): void {
    const { fleck, confetti } = this;
    const count = celebration ? 36 : 12;
    for (let i = 0; i < count; i++) {
      const p = celebration ? (age - (i % 6) * 0.18) / 1.8 : age / 0.44;
      if (p <= 0 || p >= 1) continue;
      const angle = 2 * Math.PI * i / count;
      const dx = celebration ? (i % 2 ? 1 : -1) * (0.22 + (1.4 + i % 5) * p * 0.55) : p * Math.cos(angle) * 0.68;
      const dy = celebration ? (4.5 + i % 4) * p - 8 * p * p : p * Math.sin(angle) * 0.68 - p * p * 0.28;
      fleck.position.set(x + dx, y + dy, (celebration ? -0.32 : 0.25) + Math.sin(i * 17) * 0.24);
      fleck.rotation.set(p * 14, i, p * 17);
      fleck.scale.setScalar(celebration ? 1 : 1.4 * (1 - p));
      fleck.updateMatrix();
      confetti.setMatrixAt(confetti.count++, fleck.matrix);
    }
  }

  update(t: number, camera: THREE.PerspectiveCamera, audio: CutsceneAudio): void {
    const { rig, root } = this;
    const cue = (at: number, id: CutsceneCueId) => {
      if (this.previous < at && t >= at) audio.triggerCue(id);
    };
    this.confetti.count = 0;
    const a = t - ACTION;
    const r = t - REVEAL;
    rig.body.position.y = 0.018 * Math.sin(t * 5);
    rig.head.rotation.z = 0.11 * Math.sin(t * 4);
    rig.head.rotation.x = 0.06 * Math.sin(t * 9);
    rig.leftArm.rotation.x = -0.45 - 0.12 * Math.sin(t * 4);
    this.props.visible = a >= 0 && r < 0;
    if (a < 0) {
      const p = smooth(t, 0, ACTION);
      rig.body.rotation.y = 0.52 - 0.36 * p;
      rig.head.rotation.y = -0.25 + 0.32 * p;
      rig.rightArm.rotation.x = -0.8 - 0.26 * Math.sin(p * Math.PI);
      frame(camera, root, 0.08, 0.86 + 0.22 * p, 0.5 - 0.65 * p, 0.06, 1.93 - 0.64 * p, 1.35);
    } else if (r < 0) {
      rig.body.rotation.y = 1.35;
      rig.head.rotation.y = -0.15;
      this.act(a, (id, time, x, y) => {
        cue(ACTION + time, id);
        if (a >= time) this.scatter(a - time, x, y);
      });
      const narrow = camera.aspect < 1;
      const shake = this.kind === 'pedrada' && a >= 1.26
        ? Math.sin(a * 70) * 0.065 * (1 - smooth(a, 1.26, 1.56)) : 0;
      frame(camera, root, narrow ? 1.55 : 1.36, 0.76 + shake, (narrow ? 0.95 : 0.36) - a * 0.13,
        narrow ? 0.51 : 0.23, 2.65, narrow ? 3.75 : 4.4);
    } else {
      cue(REVEAL, 'parceiro');
      this.scatter(r, 0, 0.48, true);
      const p = smooth(r, 0, 2.7);
      const wide = camera.aspect >= 1.2;
      rig.prop.visible = true;
      rig.body.rotation.set(0, -0.15 + 0.46 * p, -0.05);
      rig.head.rotation.y = -0.15;
      rig.leftArm.rotation.x = -1.9 - Math.sin(r * 6) * 0.24;
      rig.leftArm.rotation.z = -0.55;
      const salute = this.kind === 'latinha' ? 1.96 : this.kind === 'copo' ? 1.18 : 0.86;
      rig.rightArm.rotation.x = -salute - Math.sin(r * 4) * 0.18;
      rig.body.position.y += 0.11 * Math.sin(Math.PI * clamp(r / 0.5));
      frame(camera, root, wide ? -0.21 * camera.aspect * 1.94 : 0, wide ? 0.92 : 0.68,
        -0.38 + 0.61 * p, -0.06, (wide ? 2.02 : 2.45) - 0.16 * p, 1.55);
    }
    this.confetti.instanceMatrix.needsUpdate = true;
    this.previous = t;
  }

  getUiState(t: number): CutsceneUiState {
    const lines = LINES[this.kind];
    const reveal = t >= REVEAL;
    return {
      kind: this.kind, active: true, elapsed: t,
      fadeBlack: Math.max(1 - t / 0.38, 1 - (UNLOCK_DURATION - t) / 0.32, 0),
      showTitleCard: false, showPhoneGroup: false, phoneMessageCount: 0,
      subtitleText: t < 0.27 || reveal ? '' : t < ACTION ? lines.setup : lines.punchline,
      subtitleHighlight: t >= ACTION ? lines.highlight : '',
      calloutTitle: reveal ? HELPERS_CONFIG[this.kind].name : '',
      calloutSubtitle: reveal ? lines.tip : '',
    };
  }
}
