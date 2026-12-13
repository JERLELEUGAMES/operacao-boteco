import * as THREE from 'three';
import type { EnemyEntity, HelperEntity } from '../game/types';
import type { CharacterRig } from './CharacterModels';

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function applyFlashColor(
  rig: CharacterRig,
  isFlashing: boolean,
  isStunned = false,
  isSlowed = false
): void {
  for (const mesh of rig.flashMeshes) {
    const mat = mesh.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
    if (isFlashing) {
      mat.emissive.setHex(0xef4444);
      mat.emissiveIntensity = 0.68;
    } else if (isStunned) {
      mat.emissive.setHex(0x38bdf8);
      mat.emissiveIntensity = 0.38;
    } else if (isSlowed) {
      mat.emissive.setHex(0xf59e0b);
      mat.emissiveIntensity = 0.28;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }
}

export function updateHelperAnimation(
  rig: CharacterRig,
  entity: HelperEntity,
  time: number,
  dt: number,
  cameraQuaternion: THREE.Quaternion
): void {
  if (rig.hpBarBg && rig.hpBarFill) {
    const showHp = !entity.dead && entity.hp < entity.maxHp;
    rig.hpBarBg.visible = showHp;
    rig.hpBarFill.visible = showHp;
    if (showHp) {
      rig.hpBarBg.quaternion.copy(cameraQuaternion);
      rig.hpBarFill.quaternion.copy(cameraQuaternion);
      const ratio = Math.max(0.01, entity.hp / entity.maxHp);
      rig.hpBarFill.scale.x = ratio;
      const mat = rig.hpBarFill.material as THREE.MeshBasicMaterial;
      mat.color.setHex(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);
    }
  }

  if (rig.levelBadge) {
    const ring = rig.levelBadge.getObjectByName('levelRing') as THREE.Mesh | undefined;
    if (ring) {
      ring.visible = entity.level > 1;
      const ringMat = ring.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(entity.level === 3 ? 0xfacc15 : 0x38bdf8);
    }
    for (let i = 0; i < 3; i++) {
      const star = rig.levelBadge.getObjectByName(`star_${i}`);
      if (star) {
        star.visible = entity.level >= 2 && i < entity.level;
        star.rotation.y += dt * 2.4;
      }
    }
  }

  if (rig.stunStars) {
    rig.stunStars.visible = entity.stunTimer > 0 && !entity.dead;
    if (rig.stunStars.visible) {
      rig.stunStars.rotation.y += dt * 5.2;
    }
  }

  if (rig.cadeiraUniforms && rig.hipPivot) {
    const cu = rig.cadeiraUniforms;
    if (entity.dead) {
      const progress = 1 - Math.max(0, entity.deathTimer) / 0.45;
      rig.hipPivot.rotation.z = damp(rig.hipPivot.rotation.z, progress * (Math.PI / 2), 14, dt);
      rig.hipPivot.position.y = damp(rig.hipPivot.position.y, -progress * 0.22, 14, dt);
      applyFlashColor(rig, true);
      return;
    }

    applyFlashColor(rig, entity.hitFlashTimer > 0, entity.stunTimer > 0);
    cu.uIdlePhase.value = time + entity.col * 0.55;

    // 3-phase heavy chair smash synchronized with 0.38s melee timer: wind-up (-0.50), full forward smash (+1.12), smooth recovery
    let targetSwing = 0;
    if (entity.attackAnimTimer > 0) {
      const p = 1 - Math.min(1, Math.max(0, entity.attackAnimTimer / 0.38));
      if (p < 0.24) {
        targetSwing = -0.50 * Math.sin((p / 0.24) * Math.PI);
      } else {
        targetSwing = 1.12 * Math.sin(((p - 0.24) / 0.76) * Math.PI);
      }
    }
    cu.uAttackSwing.value = damp(cu.uAttackSwing.value, targetSwing, 34, dt);

    let targetSquash = entity.hitFlashTimer > 0 ? 1.0 : 0;
    let targetHipY = 0;
    if (entity.upgradeAnimTimer > 0) {
      const jump = Math.sin((entity.upgradeAnimTimer / 0.65) * Math.PI);
      targetHipY = jump * 0.42;
      targetSquash = Math.max(targetSquash, jump * 0.65);
    }
    rig.hipPivot.rotation.z = damp(rig.hipPivot.rotation.z, 0, 14, dt);
    rig.hipPivot.position.y = damp(rig.hipPivot.position.y, targetHipY, 16, dt);
    cu.uHitSquash.value = damp(cu.uHitSquash.value, targetSquash, 18, dt);
    cu.uStunShake.value = damp(cu.uStunShake.value, entity.stunTimer > 0 ? 1 : 0, 16, dt);
    cu.uCheerAmount.value = damp(cu.uCheerAmount.value, 0, 14, dt);
    return;
  }

  if (rig.garrafaUniforms && rig.hipPivot) {
    const gu = rig.garrafaUniforms;
    if (entity.dead) {
      const progress = 1 - Math.max(0, entity.deathTimer) / 0.45;
      rig.hipPivot.rotation.z = damp(rig.hipPivot.rotation.z, progress * (Math.PI / 2), 14, dt);
      rig.hipPivot.position.y = damp(rig.hipPivot.position.y, -progress * 0.22, 14, dt);
      applyFlashColor(rig, true);
      return;
    }

    applyFlashColor(rig, entity.hitFlashTimer > 0, entity.stunTimer > 0);
    gu.uIdlePhase.value = time + entity.col * 0.65;

    let targetAttack = 0;
    if (entity.attackAnimTimer > 0) {
      targetAttack = Math.sin((entity.attackAnimTimer / 0.35) * Math.PI);
    }
    gu.uAttackSwing.value = damp(gu.uAttackSwing.value, targetAttack, 24, dt);

    let targetSquash = entity.hitFlashTimer > 0 ? 1.0 : 0;
    let targetHipY = 0;
    if (entity.upgradeAnimTimer > 0) {
      const jump = Math.sin((entity.upgradeAnimTimer / 0.65) * Math.PI);
      targetHipY = jump * 0.42;
      targetSquash = Math.max(targetSquash, jump * 0.65);
    }
    rig.hipPivot.rotation.z = damp(rig.hipPivot.rotation.z, 0, 14, dt);
    rig.hipPivot.position.y = damp(rig.hipPivot.position.y, targetHipY, 16, dt);
    gu.uHitSquash.value = damp(gu.uHitSquash.value, targetSquash, 18, dt);
    gu.uStunShake.value = damp(gu.uStunShake.value, entity.stunTimer > 0 ? 1 : 0, 16, dt);
    gu.uCheerAmount.value = damp(gu.uCheerAmount.value, 0, 14, dt);
    return;
  }

  if (entity.dead) {
    const progress = 1 - Math.max(0, entity.deathTimer) / 0.45;
    rig.body.rotation.z = damp(rig.body.rotation.z, progress * (Math.PI / 2), 14, dt);
    rig.body.position.y = damp(rig.body.position.y, -progress * 0.2, 14, dt);
    applyFlashColor(rig, true);
    return;
  }

  applyFlashColor(rig, entity.hitFlashTimer > 0, entity.stunTimer > 0);

  // Squash & stretch on upgrade / hit / attack
  let targetScaleY = 1 + Math.sin(time * 3.2 + entity.col) * 0.025;
  let targetScaleXZ = 1 / Math.sqrt(targetScaleY);
  let targetPosY = Math.sin(time * 3.2 + entity.col) * 0.032;

  if (entity.upgradeAnimTimer > 0) {
    const jump = Math.sin((entity.upgradeAnimTimer / 0.65) * Math.PI);
    targetPosY = jump * 0.42;
    targetScaleY = 1 + jump * 0.18;
    targetScaleXZ = 1 + jump * 0.06;
  }

  rig.body.position.y = damp(rig.body.position.y, targetPosY, 16, dt);
  rig.body.scale.y = damp(rig.body.scale.y, targetScaleY, 14, dt);
  rig.body.scale.x = damp(rig.body.scale.x, targetScaleXZ, 14, dt);
  rig.body.scale.z = damp(rig.body.scale.z, targetScaleXZ, 14, dt);

  if (entity.stunTimer > 0) {
    rig.head.rotation.z = Math.sin(time * 14) * 0.25;
    rig.body.rotation.z = Math.sin(time * 9) * 0.09;
    return;
  }

  const tipsySway = Math.sin(time * 2.1 + entity.row + entity.col) * 0.05;
  rig.head.rotation.z = damp(rig.head.rotation.z, Math.sin(time * 1.8 + entity.col) * 0.07, 10, dt);
  rig.body.rotation.z = damp(rig.body.rotation.z, tipsySway, 10, dt);

  // Smooth interpolated attacks with torso anticipation/follow-through
  let targetRightArmX = -0.75;
  let targetLeftArmX = Math.sin(time * 2.4) * 0.08;
  let targetBodyX = 0;
  let targetBodyRotX = 0;
  let targetPropRotX = 0;

  if (entity.attackAnimTimer > 0) {
    const swing = Math.sin((entity.attackAnimTimer / 0.35) * Math.PI);
    if (entity.type === 'garrafa' || entity.type === 'pedrada' || entity.type === 'copo') {
      targetRightArmX = -0.85 - swing * 1.55;
      targetLeftArmX = -0.35 - swing * 0.6;
      targetBodyRotX = swing * 0.22;
      targetBodyX = swing * 0.08;
    } else if (entity.type === 'trabuco') {
      targetBodyX = -swing * 0.16;
      targetRightArmX = -0.9 + swing * 0.38;
      targetBodyRotX = -swing * 0.14;
    } else if (entity.type === 'latinha') {
      targetLeftArmX = -0.8 - swing * 1.25;
      targetRightArmX = -0.8 + swing * 1.25;
      targetBodyRotX = swing * 0.12;
    } else if (entity.type === 'cadeira') {
      targetPropRotX = swing * 0.65;
      targetBodyX = swing * 0.22;
      targetRightArmX = -1.0 - swing * 0.45;
      targetLeftArmX = -1.0 - swing * 0.45;
    }
  } else {
    if (entity.type === 'trabuco') {
      targetRightArmX = -0.9 + Math.sin(time * 2.5) * 0.05;
      targetLeftArmX = -0.75;
    } else if (entity.type === 'latinha') {
      targetLeftArmX = -0.75 + Math.sin(time * 3.1) * 0.08;
      targetRightArmX = -0.75 - Math.sin(time * 3.1) * 0.08;
    } else if (entity.type === 'cadeira') {
      targetLeftArmX = -1.0;
      targetRightArmX = -1.0;
    } else {
      targetRightArmX = -0.78 + Math.sin(time * 2.4 + entity.row) * 0.09;
    }
  }

  rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, targetRightArmX, 18, dt);
  rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, targetLeftArmX, 18, dt);
  rig.body.position.x = damp(rig.body.position.x, targetBodyX, 18, dt);
  rig.body.rotation.x = damp(rig.body.rotation.x, targetBodyRotX, 18, dt);
  rig.prop.rotation.x = damp(rig.prop.rotation.x, targetPropRotX, 18, dt);
}

