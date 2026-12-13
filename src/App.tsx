import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SoundManager, type AudioSettings } from './audio/SoundManager';
import { CAMPAIGN_KEY, ORDERS_KEY, createRunId, readCampaign, readOrders, readPreferences, saveOrder, writeCampaign, writePreferences } from './browserStorage';
import type { OrderId } from './game/Orders';
import { OrderModal } from './ui/OrderModal';
import { CAMPAIGN } from './config/campaignConfig';
import type { HelperSpecialization, HelperType, UnlockableHelper } from './config/helpersConfig';
import { GameEngine } from './game/GameEngine';
import type { SidewalkKind } from './game/Sidewalk';
import type { HudSnapshot } from './game/types';
import { BotecoScene } from './three/BotecoScene';
import type { CutsceneUiState } from './three/CutsceneDirector';
import { BossOverlay } from './ui/BossOverlay';
import { CampaignModal } from './ui/CampaignModal';
import { CoolerPanel } from './ui/CoolerPanel';
import { CutsceneOverlay } from './ui/CutsceneOverlay';
import { DicaPanel } from './ui/DicaPanel';
import { EndScreen } from './ui/EndScreen';
import { HelperBar } from './ui/HelperBar';
import { HowToPlayModal } from './ui/HowToPlayModal';
import { HudTop } from './ui/HudTop';
import { Jukebox } from './ui/Jukebox';
import { MainMenu } from './ui/MainMenu';
import { SettingsModal } from './ui/SettingsModal';
import { SidewalkPanel } from './ui/SidewalkPanel';
import { SpeechBubbles, type ProjectedBubble } from './ui/SpeechBubbles';
import { SupportBar, supportShortcut } from './ui/SupportBar';
import { SurvivalStage } from './ui/SurvivalStage';
import { TaskModal } from './ui/TaskModal';
import { TutorialOverlay } from './ui/TutorialOverlay';
import { UpgradePopover } from './ui/UpgradePopover';

const Arcade = React.lazy(() => import('./ui/arcade/Arcade'));
function initialArcade() {
  const mode = new URLSearchParams(window.location.search).get('modo');
  return mode && ['jogos', 'tatica', 'sinuca', 'paulista', 'botao', 'chope'].includes(mode) ? mode : null;
}

