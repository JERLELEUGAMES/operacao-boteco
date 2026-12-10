import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SoundManager, type AudioSettings } from './audio/SoundManager';
import type { HelperType } from './config/helpersConfig';
import { GameEngine } from './game/GameEngine';
import type { HudSnapshot } from './game/types';
import { BotecoScene } from './three/BotecoScene';
import { BossOverlay } from './ui/BossOverlay';
import { CoolerPanel } from './ui/CoolerPanel';
import { EndScreen } from './ui/EndScreen';
import { HelperBar } from './ui/HelperBar';
import { HowToPlayModal } from './ui/HowToPlayModal';
import { HudTop } from './ui/HudTop';
import { MainMenu } from './ui/MainMenu';
import { SettingsModal } from './ui/SettingsModal';
import { SpeechBubbles, type ProjectedBubble } from './ui/SpeechBubbles';
import { TaskModal } from './ui/TaskModal';
import { TutorialOverlay } from './ui/TutorialOverlay';
import { UpgradePopover } from './ui/UpgradePopover';

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const sceneRef = useRef<BotecoScene | null>(null);
  const soundRef = useRef<SoundManager | null>(null);

  if (!engineRef.current) {
    engineRef.current = new GameEngine();
  }
  if (!soundRef.current) {
    soundRef.current = new SoundManager();
  }

  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current!.getSnapshot());
  const [projectedBubbles, setProjectedBubbles] = useState<ProjectedBubble[]>([]);
  const [popoverCoords, setPopoverCoords] = useState<{ x: number; y: number } | null>(
    null
  );
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCooler, setShowCooler] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [tutorialEnabled, setTutorialEnabled] = useState(true);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    soundRef.current!.getSettings()
  );

  // Sync game events to Audio & 3D Effects
  useEffect(() => {
    const engine = engineRef.current!;
    const sound = soundRef.current!;

    const unsub = engine.subscribe((event) => {
      sound.handleGameEvent(event);
      sceneRef.current?.handleGameEvent(event);

      if (event.type === 'wave_start') setShowCooler(false);

      // Contextual tutorial auto-advancement (only when tutorial is active, i.e. >= 0)
      if (event.type === 'place_helper') {
        setTutorialStep((prev) => (prev >= 0 && prev <= 2 ? 3 : prev));
      } else if (event.type === 'tip_collect') {
        setTutorialStep((prev) => (prev === 0 ? 1 : prev));
      }
    });

    return unsub;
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
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      engine.update(dt);
      if (!engine.taskSystem.activeTask?.isOpen) botecoScene.update(dt);

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.06) {
        uiSyncAccum = 0;
        const snap = engine.getSnapshot();
        setHud(snap);
        setAutoOrbit(botecoScene.isAutoOrbiting());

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
  }, []);

  useEffect(() => {
    soundRef.current?.setMusicPaused(hud.phase === 'paused');
  }, [hud.phase]);

  // Keyboard shortcuts (1-6 cards, Esc deselect/pause, P pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current!;
      if (showCooler || engine.taskSystem.activeTask?.isOpen) return;
      if (engine.phase !== 'playing' && engine.phase !== 'paused') return;

      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const card = engine.availableHelpers[idx];
        if (card) {
          engine.selectCard(card);
          soundRef.current?.playClick();
          setHud(engine.getSnapshot());
        }
      } else if (e.key === 'Escape') {
        if (engine.selectedCard) {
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
  }, [showCooler]);

  const syncHudNow = () => {
    setHud(engineRef.current!.getSnapshot());
  };

  const handleTaskFinish = useCallback((id: string, won: boolean) => {
    const engine = engineRef.current!;
    if (engine.finishTask(id, won)) setHud(engine.getSnapshot());
  }, []);

  const handleStartGame = () => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    soundRef.current?.startMusic();
    sceneRef.current?.clearTransientEffects();
    engineRef.current!.startNewGame();
    setTutorialStep(tutorialEnabled ? 0 : -1);
    syncHudNow();
  };

  const handleBackToMenu = () => {
    soundRef.current?.playClick();
    soundRef.current?.playMenuMusic();
    sceneRef.current?.clearTransientEffects();
    engineRef.current!.returnToMenu();
    syncHudNow();
  };

  const handleTogglePause = () => {
    soundRef.current?.playClick();
    engineRef.current!.togglePause();
    syncHudNow();
  };

  const handleRestart = () => {
    soundRef.current?.playClick();
    soundRef.current?.startMusic();
    sceneRef.current?.clearTransientEffects();
    engineRef.current!.startNewGame();
    setTutorialStep(tutorialEnabled ? 0 : -1);
    syncHudNow();
  };

  const handleSelectCard = (type: HelperType) => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    engineRef.current!.selectCard(type);
    setTutorialStep((prev) => (prev === 1 ? 2 : prev));
    syncHudNow();
  };

  const handleUpgradeHelper = (helperId: string) => {
    engineRef.current!.upgradeHelper(helperId);
    syncHudNow();
  };

  const handleRemoveHelper = (helperId: string) => {
    engineRef.current!.removeHelper(helperId);
    syncHudNow();
  };

  const handleChangeAudio = (partial: Partial<AudioSettings>) => {
    soundRef.current!.unlock();
    soundRef.current!.updateSettings(partial);
    setAudioSettings(soundRef.current!.getSettings());
  };

  const handleToggleMute = () => {
    soundRef.current!.unlock();
    soundRef.current!.toggleMute();
    setAudioSettings(soundRef.current!.getSettings());
  };

  const inMatch =
    hud.phase === 'playing' ||
    hud.phase === 'paused' ||
    hud.phase === 'victory_anim' ||
    hud.phase === 'victory' ||
    hud.phase === 'defeat';

  return (
    <div className="game-shell">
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

      {!webglError && hud.phase === 'menu' && (
        <MainMenu
          onPlay={handleStartGame}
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

      {!webglError && inMatch && (
        <>
          <HudTop
            hud={hud}
            muted={audioSettings.muted}
            autoOrbit={autoOrbit}
            onTogglePause={handleTogglePause}
            onRestart={handleRestart}
            onToggleMute={handleToggleMute}
            onOpenSettings={() => {
              soundRef.current?.playClick();
              setShowSettings(true);
            }}
            onSkipPrep={() => {
              soundRef.current?.playClick();
              engineRef.current!.skipWavePrep();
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

          <BossOverlay hud={hud} showWaveBanner={!hud.activeTask} />
          <SpeechBubbles bubbles={projectedBubbles} />

          {hud.phase === 'playing' && hud.activeTask?.isOpen && (
            <TaskModal key={hud.activeTask.id} task={hud.activeTask} onFinish={handleTaskFinish} />
          )}

          {hud.phase === 'playing' && (
            <HelperBar hud={hud} onSelectCard={handleSelectCard}>
              {tutorialEnabled && tutorialStep >= 0 && (
                <TutorialOverlay
                  step={tutorialStep}
                  onNext={() => {
                    soundRef.current?.playClick();
                    setTutorialStep((s) => (s >= 5 ? -1 : s + 1));
                  }}
                  onSkip={() => {
                    soundRef.current?.playClick();
                    setTutorialStep(-1);
                  }}
                />
              )}
            </HelperBar>
          )}

          {hud.phase === 'playing' &&
            hud.selectedHelperData &&
            popoverCoords && (
              <UpgradePopover
                helper={hud.selectedHelperData}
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

          {hud.phase === 'paused' && (
            <div className="pause-overlay" role="dialog" aria-modal="true">
              <div className="pause-box">
                <h2>⏸ JOGO PAUSADO</h2>
                <p>Os garçons deram uma segurada no turno.</p>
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
              onPlayAgain={handleRestart}
              onBackToMenu={handleBackToMenu}
            />
          )}
        </>
      )}

      {showHowToPlay && (
        <HowToPlayModal
          onClose={() => {
            soundRef.current?.playClick();
            setShowHowToPlay(false);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={audioSettings}
          tutorialEnabled={tutorialEnabled}
          onChangeAudio={handleChangeAudio}
          onToggleTutorial={(enabled) => {
            setTutorialEnabled(enabled);
            if (!enabled) setTutorialStep(-1);
          }}
          onClose={() => {
            soundRef.current?.playClick();
            setShowSettings(false);
          }}
        />
      )}
    </div>
  );
};

export default App;