export function updateEnemyAnimation(
  rig: CharacterRig,
  entity: EnemyEntity,
  time: number,
  dt: number,
  cameraQuaternion: THREE.Quaternion
): void {
  if (rig.nameTag) {
    rig.nameTag.visible = entity.state !== 'dying';
  }
  if (rig.nameTag) {
    rig.nameTag.visible = entity.state !== 'dying';
  }
  if (rig.hpBarBg && rig.hpBarFill) {
    const showHp =
      entity.state !== 'dying' &&
      (entity.type === 'chefe' || entity.hp < entity.maxHp);
    rig.hpBarBg.visible = showHp;
    rig.hpBarFill.visible = showHp;
    if (showHp) {
      rig.hpBarBg.quaternion.copy(cameraQuaternion);
      rig.hpBarFill.quaternion.copy(cameraQuaternion);
      const ratio = Math.max(0.01, entity.hp / entity.maxHp);
      rig.hpBarFill.scale.x = ratio;
      const mat = rig.hpBarFill.material as THREE.MeshBasicMaterial;
      mat.color.setHex(entity.type === 'chefe' ? 0xef4444 : ratio > 0.5 ? 0xf59e0b : 0xef4444);
    }
  }

  if (rig.bossAura) {
    const mat = rig.bossAura.material as THREE.MeshBasicMaterial;
    if (entity.state === 'scream_charge') {
      mat.color.setHex(0xfacc15);
      mat.opacity = 0.65 + Math.sin(time * 24) * 0.3;
      const pulse = 1.1 + Math.sin(time * 20) * 0.25;
      rig.bossAura.scale.setScalar(pulse);
    } else {
      mat.color.setHex(entity.bossTintHex ?? 0xef4444);
      mat.opacity = 0.45;
      rig.bossAura.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
    }
  }

  if (rig.esposaUniforms && rig.hipPivot) {
    const u = rig.esposaUniforms;
    const pivot = rig.hipPivot;

    if (entity.state === 'dying') {
      const progress = 1 - Math.max(0, entity.deathTimer) / 0.55;
      u.uWalkAmp.value = damp(u.uWalkAmp.value, 0, 14, dt);
      u.uAttackSwing.value = damp(u.uAttackSwing.value, 0, 14, dt);
      u.uHitSquash.value = damp(u.uHitSquash.value, 0.7, 16, dt);
      pivot.rotation.z = damp(pivot.rotation.z, -progress * (Math.PI / 2), 14, dt);
      pivot.rotation.y = damp(pivot.rotation.y, progress * 0.9, 14, dt);
      pivot.position.y = damp(pivot.position.y, -progress * 0.2, 14, dt);
      applyFlashColor(rig, true);
      return;
    }

    applyFlashColor(rig, entity.hitFlashTimer > 0, false, entity.slowTimer > 0);
    const isSlowed = entity.slowTimer > 0;
    u.uSlowAmount.value = damp(u.uSlowAmount.value, isSlowed ? 1 : 0, 12, dt);

    if (entity.state === 'attacking') {
      const swing =
        entity.attackAnimTimer > 0
          ? Math.sin((entity.attackAnimTimer / 0.35) * Math.PI)
          : 0;
      u.uWalkAmp.value = damp(u.uWalkAmp.value, 0.15, 16, dt);
      u.uAttackSwing.value = damp(u.uAttackSwing.value, swing, 22, dt);
      pivot.position.y = damp(pivot.position.y, swing * 0.1, 18, dt);
      pivot.rotation.x = damp(pivot.rotation.x, 0.14 + swing * 0.24, 20, dt);
      pivot.rotation.z = damp(pivot.rotation.z, Math.sin(time * 8) * 0.05, 14, dt);
      pivot.rotation.y = damp(pivot.rotation.y, -swing * 0.18, 18, dt);
    } else {
      const walkFreq = isSlowed ? 5.2 : 9.2;
      const phase = time * walkFreq + entity.row * 1.45;
      const stride = Math.sin(phase);
      const bounce = Math.abs(stride);

      u.uWalkPhase.value = phase;
      u.uWalkAmp.value = damp(u.uWalkAmp.value, isSlowed ? 0.65 : 1.0, 14, dt);
      u.uAttackSwing.value = damp(u.uAttackSwing.value, 0, 16, dt);

      pivot.position.y = damp(pivot.position.y, bounce * 0.085, 18, dt);
      pivot.rotation.x = damp(pivot.rotation.x, 0.07 + bounce * 0.045, 14, dt);
      pivot.rotation.z = damp(pivot.rotation.z, stride * 0.075, 16, dt);
      pivot.rotation.y = damp(pivot.rotation.y, -stride * 0.09, 16, dt);
    }

    const hitTarget = entity.hitFlashTimer > 0 ? 1 : 0;
    u.uHitSquash.value = damp(u.uHitSquash.value, hitTarget, 22, dt);
    rig.root.scale.x = damp(rig.root.scale.x, hitTarget ? 1.07 : 1, 16, dt);
    rig.root.scale.y = damp(rig.root.scale.y, hitTarget ? 0.93 : 1, 16, dt);
    rig.root.scale.z = damp(rig.root.scale.z, hitTarget ? 1.07 : 1, 16, dt);
    return;
  }

  if (rig.mecanicoUniforms && rig.hipPivot) {
    const u = rig.mecanicoUniforms;
    const pivot = rig.hipPivot;

    if (entity.state === 'dying') {
      const progress = 1 - Math.max(0, entity.deathTimer) / 0.55;
      u.uDriveAmp.value = damp(u.uDriveAmp.value, 0, 14, dt);
      u.uAttackSwing.value = damp(u.uAttackSwing.value, 0, 14, dt);
      u.uHitSquash.value = damp(u.uHitSquash.value, 0.75, 16, dt);
      pivot.rotation.x = damp(pivot.rotation.x, progress * (Math.PI / 2.2), 14, dt);
      pivot.rotation.y = damp(pivot.rotation.y, progress * 0.45, 14, dt);
      pivot.position.y = damp(pivot.position.y, -progress * 0.18, 14, dt);
      applyFlashColor(rig, true);
      return;
    }

    applyFlashColor(rig, entity.hitFlashTimer > 0, false, entity.slowTimer > 0);
    const isSlowed = entity.slowTimer > 0;
    u.uSlowAmount.value = damp(u.uSlowAmount.value, isSlowed ? 1 : 0, 12, dt);

    if (entity.state === 'attacking') {
      const swing =
        entity.attackAnimTimer > 0
          ? Math.sin((entity.attackAnimTimer / 0.35) * Math.PI)
          : 0;
      u.uDrivePhase.value = time * 18;
      u.uDriveAmp.value = damp(u.uDriveAmp.value, 0.35, 16, dt);
      u.uAttackSwing.value = damp(u.uAttackSwing.value, swing, 22, dt);
      pivot.position.y = damp(pivot.position.y, swing * 0.08, 18, dt);
      // Car nose pitches forward (+Z rot) on ram/strike and rocks slightly
      pivot.rotation.z = damp(pivot.rotation.z, swing * 0.11, 20, dt);
      pivot.rotation.x = damp(pivot.rotation.x, Math.sin(time * 12) * 0.04, 16, dt);
      pivot.rotation.y = damp(pivot.rotation.y, -swing * 0.06, 18, dt);
    } else {
      const driveFreq = isSlowed ? 6.0 : 10.5;
      const phase = time * driveFreq + entity.row * 1.7;
      const bounce = Math.abs(Math.sin(phase));
      const engineBuzz = Math.sin(time * 28) * 0.008;

      u.uDrivePhase.value = phase;
      u.uDriveAmp.value = damp(u.uDriveAmp.value, isSlowed ? 0.55 : 1.0, 14, dt);
      u.uAttackSwing.value = damp(u.uAttackSwing.value, 0, 16, dt);

      pivot.position.y = damp(pivot.position.y, bounce * 0.032 + engineBuzz, 20, dt);
      pivot.rotation.z = damp(pivot.rotation.z, 0.025 + Math.cos(phase) * 0.02, 16, dt);
      pivot.rotation.x = damp(pivot.rotation.x, Math.sin(phase * 0.5) * 0.035, 14, dt);
      pivot.rotation.y = damp(pivot.rotation.y, Math.sin(phase * 0.5) * 0.045, 14, dt);
    }

    const hitTarget = entity.hitFlashTimer > 0 ? 1 : 0;
    u.uHitSquash.value = damp(u.uHitSquash.value, hitTarget, 22, dt);
    rig.root.scale.x = damp(rig.root.scale.x, hitTarget ? 1.06 : 1, 16, dt);
    rig.root.scale.y = damp(rig.root.scale.y, hitTarget ? 0.92 : 1, 16, dt);
    rig.root.scale.z = damp(rig.root.scale.z, hitTarget ? 1.06 : 1, 16, dt);
    return;
  }

  if (entity.state === 'dying') {
    const maxT = entity.type === 'chefe' ? 1.1 : 0.55;
    const progress = 1 - Math.max(0, entity.deathTimer) / maxT;
    rig.body.rotation.z = damp(rig.body.rotation.z, -progress * (Math.PI / 2), 14, dt);
    rig.body.position.y = damp(rig.body.position.y, -progress * 0.22, 14, dt);
    applyFlashColor(rig, true);
    return;
  }

  applyFlashColor(rig, entity.hitFlashTimer > 0, false, entity.slowTimer > 0);

  if (entity.state === 'scream_charge') {
    rig.head.rotation.x = damp(rig.head.rotation.x, -0.35, 16, dt);
    rig.leftArm.rotation.x = -2.2 + Math.sin(time * 26) * 0.22;
    rig.rightArm.rotation.x = -2.2 - Math.sin(time * 26) * 0.22;
    rig.body.position.y = Math.abs(Math.sin(time * 18)) * 0.14;
    return;
  }

  rig.head.rotation.x = damp(rig.head.rotation.x, 0, 12, dt);

  if (entity.state === 'attacking') {
    const swing =
      entity.attackAnimTimer > 0
        ? Math.sin((entity.attackAnimTimer / 0.35) * Math.PI)
        : 0;
    rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, -0.5 - swing * 1.55, 20, dt);
    rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, -0.35 - swing * 0.35, 18, dt);
    rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, 0, 14, dt);
    rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, 0, 14, dt);
    rig.body.position.y = damp(rig.body.position.y, swing * 0.06, 16, dt);
    rig.body.rotation.x = damp(rig.body.rotation.x, swing * 0.16, 16, dt);
  } else {
    // Match the stride to both the original pace and mid-wave speed boosts.
    const baseFreq = entity.type === 'chefe' ? 5.5 : 3 + 13 * entity.speed;
    const walkFreq = entity.slowTimer > 0 ? baseFreq * 0.58 : baseFreq;
    const phase = time * walkFreq + entity.row * 1.3;
    const stride = Math.sin(phase);
    const bounce = Math.abs(stride);

    rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, stride * 0.62, 18, dt);
    rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, -stride * 0.62, 18, dt);
    rig.leftArm.rotation.x = damp(
      rig.leftArm.rotation.x,
      entity.type === 'vizinha' ? -0.95 + stride * 0.15 : -stride * 0.42,
      18,
      dt
    );
    rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, stride * 0.52 - 0.25, 18, dt);
    rig.body.position.y = damp(
      rig.body.position.y,
      bounce * (entity.type === 'chefe' ? 0.1 : 0.06),
      18,
      dt
    );
    // Subtle natural torso lean & shoulder roll during stride
    rig.body.rotation.x = damp(rig.body.rotation.x, 0.06 + bounce * 0.04, 14, dt);
    rig.head.rotation.z = damp(rig.head.rotation.z, stride * 0.06, 14, dt);
  }

  if (entity.screamJustFiredTimer > 0) {
    rig.root.scale.setScalar(1 + Math.sin(time * 40) * 0.045);
  } else if (entity.hitFlashTimer > 0) {
    rig.root.scale.set(1.06, 0.94, 1.06);
  } else {
    rig.root.scale.x = damp(rig.root.scale.x, 1, 14, dt);
    rig.root.scale.y = damp(rig.root.scale.y, 1, 14, dt);
    rig.root.scale.z = damp(rig.root.scale.z, 1, 14, dt);
  }
}

