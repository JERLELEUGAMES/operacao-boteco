import * as THREE from 'three';
import type { AudioSettings } from '../audio/SoundManager';
import { UnlockCutscene, UNLOCK_DURATION } from './UnlockCutscene';
import type { HelperType, UnlockableHelper } from '../config/helpersConfig';
import { CutsceneAudio, type CutsceneCueId } from '../audio/CutsceneAudio';
import {
  createEnemyModel,
  createHelperModel,
  createOwnerModel,
  type CharacterRig,
} from './CharacterModels';

export const INTRO_CUTSCENE_DURATION = 36.5;

export type CutsceneKind = 'intro' | UnlockableHelper;

export interface CutsceneUiState {
  kind: CutsceneKind;
  active: boolean;
  elapsed: number;
  fadeBlack: number;
  showTitleCard: boolean;
  subtitleText: string;
  subtitleHighlight: string;
  showPhoneGroup: boolean;
  phoneMessageCount: number;
  calloutTitle: string;
  calloutSubtitle: string;
}

interface CameraShot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function lerpShot(a: CameraShot, b: CameraShot, t: number, arcHeight = 0): CameraShot {
  const k = clamp01(t);
  const pos = a.pos.clone().lerp(b.pos, k);
  if (arcHeight !== 0) {
    pos.y += Math.sin(k * Math.PI) * arcHeight;
  }
  return {
    pos,
    look: a.look.clone().lerp(b.look, k),
  };
}

export class CutsceneDirector {
  private unlock: UnlockCutscene | null = null;
  public readonly root = new THREE.Group();
  public active = false;
  public elapsed = 0;

  private ownerRig: CharacterRig | null = null;
  private bebums: Array<{ type: HelperType; rig: CharacterRig; basePos: THREE.Vector3 }> = [];
  private wives: CharacterRig[] = [];
  private glassProp: THREE.Mesh | null = null;
  private phoneProp: THREE.Mesh | null = null;

  private audio = new CutsceneAudio();
  private firedCues = new Set<CutsceneCueId>();
  private gameplayCameraPos = new THREE.Vector3(-0.4, 20, 21);
  private gameplayLookAt = new THREE.Vector3(-0.9, 0.55, -0.35);
  private onComplete?: () => void;

  public start(
    kind: CutsceneKind,
    gameplayCameraPos: THREE.Vector3,
    gameplayLookAt: THREE.Vector3,
    audio: AudioSettings,
    onComplete: () => void
  ): void {
    this.cleanup();
    this.gameplayCameraPos.copy(gameplayCameraPos);
    this.gameplayLookAt.copy(gameplayLookAt);
    this.onComplete = onComplete;
    this.elapsed = 0;
    this.active = true;
    this.firedCues.clear();
    this.audio.setSettings(audio);
    this.audio.startMusic();

    if (kind === 'intro') {
      this.stageActors();
    } else {
      this.unlock = new UnlockCutscene(kind);
      this.root.add(this.unlock.root);
    }
  }

  public setAudioSettings(audio: AudioSettings): void {
    this.audio.setSettings(audio);
  }

  public skip(): void {
    if (!this.active) return;
    this.finish();
  }

  private finish(): void {
    this.active = false;
    this.cleanup();
    const cb = this.onComplete;
    this.onComplete = undefined;
    cb?.();
  }

