import React from 'react';

interface TutorialOverlayProps {
  step: number;
  onNext: () => void;
  onSkip: () => void;
}

const TUTORIAL_STEPS = [
  '1/6 — As FICHAS (💰) servem para chamar os bêbados. Você ganha +25 automaticamente e pode clicar nas fichas que caem no chão.',
  '2/6 — Clique em um cartão na barra inferior (ex: Bêbado da Garrafa ou Grandão da Cadeira).',
  '3/6 — Clique em um dos 45 ladrilhos iluminados dos corredores para posicionar o bêbado.',
  '4/6 — Os bêbados atacam automaticamente no próprio corredor! Clique neles para melhorar até o Nível 3.',
  '5/6 — Não deixe as patroas chegarem ao balcão onde seu amigo está escondido!',
  '6/6 — Sobreviva às 30 ondas (com chefão a cada 5 ondas!) e experimente os minigames opcionais entre ondas. Saúde!',
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  step,
  onNext,
  onSkip,
}) => {
  if (step < 0 || step >= TUTORIAL_STEPS.length) return null;

  return (
    <div className="tutorial-pill" role="region" aria-label="Tutorial rápido">
      <div className="tutorial-text">{TUTORIAL_STEPS[step]}</div>
      <div className="tutorial-actions">
        <button type="button" className="tut-btn tut-skip" onClick={onSkip}>
          Pular
        </button>
        <button type="button" className="tut-btn tut-next" onClick={onNext}>
          {step === TUTORIAL_STEPS.length - 1 ? 'Fechar' : 'Próximo ▶'}
        </button>
      </div>
    </div>
  );
};