function smoothUniform(u: { value: number }, target: number, rate = 0.18): void {
  u.value += (target - u.value) * rate;
}

export function updateOwnerAnimation(
  rig: CharacterRig,
  phase: string,
  hasAlert: boolean,
  time: number
): void {
  if (rig.ownerUniforms && rig.hipPivot) {
    const u = rig.ownerUniforms;
    u.uIdlePhase.value = time;
    u.uWipePhase.value = time * 4.8;
    if (phase === 'victory' || phase === 'victory_anim') {
      rig.hipPivot.position.y = Math.abs(Math.sin(time * 9)) * 0.28;
      smoothUniform(u.uCheerAmount, 1, 0.25);
      smoothUniform(u.uShockAmount, 0, 0.25);
      smoothUniform(u.uCommandAmount, 0.35, 0.2);
      smoothUniform(u.uWipeAmp, 0, 0.25);
      smoothUniform(u.uDrinkAmount, 0, 0.25);
      smoothUniform(u.uTipTalkAmount, 0, 0.25);
      smoothUniform(u.uHeadTurn, Math.sin(time * 3.5) * 0.18, 0.2);
      smoothUniform(u.uHeadNod, Math.sin(time * 7) * 0.08, 0.2);
      return;
    }
    if (phase === 'defeat') {
      rig.hipPivot.position.y = -0.1;
      smoothUniform(u.uCheerAmount, 0, 0.22);
      smoothUniform(u.uShockAmount, 0.45, 0.22);
      smoothUniform(u.uCommandAmount, 0, 0.22);
      smoothUniform(u.uWipeAmp, 0, 0.22);
      smoothUniform(u.uDrinkAmount, 0, 0.22);
      smoothUniform(u.uTipTalkAmount, 0, 0.22);
      smoothUniform(u.uHeadTurn, Math.sin(time * 1.4) * 0.12, 0.15);
      smoothUniform(u.uHeadNod, 0.28, 0.15);
      return;
    }
    if (hasAlert) {
      rig.hipPivot.position.y = Math.abs(Math.sin(time * 14)) * 0.13;
      smoothUniform(u.uShockAmount, 1, 0.28);
      smoothUniform(u.uCheerAmount, 0, 0.28);
      smoothUniform(u.uCommandAmount, 0.45, 0.22);
      smoothUniform(u.uWipeAmp, 0, 0.28);
      smoothUniform(u.uDrinkAmount, 0, 0.28);
      smoothUniform(u.uTipTalkAmount, 0.3, 0.22);
      smoothUniform(u.uHeadTurn, Math.sin(time * 6.5) * 0.34, 0.25);
      smoothUniform(u.uHeadNod, Math.sin(time * 10) * 0.08, 0.25);
      return;
    }
    // Natural bartender idle: alternating glass wiping, checking the patio entrance, and periodic sip
    const sipPhase = time % 11.0;
    const isSipping = sipPhase > 8.6 ? Math.sin(((sipPhase - 8.6) / 2.4) * Math.PI) : 0;
    rig.hipPivot.position.y = Math.sin(time * 2.4) * 0.022;
    smoothUniform(u.uShockAmount, 0, 0.15);
    smoothUniform(u.uCheerAmount, 0, 0.15);
    smoothUniform(u.uCommandAmount, 0, 0.15);
    smoothUniform(u.uTipTalkAmount, 0, 0.15);
    smoothUniform(u.uDrinkAmount, isSipping, 0.2);
    smoothUniform(u.uWipeAmp, Math.max(0.15, 0.82 - isSipping * 0.7), 0.18);
    smoothUniform(u.uHeadTurn, Math.sin(time * 0.65) * 0.26, 0.12);
    smoothUniform(u.uHeadNod, Math.sin(time * 1.9) * 0.04, 0.12);
    return;
  }

  if (phase === 'victory' || phase === 'victory_anim') {
    rig.body.position.y = Math.abs(Math.sin(time * 9)) * 0.32;
    rig.leftArm.rotation.x = -2.4;
    rig.rightArm.rotation.x = -2.4;
    return;
  }
  if (phase === 'defeat') {
    rig.body.position.y = -0.1;
    rig.head.rotation.x = 0.4;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    return;
  }
  if (hasAlert) {
    rig.body.position.y = Math.abs(Math.sin(time * 14)) * 0.14;
    rig.leftArm.rotation.x = -2.1 + Math.sin(time * 16) * 0.25;
    rig.rightArm.rotation.x = -2.1 - Math.sin(time * 16) * 0.25;
    rig.head.rotation.x = 0;
    return;
  }
  rig.body.position.y = Math.sin(time * 2.4) * 0.025;
  rig.head.rotation.x = 0;
  rig.leftArm.rotation.x = -0.35 + Math.sin(time * 2.4) * 0.06;
  rig.rightArm.rotation.x = -0.45 - Math.sin(time * 2.4) * 0.08;
}

