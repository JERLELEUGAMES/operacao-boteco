import React from 'react';
import type { AudioSettings } from '../audio/SoundManager';

interface SettingsModalProps {
  settings: AudioSettings;
  tutorialEnabled: boolean;
  onChangeAudio: (partial: Partial<AudioSettings>) => void;
  onToggleTutorial: (enabled: boolean) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  tutorialEnabled,
  onChangeAudio,
  onToggleTutorial,
  onClose,
}) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Configurações">
      <div className="modal-panel">
        <div className="modal-header">
          <h2>⚙️ CONFIGURAÇÕES</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        <div className="modal-body settings-list">
          <label className="setting-row">
            <span>Silenciar tudo</span>
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChangeAudio({ muted: e.target.checked })}
            />
          </label>

          <label className="setting-slider">
            <div className="slider-label">
              <span>Volume Geral</span>
              <span>{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onChangeAudio({ masterVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-slider">
            <div className="slider-label">
              <span>Música de Boteco</span>
              <span>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onChangeAudio({ musicVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-slider">
            <div className="slider-label">
              <span>Efeitos Sonoros</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChangeAudio({ sfxVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-row">
            <span>Mostrar dicas rápidas (Tutorial)</span>
            <input
              type="checkbox"
              checked={tutorialEnabled}
              onChange={(e) => onToggleTutorial(e.target.checked)}
            />
          </label>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            FECHAR
          </button>
        </div>
      </div>
    </div>
  );
};
