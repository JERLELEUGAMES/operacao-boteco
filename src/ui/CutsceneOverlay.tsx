import React, { useEffect } from 'react';
import type { CutsceneUiState } from '../three/CutsceneDirector';
import { HELPERS_CONFIG } from '../config/helpersConfig';

interface CutsceneOverlayProps {
  state: CutsceneUiState;
  onSkip: () => void;
}

const PHONE_MESSAGES = [
  'Alguém viu meu marido?',
  'O meu também sumiu!',
  'Disseram que estão naquele boteco!',
  'ESTAMOS INDO!',
];

function renderHighlightedSubtitle(text: string, highlight: string): React.ReactNode {
  if (!highlight || !text.includes(highlight)) return text;
  const idx = text.indexOf(highlight);
  return (
    <>
      {text.slice(0, idx)}
      <span className="cutscene-sub-highlight">{highlight}</span>
      {text.slice(idx + highlight.length)}
    </>
  );
}

export const CutsceneOverlay: React.FC<CutsceneOverlayProps> = ({ state, onSkip }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onSkip]);

  const partner = state.kind === 'intro' ? null : HELPERS_CONFIG[state.kind];
  return (
    <div
      className={partner ? 'cutscene-overlay cutscene-unlock' : 'cutscene-overlay'}
      role="dialog"
      aria-label={partner ? 'Novo parceiro: ' + partner.name : 'Introdução cinematográfica'}
      aria-modal="true"
      data-testid="cutscene-overlay"
      onClick={(e) => e.stopPropagation()}
    >
      {state.fadeBlack > 0.01 && (
        <div className="cutscene-black-fade" style={{ opacity: state.fadeBlack }} />
      )}

      <div className="cutscene-letterbox-top" />
      <div className="cutscene-letterbox-bottom" />

      <button
        type="button"
        className="cutscene-skip-btn"
        onClick={onSkip}
        data-testid="skip-cutscene-btn"
      >
        {partner ? 'PULAR CENA »' : 'PULAR INTRODUÇÃO »'}
      </button>

      {state.showTitleCard && (
        <div className="cutscene-title-card">
          <div className="cutscene-title-kicker">OPERAÇÃO BOTECO APRESENTA</div>
          <h2 className="cutscene-title-main">A NOITE VAI SER LONGA...</h2>
        </div>
      )}

      {state.showPhoneGroup && (
        <div className="cutscene-phone-popup" role="status">
          <div className="cutscene-phone-header">
            <span>💬 GRUPO: AS PATROAS DO BAIRRO</span>
            <span className="cutscene-phone-badge">4 online</span>
          </div>
          <div className="cutscene-phone-msgs">
            {PHONE_MESSAGES.slice(0, state.phoneMessageCount).map((msg, i) => (
              <div key={i} className={`cutscene-phone-bubble ${i === 3 ? 'urgent' : ''}`}>
                {msg}
              </div>
            ))}
          </div>
        </div>
      )}

      {state.calloutTitle && (
        <div className="cutscene-callout" role="status">
          {partner && <div className="cutscene-title-kicker">PARCEIRO DESBLOQUEADO</div>}
          <div className="cutscene-callout-title">{state.calloutTitle}</div>
          <div className="cutscene-callout-sub">{state.calloutSubtitle}</div>
        </div>
      )}

      {state.subtitleText && (
        <div className="cutscene-subtitle-wrap" role="status">
          <div className="cutscene-subtitle-text">
            {renderHighlightedSubtitle(state.subtitleText, state.subtitleHighlight)}
          </div>
        </div>
      )}
    </div>
  );
};