export type OwnerTipMood = 'talk' | 'urgent' | 'point' | 'coins';

export function updateOwnerTipsAnimation(
  rig: CharacterRig,
  mood: OwnerTipMood,
  time: number,
  pulseBoost = 0
): void {
  const u = rig.ownerUniforms;
  if (!u || !rig.hipPivot) return;

  u.uIdlePhase.value = time;
  u.uWipePhase.value = time * 3.8;
  rig.body.rotation.y = Math.sin(time * 1.4) * 0.14;

  const isUrgent = mood === 'urgent';
  const isPoint = mood === 'point';
  const isCoins = mood === 'coins';

  rig.hipPivot.position.y = isUrgent
    ? Math.abs(Math.sin(time * 9)) * 0.08
    : Math.sin(time * 3.2) * 0.025 + pulseBoost * 0.07;

  smoothUniform(u.uTipTalkAmount, isUrgent ? 0.85 : 1.0, 0.2);
  smoothUniform(u.uCommandAmount, isPoint ? 0.68 : isUrgent ? 0.45 : pulseBoost * 0.7, 0.18);
  smoothUniform(u.uShockAmount, isUrgent ? 0.55 + Math.sin(time * 7) * 0.15 : 0, 0.2);
  smoothUniform(u.uCheerAmount, isCoins ? 0.28 + pulseBoost * 0.55 : pulseBoost * 0.45, 0.18);
  smoothUniform(u.uWipeAmp, isUrgent ? 0 : 0.22, 0.18);
  smoothUniform(u.uDrinkAmount, !isUrgent && !isPoint && time % 12 > 10.2 ? 0.65 : 0, 0.16);
  smoothUniform(u.uHeadTurn, (isPoint ? -0.18 : 0.0) + Math.sin(time * 1.6) * 0.14, 0.16);
  smoothUniform(u.uHeadNod, Math.sin(time * (isUrgent ? 7.5 : 4.2)) * 0.09 + pulseBoost * 0.12, 0.2);
}

export function updateFriendAnimation(
  rig: CharacterRig,
  phase: string,
  hasAlert: boolean,
  time: number
): void {
  if (phase === 'victory' || phase === 'victory_anim') {
    rig.body.position.y = Math.abs(Math.sin(time * 10 + 1)) * 0.35;
    rig.rightArm.rotation.x = -2.2;
    return;
  }
  if (phase === 'defeat') {
    rig.body.position.y = -0.25;
    return;
  }
  if (hasAlert) {
    rig.body.position.y = -0.16;
    rig.rightArm.rotation.x = -1.2;
    return;
  }
  rig.body.position.y = Math.sin(time * 2.0) * 0.02;
  rig.rightArm.rotation.x = -0.85 + Math.sin(time * 1.8) * 0.25;
}