export const App: React.FC = () => {
  const [campaign, setCampaign] = useState(readCampaign);
  const [orders, setOrders] = useState(readOrders);
  const [order, setOrder] = useState<OrderId | null>(null);
  const activeRun = useRef<{ id: string; replace: boolean } | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const sceneRef = useRef<BotecoScene | null>(null);
  const soundRef = useRef<SoundManager | null>(null);
  const [arcade, setArcade] = useState(initialArcade);
  const inArcade = useRef(!!arcade);
  const onStreet = useRef(false);
  const [street, setStreet] = useState<'menu' | 'campaign' | null>(null);
  const openStreet = useCallback((from: 'menu' | 'campaign') => {
    onStreet.current = true;
    setStreet(from);
  }, []);

  if (!engineRef.current) {
    const armor = new URLSearchParams(window.location.search).get('blindagem');
    engineRef.current = new GameEngine(armor === 'classica' || armor === 'onda12' ? armor : 'campanha');
    engineRef.current.completedTurns = campaign.completedTurns;
    engineRef.current.trincaUnlocked = campaign.trincaUnlocked === true;
    engineRef.current.completedOrders = orders;
  }
  if (!soundRef.current) {
    soundRef.current = new SoundManager();
  }

  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current!.getSnapshot());
  const earnOrder = useCallback((id: OrderId) => {
    const engine = engineRef.current!;
    const unlocked = saveOrder(id, engine.completedOrders);
    engine.completedOrders = unlocked;
    setOrders(unlocked);
  }, []);
  const [projectedBubbles, setProjectedBubbles] = useState<ProjectedBubble[]>([]);
  const [popoverCoords, setPopoverCoords] = useState<{ x: number; y: number } | null>(
    null
  );
  const [showCampaign, setShowCampaign] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCooler, setShowCooler] = useState(false);
  const [showSidewalk, setShowSidewalk] = useState(false);
  const [jukeboxOrigin, setJukeboxOrigin] = useState<'playing' | 'paused' | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const pendingUnlock = useRef<UnlockableHelper | undefined>(undefined);
  const [cutsceneUi, setCutsceneUi] = useState<CutsceneUiState | null>(null);
  const [preferences] = useState(() => readPreferences(soundRef.current!.getSettings()));
  const [tutorialEnabled, setTutorialEnabled] = useState(preferences.tutorialEnabled);
  const [tutorialDismissed, setTutorialDismissed] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [audioSettings, setAudioSettings] = useState(preferences.audio);

  useEffect(() => {
    soundRef.current?.updateSettings(preferences.audio);
  }, [preferences]);

  useEffect(() => {
    writePreferences(audioSettings, tutorialEnabled);
  }, [audioSettings, tutorialEnabled]);

  // Sync game events to Audio & 3D Effects
  useEffect(() => {
    const engine = engineRef.current!;
    const sound = soundRef.current!;

    const unsub = engine.subscribe((event) => {
      sound.handleGameEvent(event);
      sceneRef.current?.handleGameEvent(event);

      if (event.type === 'wave_start') setShowCooler(false);
      if (event.type === 'wave_clear' && event.waveNumber === 7) openStreet('campaign');
      if (event.type === 'victory') pendingUnlock.current = event.unlockedHelper;

      if (event.type === 'checkpoint_changed' || event.type === 'victory' || event.type === 'defeat') {
        const checkpoint = engine.getCheckpoint();
        const run = activeRun.current;
        if (run && (checkpoint || event.type !== 'checkpoint_changed')) {
          const saved = writeCampaign({
            runId: run.id,
            checkpoint,
            completedTurns: engine.completedTurns,
            ...(engine.trincaUnlocked && { trincaUnlocked: true }),
          }, run.replace);
          run.replace = false;
          engine.completedTurns = saved.completedTurns;
          engine.trincaUnlocked ||= saved.trincaUnlocked === true;
          setCampaign(saved);
        }
      }
    });

    return unsub;
  }, [openStreet]);

  useEffect(() => {
    const syncCampaign = (event: StorageEvent) => {
      if (event.key === ORDERS_KEY) {
        const unlocked = readOrders();
        engineRef.current!.completedOrders = unlocked;
        setOrders(unlocked);
        return;
      }
      if (event.key !== CAMPAIGN_KEY) return;
      const saved = readCampaign();
      const engine = engineRef.current!;
      engine.completedTurns = Math.max(engine.completedTurns, saved.completedTurns);
      engine.trincaUnlocked ||= saved.trincaUnlocked === true;
      setCampaign({
        ...saved,
        completedTurns: engine.completedTurns,
        ...(engine.trincaUnlocked && { trincaUnlocked: true }),
      });
    };
    window.addEventListener('storage', syncCampaign);
    return () => window.removeEventListener('storage', syncCampaign);
  }, []);

  // Main Three.js + Game Loop
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = engineRef.current!;
    let botecoScene: BotecoScene;
    try {
      botecoScene = new BotecoScene(host, engine, () => {
        soundRef.current?.playThunder();
      });
    } catch (err) {
      console.error('Erro ao inicializar WebGL:', err);
      setWebglError(
        'Seu navegador ou dispositivo não conseguiu iniciar o contexto WebGL 3D necessário para rodar o Operação Boteco.'
      );
      return;
    }
    sceneRef.current = botecoScene;
    if (new URLSearchParams(window.location.search).get('modo') === 'sobrevivencia') openStreet('menu');

    // Start menu music and unlock on first user interaction
    soundRef.current?.playMenuMusic();
    const unlockOnce = () => {
      soundRef.current?.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let uiSyncAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.25);
      lastTime = now;
      if (inArcade.current || onStreet.current) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      engine.update(dt);
      // Keep the victory celebration first. The reward is already saved, even on skip.
      if (engine.phase === 'victory' && pendingUnlock.current) {
        const partner = pendingUnlock.current;
        pendingUnlock.current = undefined;
        const sound = soundRef.current!;
        sound.setGamePaused(true);
        const audio = sound.getSettings();
        if (sound.getJukeboxState().paused) audio.musicVolume = 0;
        setCutsceneUi(botecoScene.startCutscene(partner, audio, () => {
          setCutsceneUi(null);
          setHud(engine.getSnapshot());
        }));
      }
      if (!engine.taskSystem.activeTask?.isOpen) botecoScene.update(dt);

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.06) {
        uiSyncAccum = 0;
        const snap = engine.getSnapshot();
        setHud(snap);
        setAutoOrbit(botecoScene.isAutoOrbiting());
        setCutsceneUi(
          botecoScene.isCutsceneActive() ? botecoScene.getCutsceneUiState() : null
        );

        if (snap.selectedHelperData) {
          const pt = botecoScene.projectToScreen(
            snap.selectedHelperData.x,
            snap.selectedHelperData.row,
            1.9
          );
          setPopoverCoords(pt.visible ? { x: pt.x, y: pt.y } : null);
        } else {
          setPopoverCoords(null);
        }

        if (snap.bubbles.length > 0 && snap.phase === 'playing') {
          const nextBubbles: ProjectedBubble[] = [];
          for (const b of snap.bubbles) {
            const yOff = b.variant === 'damage' || b.variant === 'tip' ? 2.45 : 1.95;
            const pt = botecoScene.projectToScreen(b.x, b.row, yOff);
            if (pt.visible) {
              nextBubbles.push({ ...b, screenX: pt.x, screenY: pt.y });
            }
          }
          setProjectedBubbles(nextBubbles);
        } else {
          setProjectedBubbles([]);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      soundRef.current?.stopMusic();
      botecoScene.dispose();
      sceneRef.current = null;
    };
  }, [openStreet]);

  useEffect(() => {
    soundRef.current?.setGamePaused(Boolean(cutsceneUi?.active) || (hud.phase === 'paused' && !jukeboxOrigin));
  }, [hud.phase, jukeboxOrigin, cutsceneUi?.active]);

  // Keyboard shortcuts (1-6 cards, Esc deselect/pause, P pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (inArcade.current || onStreet.current || sceneRef.current?.isCutsceneActive()) return;
      const engine = engineRef.current!;
      if (showCooler || showSidewalk || showSettings || jukeboxOrigin || engine.taskSystem.activeTask?.isOpen || e.repeat
        || (e.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) return;
      if (engine.phase !== 'playing' && engine.phase !== 'paused') return;

      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const action = supportShortcut(e.key);
      if (action) {
        if (engine.selectSupport(action)) soundRef.current?.playClick();
        setHud(engine.getSnapshot());
      } else if (engine.support.selected && e.key >= '1' && e.key <= '5') {
        engine.aimSupport(Number(e.key) - 1);
        setHud(engine.getSnapshot());
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const card = engine.availableHelpers[idx];
        if (card) {
          engine.selectCard(card);
          soundRef.current?.playClick();
          setHud(engine.getSnapshot());
        }
      } else if (e.key === 'Escape') {
        if (engine.phase === 'paused') {
          engine.setPaused(false);
        } else if (engine.support.selected) {
          engine.selectSupport(null);
        } else if (engine.selectedCard) {
          engine.selectCard(null);
        } else if (engine.selectedHelperId) {
          engine.selectPlacedHelper(null);
        } else {
          engine.togglePause();
        }
        setHud(engine.getSnapshot());
      } else if (e.key === 'p' || e.key === 'P') {
        engine.togglePause();
        setHud(engine.getSnapshot());
      } else if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') {
        sceneRef.current?.nudgeOrbit(-0.22);
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') {
        sceneRef.current?.nudgeOrbit(0.22);
      } else if (e.key === 'r' || e.key === 'R') {
        sceneRef.current?.resetCameraView();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCooler, showSidewalk, showSettings, jukeboxOrigin]);

  useEffect(() => {
    const onHidden = () => {
      const engine = engineRef.current!;
      if (!onStreet.current && document.hidden && engine.phase === 'playing' && !engine.taskSystem.activeTask?.isOpen) {
        engine.setPaused(true);
        setHud(engine.getSnapshot());
      }
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, []);

  const syncHudNow = () => {
    setHud(engineRef.current!.getSnapshot());
  };

  const handleTaskFinish = useCallback((id: string, won: boolean) => {
    const engine = engineRef.current!;
    if (engine.finishTask(id, won)) setHud(engine.getSnapshot());
  }, []);

  const enterMatch = (playCutscene = false) => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    sceneRef.current?.clearTransientEffects();
    sceneRef.current?.resetCameraView();
    setShowCampaign(false);
    setShowCooler(false);
    setTutorialDismissed(false);

    if (playCutscene && sceneRef.current) {
      soundRef.current?.stopMusic();
      const engine = engineRef.current!;
      engine.setPaused(true);
      setCutsceneUi(sceneRef.current.startCutscene('intro', soundRef.current!.getSettings(), () => {
        engine.setPaused(false);
        soundRef.current?.startMusic();
        setCutsceneUi(null);
        syncHudNow();
      }));
    } else {
      soundRef.current?.startMusic();
      setCutsceneUi(null);
    }

    syncHudNow();
  };

  const getLatestCampaign = () => {
    const latest = readCampaign();
    const current = latest.runId === null ? campaign : latest;
    return engineRef.current!.trincaUnlocked ? { ...current, trincaUnlocked: true as const } : current;
  };

  const handleStartGame = (
    turnIndex: number,
    freeLoadout = false,
    sidewalk: SidewalkKind | null = null,
    playCutscene = turnIndex === 0
  ) => {
    const engine = engineRef.current!;
    const latest = getLatestCampaign();
    const replacingSave = latest.checkpoint
      && (engine.phase === 'menu' || engine.phase === 'paused' || latest.runId !== activeRun.current?.id);
    if (replacingSave && !window.confirm('Iniciar o turno e substituir o ponto salvo?')) return;
    engine.completedTurns = Math.max(engine.completedTurns, latest.completedTurns);
    engine.trincaUnlocked ||= latest.trincaUnlocked === true;
    const previousRun = activeRun.current;
    activeRun.current = { id: createRunId(), replace: true };
    if (engine.startNewGame(turnIndex, freeLoadout, sidewalk)) enterMatch(playCutscene);
    else activeRun.current = previousRun;
  };

  const handleResume = () => {
    const engine = engineRef.current!;
    const latest = getLatestCampaign();
    engine.completedTurns = Math.max(engine.completedTurns, latest.completedTurns);
    engine.trincaUnlocked ||= latest.trincaUnlocked === true;
    if (!engine.restoreCheckpoint(latest.checkpoint)) {
      setCampaign(latest);
      return;
    }
    const id = createRunId();
    activeRun.current = { id, replace: false };
    setCampaign(writeCampaign({ ...latest, runId: id }, true));
    enterMatch();
  };

  const handleBackToMenu = () => {
    soundRef.current?.playClick();
    soundRef.current?.playMenuMusic();
    sceneRef.current?.skipCutscene();
    setCutsceneUi(null);
    sceneRef.current?.clearTransientEffects();
    engineRef.current!.returnToMenu();
    setShowCooler(false);
    syncHudNow();
  };

  const handleTogglePause = () => {
    soundRef.current?.playClick();
    engineRef.current!.togglePause();
    syncHudNow();
  };

  const handleRestart = () => handleStartGame(hud.turnIndex, hud.freeLoadout, hud.sidewalk?.kind, true);

  const handleOpenSidewalk = () => {
    const engine = engineRef.current!;
    if (engine.phase !== 'playing' || !engine.canUseSidewalk || showCooler
      || engine.taskSystem.activeTask?.isOpen) return;
    engine.setPaused(true);
    setShowSidewalk(true);
    syncHudNow();
  };

  const handleCloseSidewalk = (row?: number) => {
    const engine = engineRef.current!;
    engine.setPaused(false);
    if (row !== undefined) engine.playSidewalk(row);
    setShowSidewalk(false);
    syncHudNow();
  };

  const handleSelectCard = (type: HelperType) => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    engineRef.current!.selectCard(type);
    syncHudNow();
  };

  const previewUpgrade = useCallback((option?: HelperSpecialization) => {
    if (sceneRef.current) sceneRef.current.upgradePreview = option;
  }, []);

  const handleUpgradeHelper = (helperId: string, specialization?: HelperSpecialization) => {
    engineRef.current!.upgradeHelper(helperId, specialization);
    syncHudNow();
  };

  const handleRemoveHelper = (helperId: string) => {
    engineRef.current!.removeHelper(helperId);
    syncHudNow();
  };

  const handleChangeAudio = (partial: Partial<AudioSettings>) => {
    soundRef.current!.unlock();
    soundRef.current!.updateSettings(partial);
    const updated = soundRef.current!.getSettings();
    setAudioSettings(updated);
    sceneRef.current?.setCutsceneAudio(updated);
  };

  const handleToggleMute = () => {
    soundRef.current!.unlock();
    soundRef.current!.toggleMute();
    const updated = soundRef.current!.getSettings();
    setAudioSettings(updated);
    sceneRef.current?.setCutsceneAudio(updated);
  };

  const handleOpenJukebox = () => {
    const engine = engineRef.current!;
    if ((engine.phase !== 'playing' && engine.phase !== 'paused')
      || showCooler || engine.taskSystem.activeTask?.isOpen) return;
    setJukeboxOrigin(engine.phase);
    engine.setPaused(true);
    soundRef.current!.unlock();
    syncHudNow();
  };

  const handleCloseJukebox = () => {
    if (jukeboxOrigin === 'playing') engineRef.current!.setPaused(false);
    setJukeboxOrigin(null);
    syncHudNow();
  };

  const inMatch =
    hud.phase === 'playing' ||
    hud.phase === 'paused' ||
    hud.phase === 'victory_anim' ||
    hud.phase === 'victory' ||
    hud.phase === 'defeat';

  return (
    <div
      className={inMatch && !street && !cutsceneUi?.active ? "game-shell in-match" : "game-shell"}
      style={{
        ['--ui-wood' as string]: `url(${import.meta.env.BASE_URL}ui/wood-plank.webp)`,
        ['--ui-wood-dark' as string]: `url(${import.meta.env.BASE_URL}ui/wood-dark.webp)`,
        ['--ui-metal' as string]: `url(${import.meta.env.BASE_URL}ui/brushed-gold.webp)`,
      }}
    >
      <div ref={canvasHostRef} className="canvas-host" />

      {webglError && (
        <div className="end-backdrop" role="alertdialog" aria-modal="true" data-testid="webgl-error">
          <div className="end-card end-defeat">
            <div className="end-emoji">⚠️🖥️</div>
            <h2 className="end-title">NAVEGADOR SEM SUPORTE A WEBGL 3D</h2>
            <p className="end-desc">
              {webglError} Tente ativar a aceleração de hardware nas configurações do
              navegador ou abrir o jogo em uma versão atualizada do Chrome, Edge ou
              Firefox.
            </p>
            <div className="end-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => window.location.reload()}
              >
                🔄 TENTAR NOVAMENTE
              </button>
            </div>
          </div>
        </div>
      )}

      {street && sceneRef.current && (
        <SurvivalStage
          renderer={sceneRef.current}
          sound={soundRef.current}
          campaign={street === 'campaign'}
          muted={audioSettings.muted}
          onMute={handleToggleMute}
          onExit={() => {
            onStreet.current = false;
            if (street === 'menu') soundRef.current!.playMenuMusic();
            else soundRef.current!.setGamePaused(false);
            setStreet(null);
            syncHudNow();
          }}
        />
      )}

      {arcade && !webglError && (
        <React.Suspense fallback={<div className="menu-overlay">Abrindo o salão…</div>}>
          <Arcade initial={arcade} sound={soundRef.current} muted={audioSettings.muted} onMute={handleToggleMute}
            onExit={() => {
              inArcade.current = false;
              setArcade(null);
              soundRef.current!.playMenuMusic();
            }} />
        </React.Suspense>
      )}

      {!arcade && !street && !webglError && hud.phase === 'menu' && (
        <MainMenu
          onArcade={() => {
            inArcade.current = true;
            setArcade('jogos');
          }}
          onSurvival={() => openStreet('menu')}
          resumeWave={campaign.checkpoint ? campaign.checkpoint.waveIndex + 1 : null}
          onResume={handleResume}
          onPlay={() => setShowCampaign(true)}
          onHowToPlay={() => {
            soundRef.current?.unlock();
            soundRef.current?.playClick();
            setShowHowToPlay(true);
          }}
          onOpenSettings={() => {
            soundRef.current?.unlock();
            soundRef.current?.playClick();
            setShowSettings(true);
          }}
        />
      )}

      {!webglError && cutsceneUi?.active && (
        <CutsceneOverlay
          state={cutsceneUi}
          onSkip={() => {
            soundRef.current?.playClick();
            sceneRef.current?.skipCutscene();
          }}
        />
      )}

      {!street && !webglError && inMatch && !cutsceneUi?.active && (
        <>
          <HudTop
            hud={hud}
            onJunction={mode => {
              engineRef.current!.setJunction(mode);
              syncHudNow();
            }}
            muted={audioSettings.muted}
            autoOrbit={autoOrbit}
            onTogglePause={handleTogglePause}
            onRestart={handleRestart}
            onOpenSidewalk={handleOpenSidewalk}
            onToggleWaveSpeed={() => {
              engineRef.current!.toggleWaveSpeed();
              soundRef.current?.playClick();
              syncHudNow();
            }}
            onToggleMute={handleToggleMute}
            onOpenJukebox={handleOpenJukebox}
            onOpenSettings={() => {
              soundRef.current?.playClick();
              engineRef.current!.setPaused(true);
              syncHudNow();
              setShowSettings(true);
            }}
            onStartWave={() => {
              soundRef.current?.playClick();
              engineRef.current!.startWave();
              syncHudNow();
            }}
            onOpenTask={() => {
              soundRef.current?.playClick();
              engineRef.current!.openTask();
              syncHudNow();
            }}
            onOpenCooler={() => {
              soundRef.current?.playClick();
              setShowCooler(true);
            }}
            onToggleAutoOrbit={() => {
              soundRef.current?.playClick();
              if (sceneRef.current) {
                setAutoOrbit(sceneRef.current.toggleAutoOrbit360());
              }
            }}
            onResetCamera={() => {
              soundRef.current?.playClick();
              sceneRef.current?.resetCameraView();
              setAutoOrbit(false);
            }}
          />

          {showCooler && hud.cooler && hud.phase === 'playing' && (
            <CoolerPanel
              cooler={hud.cooler}
              onOpenGate={(row) => {
                const load = engineRef.current!.openCoolerGate(row);
                if (load) soundRef.current?.playCoolerRelease(load.ice, load.crates);
                syncHudNow();
              }}
              onClose={() => setShowCooler(false)}
            />
          )}

          <BossOverlay hud={hud} showWaveBanner={hud.waveState !== 'prep'} />
          <SpeechBubbles bubbles={projectedBubbles} />

          {hud.phase === 'playing' && hud.activeTask?.isOpen && (
            <TaskModal
              key={hud.activeTask.id}
              task={hud.activeTask}
              hud={hud}
              table={engineRef.current.taskSystem.table}
              onFinish={handleTaskFinish}
              onReward={choice => {
                engineRef.current!.chooseTaskReward(hud.activeTask!.id, choice);
                syncHudNow();
              }}
            />
          )}

          {hud.phase === 'playing' && (
            <HelperBar hud={hud} onSelectCard={handleSelectCard}>
              {(hud.waveState === 'spawning' || hud.waveState === 'clearing') && (
                <SupportBar hud={hud} onUse={action => {
                  if (engineRef.current!.selectSupport(action)) soundRef.current?.playClick();
                  syncHudNow();
                }} />
              )}
              {tutorialEnabled && !tutorialDismissed && (
                <TutorialOverlay hud={hud} onDismiss={() => setTutorialDismissed(true)} />
              )}
            </HelperBar>
          )}

          {hud.phase === 'playing' && <DicaPanel hud={hud} />}

          {hud.phase === 'playing' &&
            hud.selectedHelperData &&
            popoverCoords && (
              <UpgradePopover
                key={hud.selectedHelperData.id}
                helper={hud.selectedHelperData}
                junction={hud.junction}
                onPreview={previewUpgrade}
                gorjetas={hud.gorjetas}
                screenX={popoverCoords.x}
                screenY={popoverCoords.y}
                onUpgrade={handleUpgradeHelper}
                onRemove={handleRemoveHelper}
                onClose={() => {
                  engineRef.current!.selectPlacedHelper(null);
                  syncHudNow();
                }}
              />
            )}

          {hud.phase === 'paused' && !showSettings && !showSidewalk && jukeboxOrigin !== 'playing' && (
            <div className="pause-overlay" role="dialog" aria-modal="true">
              <div className="pause-box">
                <h2>⏸ JOGO PAUSADO</h2>
                <p>O menu permite voltar à preparação da última onda salva.</p>
                <div className="pause-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleTogglePause}
                  >
                    ▶ RETOMAR PARTIDA
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleRestart}
                  >
                    ↻ REINICIAR PARTIDA
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowSettings(true)}>
                    ⚙️ CONFIGURAÇÕES
                  </button>
                  <button type="button" className="btn btn-ghost" aria-haspopup="dialog" onClick={handleOpenJukebox}>
                    ♫ JUKEBOX
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleBackToMenu}
                  >
                    🏠 VOLTAR AO MENU
                  </button>
                </div>
              </div>
            </div>
          )}

          {(hud.phase === 'victory' || hud.phase === 'defeat') && (
            <EndScreen
              hud={hud}
              onOrder={setOrder}
              orders={orders}
              onPlayAgain={handleRestart}
              onNextTurn={hud.phase === 'victory' && hud.turnIndex + 1 < CAMPAIGN.length
                ? () => handleStartGame(hud.turnIndex + 1)
                : undefined}
              onBackToMenu={handleBackToMenu}
            />
          )}
        </>
      )}

      {showCampaign && (
        <CampaignModal
          completedTurns={campaign.completedTurns}
          orders={orders}
          onOrder={setOrder}
          trincaUnlocked={Boolean(campaign.trincaUnlocked)}
          onStart={handleStartGame}
          onClose={() => setShowCampaign(false)}
        />
      )}

      {order && <OrderModal id={order} earned={orders.includes(order)} onEarn={earnOrder} onClose={() => setOrder(null)} />}

      {showHowToPlay && (
        <HowToPlayModal
          onClose={() => {
            soundRef.current?.playClick();
            setShowHowToPlay(false);
          }}
        />
      )}

      {showSidewalk && hud.sidewalk && (
        <SidewalkPanel setup={hud.sidewalk} prep={hud.waveState === 'prep'}
          onApply={handleCloseSidewalk} onClose={() => handleCloseSidewalk()} />
      )}

      {showSettings && (
        <SettingsModal
          settings={audioSettings}
          tutorialEnabled={tutorialEnabled}
          onChangeAudio={handleChangeAudio}
          onToggleTutorial={setTutorialEnabled}
          onClose={() => {
            soundRef.current?.playClick();
            setShowSettings(false);
          }}
        />
      )}

      {jukeboxOrigin && (
        <Jukebox
          sound={soundRef.current}
          settings={audioSettings}
          onChangeAudio={handleChangeAudio}
          onClose={handleCloseJukebox}
        />
      )}
    </div>
  );
};

export default App;
