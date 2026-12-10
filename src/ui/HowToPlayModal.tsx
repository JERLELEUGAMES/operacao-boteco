import React from 'react';
import { ENEMIES_CONFIG, type EnemyType } from '../config/enemiesConfig';
import { HELPER_ORDER, HELPERS_CONFIG } from '../config/helpersConfig';
import { EnemyPortrait, HelperPortrait } from './CharacterIcons';

interface HowToPlayModalProps {
  onClose: () => void;
}

const ENEMY_LIST: EnemyType[] = ['esposa', 'amante', 'vizinha', 'filho', 'sogra', 'chefe'];

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Como jogar">
      <div className="modal-panel modal-wide">
        <div className="modal-header">
          <h2>📖 COMO JOGAR — OPERAÇÃO BOTECO!</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="howto-steps">
            <div className="howto-step">
              <span className="step-badge">1</span>
              <div>
                <strong>Junte Fichas:</strong> Você começa com 200 fichas, ganha +25 automaticamente a cada 7s, pode clicar nas fichas no chão (+25) e ganha +75 extras ao cumprir Tarefas Obrigatórias!
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">2</span>
              <div>
                <strong>Posicione sua defesa:</strong> Você começa com Garrafa e Cadeira. Escolha um cartão e posicione a torre nos corredores sinalizados antes de cada onda.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">3</span>
              <div>
                <strong>Tarefas Obrigatórias:</strong> Durante as ondas aparecem missões dinâmicas (sinuca, equilibrar copo, assistir futebol na TV e recusar ligações). Se o tempo acabar, você perde 1 vida!
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">4</span>
              <div>
                <strong>Vença o primeiro turno:</strong> Derrote a Tia do Zap e conclua a quinta onda para liberar o Copo. Nas próximas ondas, use as novas torres para defender o boteco até a onda 30.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">5</span>
              <div>
                <strong>Caixa térmica:</strong> Antes das duas primeiras ondas, escolha um corredor para receber gelo e engradados. Cada cubo desacelera um inimigo. Os engradados bloqueiam a passagem até quebrarem.
              </div>
            </div>
          </div>

          <h3 className="section-heading">🍻 OS BEBUNS DEFENSORES</h3>
          <div className="guide-grid">
            {HELPER_ORDER.map((type) => {
              const cfg = HELPERS_CONFIG[type];
              return (
                <div key={type} className="guide-item">
                  <HelperPortrait type={type} size={44} />
                  <div>
                    <div className="guide-title">
                      {cfg.name} <span className="cost-pill">{cfg.cost} 💰</span>
                    </div>
                    <div className="guide-role">{cfg.role}</div>
                    <div className="guide-desc">{cfg.description}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="section-heading">👜 AS INVASORAS DA DUNGEON</h3>
          <div className="guide-grid">
            {ENEMY_LIST.map((type) => {
              const cfg = ENEMIES_CONFIG[type];
              return (
                <div key={type} className="guide-item">
                  <EnemyPortrait type={type} size={44} />
                  <div>
                    <div className="guide-title">
                      {cfg.name} <span className="hp-pill">{cfg.maxHp} PV</span>
                    </div>
                    <div className="guide-role">{cfg.role}</div>
                    <div className="guide-desc">“{cfg.phrase}”</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            ENTENDI, BORA DEFENDER!
          </button>
        </div>
      </div>
    </div>
  );
};