  private stageActors(): void {
    // 1. Bar Owner behind counter (using bar_owner_character.glb rig)
    const owner = createOwnerModel();
    owner.root.position.set(-9.35, 0.14, -1.35);
    this.root.add(owner.root);
    this.ownerRig = owner;

    // Counter props: beer glass + smartphone
    const props = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.065, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.1 })
    );
    glass.position.set(-8.32, 1.32, -1.25);
    props.add(glass);
    this.glassProp = glass;

    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.03, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.65,
      })
    );
    phone.position.set(-8.35, 1.22, -1.62);
    props.add(phone);
    this.phoneProp = phone;
    this.root.add(props);

    // 2. All 6 Bebuns hanging out around the boteco courtyard before battle
    const lineup: Array<{ type: HelperType; pos: THREE.Vector3; rotY: number }> = [
      { type: 'garrafa', pos: new THREE.Vector3(-4.2, 0.05, -3.5), rotY: -0.6 },
      { type: 'pedrada', pos: new THREE.Vector3(-2.4, 0.05, -2.9), rotY: -0.9 },
      { type: 'trabuco', pos: new THREE.Vector3(-5.0, 0.05, 0.2), rotY: -1.1 },
      { type: 'latinha', pos: new THREE.Vector3(-3.3, 0.05, 1.8), rotY: -1.0 },
      { type: 'cadeira', pos: new THREE.Vector3(-5.8, 0.05, 2.5), rotY: -1.2 },
      { type: 'copo', pos: new THREE.Vector3(-1.2, 0.05, -3.4), rotY: -0.8 },
    ];

    for (const item of lineup) {
      const rig = createHelperModel(item.type);
      rig.root.position.copy(item.pos);
      rig.body.rotation.y = item.rotY;
      this.root.add(rig.root);
      this.bebums.push({ type: item.type, rig, basePos: item.pos.clone() });
    }

    // 3. Approaching wives outside the right entrance gate
    for (let i = 0; i < 3; i++) {
      const wife = createEnemyModel('esposa');
      wife.root.position.set(10.8 + i * 1.1, 0.04, -0.8 + i * 0.85);
      if (wife.nameTag) wife.nameTag.visible = false;
      this.root.add(wife.root);
      this.wives.push(wife);
    }
  }

  private fireCueOnce(cue: CutsceneCueId): void {
    if (this.firedCues.has(cue)) return;
    this.firedCues.add(cue);
    this.audio.triggerCue(cue);
  }

  public update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.active) return;

    this.elapsed += dt;
    const t = this.elapsed;

    // Trigger synchronized audio & dialogue cues
    if (this.unlock) {
      this.unlock.update(t, camera, this.audio);
      if (t >= UNLOCK_DURATION) this.finish();
      return;
    }

    if (t >= 2.0) this.fireCueOnce('cena1_tranquila');
    if (t >= 6.4) this.fireCueOnce('cena2_barulho');
    if (t >= 9.6) this.fireCueOnce('cena2_nao');
    if (t >= 12.1) this.fireCueOnce('cena3_celular');
    if (t >= 14.4) this.fireCueOnce('cena3_abaixo');
    if (t >= 16.2) this.fireCueOnce('cena3_descobriram');
    if (t >= 18.2) this.fireCueOnce('cena4_rapaziada');
    if (t >= 21.1) this.fireCueOnce('cena4_defender');
    if (t >= 23.1) this.fireCueOnce('cena4_parceiros');
    if (t >= 25.1) this.fireCueOnce('cena4_segura');
    if (t >= 27.1) this.fireCueOnce('cena5_acao');
    if (t >= 27.9) this.fireCueOnce('cena5_esposa_grita');
    if (t >= 30.3) this.fireCueOnce('cena5_ferrou');
    if (t >= 31.8) this.fireCueOnce('cena5_prepara');

    // Animate Bar Owner procedural rig
    if (this.ownerRig?.ownerUniforms && this.ownerRig.hipPivot) {
      const u = this.ownerRig.ownerUniforms;
      u.uIdlePhase.value = t;
      u.uWipePhase.value = t * 5.2;

      if (t < 6.0) {
        // Cena 1: calm wiping glass dynamically, talking happily, then sip around t = 4.0..5.8
        const isDrinking = t >= 4.0;
        u.uTipTalkAmount.value = t >= 2.0 && t < 4.0 ? 0.45 : 0.0;
        u.uWipeAmp.value = isDrinking ? 0.15 : 1.0;
        u.uDrinkAmount.value = isDrinking ? Math.sin(clamp01((t - 4.0) / 1.8) * Math.PI) : 0;
        u.uHeadTurn.value = Math.sin(t * 1.1) * 0.18;
        u.uHeadNod.value = t >= 2.0 && t < 4.0 ? Math.sin(t * 4.5) * 0.08 : 0;
        u.uShockAmount.value = 0;
        u.uCommandAmount.value = 0;
        u.uCheerAmount.value = 0;
      } else if (t < 12.0) {
        // Cena 2: suspicious hand gesture looking at gate, then shocked arms waving!
        const isShocked = t >= 9.3;
        u.uWipeAmp.value = 0;
        u.uDrinkAmount.value = 0;
        u.uTipTalkAmount.value = isShocked ? 0.25 : 0.78;
        u.uHeadTurn.value = easeInOutCubic((t - 6.1) / 1.3) * -0.58;
        u.uHeadNod.value = isShocked ? Math.sin(t * 9) * 0.08 : 0.06;
        u.uShockAmount.value = isShocked ? easeOutCubic((t - 9.3) / 0.45) : 0;
        u.uCommandAmount.value = 0;
        u.uCheerAmount.value = 0;
      } else if (t < 18.0) {
        // Cena 3: slam glass, check phone actively, utter panic gesturing!
        const isPanic = t >= 14.2;
        u.uHeadTurn.value = isPanic ? Math.sin(t * 6.5) * 0.22 : -0.15;
        u.uHeadNod.value = isPanic ? Math.sin(t * 10) * 0.09 : 0.14;
        u.uTipTalkAmount.value = isPanic ? 0.85 : 0.95;
        u.uShockAmount.value = isPanic ? 0.95 : 0.35;
        u.uCommandAmount.value = isPanic ? 0.35 : 0;
        u.uWipeAmp.value = 0;
        u.uDrinkAmount.value = 0;
        if (this.glassProp) {
          this.glassProp.position.y = t < 12.4 ? 1.32 + (12.4 - t) * 0.4 : 1.28;
        }
        if (this.phoneProp) {
          this.phoneProp.position.y = t >= 12.5 ? 1.55 : 1.22;
          this.phoneProp.rotation.z = Math.sin(t * 35) * 0.05;
        }
      } else if (t < 27.0) {
        // Cena 4: energetic commander speech pointing dynamically & two-arm cheering!
        const isCheering = t >= 24.8;
        u.uShockAmount.value = 0;
        u.uDrinkAmount.value = 0;
        u.uWipeAmp.value = 0;
        u.uHeadTurn.value = Math.sin(t * 2.6) * 0.28;
        u.uHeadNod.value = Math.sin(t * 6.2) * 0.10;
        u.uTipTalkAmount.value = isCheering ? 0.35 : 0.72;
        u.uCommandAmount.value = isCheering ? 0.25 : 1.0;
        u.uCheerAmount.value = isCheering ? 1.0 : 0;
        this.ownerRig.hipPivot.position.y = t >= 18.2 ? 0.28 + Math.abs(Math.sin(t * 6.5)) * 0.07 : 0;
      } else {
        // Cena 5 & 6: frantic warning gestures & shaking hands
        this.ownerRig.hipPivot.position.y = Math.sin(t * 16) * 0.032;
        u.uCommandAmount.value = 0.55;
        u.uCheerAmount.value = 0;
        u.uTipTalkAmount.value = 0.65;
        u.uShockAmount.value = 1.0;
        u.uWipeAmp.value = 0;
        u.uHeadTurn.value = Math.sin(t * 8.5) * 0.18;
        u.uHeadNod.value = Math.sin(t * 12) * 0.09;
      }
    }

    // Animate all 6 Bebuns in Cena 4..6 (including GLB Garrafa uniform animation!)
    this.bebums.forEach((b, idx) => {
      const turnProgress = clamp01((t - 18.4) / 1.0);
      if (t >= 18.4) {
        // Face toward the Bar Owner then cheer toward entrance!
        const targetRot = t >= 24.8 ? Math.PI / 2 : -Math.PI / 2;
        b.rig.body.rotation.y += (targetRot - b.rig.body.rotation.y) * Math.min(1, dt * 6);
      }
      if (b.rig.cadeiraUniforms && b.rig.hipPivot) {
        const cu = b.rig.cadeiraUniforms;
        cu.uIdlePhase.value = t + idx;
        if (t >= 19.0 && t < 27.0) {
          b.rig.hipPivot.position.y = Math.abs(Math.sin(t * 7 + idx)) * 0.14;
          cu.uCheerAmount.value = 1.0;
          cu.uAttackSwing.value = Math.max(0, Math.sin(t * 5.5)) * 0.35;
        } else if (t >= 27.0) {
          b.rig.hipPivot.position.y = Math.sin(t * 4 + idx) * 0.03;
          cu.uCheerAmount.value = 0.25;
          cu.uAttackSwing.value = 0;
        } else {
          b.rig.hipPivot.position.y = Math.sin(t * 2.2 + idx) * 0.02 * (1 - turnProgress);
          cu.uCheerAmount.value = 0;
          cu.uAttackSwing.value = 0;
        }
        return;
      }
      if (b.rig.garrafaUniforms && b.rig.hipPivot) {
        const gu = b.rig.garrafaUniforms;
        gu.uIdlePhase.value = t + idx;
        if (t >= 19.0 && t < 27.0) {
          b.rig.hipPivot.position.y = Math.abs(Math.sin(t * 7 + idx)) * 0.15;
          gu.uCheerAmount.value = 1.0;
          gu.uAttackSwing.value = Math.max(0, Math.sin(t * 6)) * 0.35;
        } else if (t >= 27.0) {
          b.rig.hipPivot.position.y = Math.sin(t * 4 + idx) * 0.03;
          gu.uCheerAmount.value = 0.25;
          gu.uAttackSwing.value = 0;
        } else {
          b.rig.hipPivot.position.y = Math.sin(t * 2.2 + idx) * 0.02 * (1 - turnProgress);
          gu.uCheerAmount.value = 0;
          gu.uAttackSwing.value = 0;
        }
        return;
      }
      if (t >= 19.0 && t < 27.0) {
        b.rig.body.position.y = Math.abs(Math.sin(t * 7 + idx)) * 0.16;
        b.rig.rightArm.rotation.x = -1.6 + Math.sin(t * 9 + idx) * 0.45;
        b.rig.leftArm.rotation.x = -1.2 - Math.sin(t * 9 + idx) * 0.35;
      } else if (t >= 27.0) {
        b.rig.body.position.y = Math.sin(t * 4 + idx) * 0.03;
      } else {
        b.rig.body.position.y = Math.sin(t * 2.2 + idx) * 0.02 * (1 - turnProgress);
      }
    });

    // Animate approaching wives in Cena 2 & Cena 5
    this.wives.forEach((wife, idx) => {
      const march = t >= 27.0 ? (t - 27.0) * 0.55 : t >= 8.0 ? (t - 8.0) * 0.18 : 0;
      wife.root.position.x = 11.4 + idx * 0.9 - march;
      if (wife.esposaUniforms && wife.hipPivot) {
        wife.esposaUniforms.uWalkPhase.value = t * 8.5 + idx;
        wife.esposaUniforms.uWalkAmp.value = t >= 8.0 ? 1.0 : 0.35;
        wife.hipPivot.position.y = Math.abs(Math.sin(t * 8.5 + idx)) * 0.07;
      }
    });

    // Compute exact cinematic camera shot for time `t`
    const shot = this.evaluateCameraShot(t);
    camera.position.copy(shot.pos);
    camera.lookAt(shot.look);

    if (t >= INTRO_CUTSCENE_DURATION) {
      this.finish();
    }
  }

  private evaluateCameraShot(t: number): CameraShot {
    // Keyframes matching Scenes 1..6 (Dolly In, Pan, Whip Pan, Close-Up, Low Angle, Crane Up)
    // All owner shots keep >= 3.1m clearance outside the bar veranda posts & above/away from all Bebuns heads.
    const wideNight: CameraShot = {
      pos: new THREE.Vector3(6.8, 11.8, 15.8),
      look: new THREE.Vector3(-2.5, 1.5, -1.5),
    };
    const overRoofToBar: CameraShot = {
      pos: new THREE.Vector3(-3.2, 3.85, 3.5),
      look: new THREE.Vector3(-8.8, 1.48, -1.35),
    };
    const ownerCloseUp: CameraShot = {
      pos: new THREE.Vector3(-6.05, 2.22, 0.42),
      look: new THREE.Vector3(-9.35, 1.52, -1.35),
    };
    const gateSight: CameraShot = {
      pos: new THREE.Vector3(4.2, 2.45, 3.1),
      look: new THREE.Vector3(10.5, 1.15, 0.15),
    };
    const ownerDramaticZoom: CameraShot = {
      pos: new THREE.Vector3(-6.45, 2.08, -0.05),
      look: new THREE.Vector3(-9.35, 1.56, -1.35),
    };
    const bebumsPanStart: CameraShot = {
      pos: new THREE.Vector3(-0.4, 3.25, 5.4),
      look: new THREE.Vector3(-4.2, 1.05, -2.5),
    };
    const bebumsPanEnd: CameraShot = {
      pos: new THREE.Vector3(-1.4, 2.95, 5.9),
      look: new THREE.Vector3(-4.5, 1.05, 1.8),
    };
    const ownerLowAngle: CameraShot = {
      pos: new THREE.Vector3(-5.85, 1.62, 2.25),
      look: new THREE.Vector3(-9.35, 1.68, -1.35),
    };
    const gateLowAngle: CameraShot = {
      pos: new THREE.Vector3(5.6, 1.35, 2.5),
      look: new THREE.Vector3(10.8, 1.2, 0.0),
    };
    const gameplayFinal: CameraShot = {
      pos: this.gameplayCameraPos.clone(),
      look: this.gameplayLookAt.clone(),
    };

    if (t < 6.0) {
      // Cena 1: Travelling smooth from wide night roof to Bar Owner medium shot
      return lerpShot(wideNight, overRoofToBar, easeInOutCubic(t / 5.8), 0.8);
    }
    if (t < 9.0) {
      // Cena 2a: Dolly in to safe Close-up on Owner
      return lerpShot(overRoofToBar, ownerCloseUp, easeOutCubic((t - 6.0) / 1.8));
    }
    if (t < 12.0) {
      // Cena 2b: Arced Whip pan above Bebuns to right entrance gate
      return lerpShot(ownerCloseUp, gateSight, easeInOutCubic((t - 9.0) / 0.85), 1.45);
    }
    if (t < 18.0) {
      // Cena 3: Arced Whip back to Owner & dramatic dolly-in zoom
      if (t < 12.8) return lerpShot(gateSight, ownerCloseUp, easeInOutCubic((t - 12.0) / 0.75), 1.45);
      return lerpShot(ownerCloseUp, ownerDramaticZoom, easeInOutCubic((t - 14.2) / 3.2));
    }
    if (t < 27.0) {
      // Cena 4: Pan across Bebuns, then arced sweep to Low Angle commander speech (never clips Trabuco/Latinha)
      if (t < 22.5) return lerpShot(bebumsPanStart, bebumsPanEnd, easeInOutCubic((t - 18.0) / 4.2));
      return lerpShot(bebumsPanEnd, ownerLowAngle, easeInOutCubic((t - 22.5) / 1.8), 1.35);
    }
    if (t < 33.5) {
      // Cena 5: Low angle at gate, then cut to scared Owner
      if (t < 30.1) return lerpShot(gateLowAngle, gateSight, (t - 27.0) / 3.1);
      return lerpShot(ownerCloseUp, ownerDramaticZoom, (t - 30.1) / 3.2);
    }
    // Cena 6: Smooth Crane Up to exact normal gameplay camera position
    return lerpShot(ownerDramaticZoom, gameplayFinal, easeInOutCubic((t - 33.5) / 2.9));
  }

  public getUiState(): CutsceneUiState {
    if (this.unlock) return this.unlock.getUiState(this.elapsed);
    const t = this.elapsed;
    const fadeBlack = t < 1.2 ? 1 - clamp01(t / 1.2) : 0;
    const showTitleCard = t >= 0.4 && t <= 3.8;

    let subtitleText = '';
    let subtitleHighlight = '';
    if (t >= 2.0 && t < 5.8) {
      subtitleText = 'Ahhh... mais uma noite tranquila no meu querido boteco!';
      subtitleHighlight = 'noite tranquila';
    } else if (t >= 6.4 && t < 9.0) {
      subtitleText = 'Ué... que barulho é esse?';
      subtitleHighlight = 'barulho';
    } else if (t >= 9.6 && t < 11.9) {
      subtitleText = 'NÃO... NÃO... NÃO!';
      subtitleHighlight = 'NÃO';
    } else if (t >= 14.4 && t < 16.2) {
      subtitleText = 'É HOJE QUE ESSE BOTECO VAI ABAIXO!';
      subtitleHighlight = 'VAI ABAIXO!';
    } else if (t >= 16.2 && t < 18.0) {
      subtitleText = 'AS PATROAS DESCOBRIRAM TUDO!';
      subtitleHighlight = 'AS PATROAS';
    } else if (t >= 18.2 && t < 21.0) {
      subtitleText = 'Ô, RAPAZIADA! LARGA ESSE COPO E PRESTA ATENÇÃO!';
      subtitleHighlight = 'LARGA ESSE COPO';
    } else if (t >= 21.1 && t < 23.0) {
      subtitleText = 'Hoje nós vamos defender esse boteco!';
      subtitleHighlight = 'defender esse boteco';
    } else if (t >= 23.1 && t < 25.0) {
      subtitleText = 'Ninguém vai levar nossos parceiros!';
      subtitleHighlight = 'nossos parceiros';
    } else if (t >= 25.1 && t < 27.0) {
      subtitleText = 'SEGURA A PATROA!';
      subtitleHighlight = 'SEGURA A PATROA!';
    } else if (t >= 27.9 && t < 30.1) {
      subtitleText = 'EU SEI QUE ELE ESTÁ AÍ!';
      subtitleHighlight = 'ELE ESTÁ AÍ!';
    } else if (t >= 30.3 && t < 31.7) {
      subtitleText = 'Rapaziada... FERROU!';
      subtitleHighlight = 'FERROU!';
    } else if (t >= 31.8 && t < 34.4) {
      subtitleText = 'PREPARA QUE ELAS ESTÃO CHEGANDO!';
      subtitleHighlight = 'ELAS ESTÃO CHEGANDO!';
    }

    const showPhoneGroup = t >= 12.4 && t < 16.4;
    const phoneMessageCount =
      t >= 14.9 ? 4 : t >= 14.1 ? 3 : t >= 13.3 ? 2 : t >= 12.5 ? 1 : 0;

    let calloutTitle = '';
    let calloutSubtitle = '';
    if (t >= 33.6 && t < 35.1) {
      calloutTitle = 'OPERAÇÃO BOTECO INICIADA!';
      calloutSubtitle = 'Prepare-se para defender o balcão!';
    } else if (t >= 35.1 && t <= INTRO_CUTSCENE_DURATION) {
      calloutTitle = 'ESCOLHA SEUS BEBUNS E PREPARE A DEFESA!';
      calloutSubtitle = 'Posicione suas torres nas 5 linhas!';
    }

    return {
      kind: 'intro',
      active: this.active,
      elapsed: t,
      fadeBlack,
      showTitleCard,
      subtitleText,
      subtitleHighlight,
      showPhoneGroup,
      phoneMessageCount,
      calloutTitle,
      calloutSubtitle,
    };
  }

  public cleanup(): void {
    this.audio.stopMusic();
    this.unlock = null;
    this.ownerRig = null;
    this.bebums = [];
    this.wives = [];
    this.glassProp = null;
    this.phoneProp = null;

    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
        if (obj instanceof THREE.Mesh) {
          if (!obj.userData?.sharedGeometry) obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  }

  public dispose(): void {
    this.cleanup();
    this.audio.dispose();
  }
}
