import React from 'react';
import { PICKUP_LIFETIME, PICKUP_VALUE } from '../config/gameConfig';
import { CARAMELO, POWERS } from '../config/supportConfig';
import { ENEMIES_CONFIG, NEIGHBOR_ABILITIES } from '../config/enemiesConfig';
import { HELPER_ORDER, HELPERS_CONFIG, HELPER_SPECIALIZATIONS, getHelperSpecializations } from '../config/helpersConfig';
import { EnemyPortrait, HelperPortrait } from './CharacterIcons';

interface HowToPlayModalProps {
  onClose: () => void;
}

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
                <strong>Junte fichas.</strong> Além da renda anunciada para cada onda, toque nas moedas douradas
                em até {PICKUP_LIFETIME} segundos para ganhar +{PICKUP_VALUE}. Cada adversário vencido deixa um petisco de +1.
                Toque para receber na hora ou deixe o Seu Zé recolher, inclusive ao fim da onda.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">2</span>
              <div>
                <strong>Posicione sua defesa.</strong> Escolha um cartão e passe o mouse ou segure o dedo sobre uma casa. O azul mostra onde a torre pode mirar. Clique ou solte o dedo para posicionar. Arraste para cancelar o toque. Inicie a onda quando terminar.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">3</span>
              <div>
                <strong>Minigames opcionais.</strong> Vença e escolha 25 fichas ou um bônus para a próxima onda. A sinuca dá um ricochete à Pedra, o futebol protege o Caramelo e o chope prolonga a Rodada. A partida fica em pausa enquanto você joga. Inicie a onda para pular sem perder nada.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">4</span>
              <div>
                <strong>Vença o primeiro turno:</strong> Derrote a Tia do Zap e conclua a quinta onda para liberar o Copo. Vença os outros cinco turnos para liberar novas ferramentas. Você pode rejogar um turno concluído no menu.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">5</span>
              <div>
                <strong>Caixa térmica:</strong> Antes das duas primeiras ondas, escolha um corredor para receber gelo e engradados. Cada cubo desacelera um inimigo. Os engradados bloqueiam a passagem até quebrarem.
              </div>
            </div>
            <div className="howto-step">
              <span className="step-badge">6</span>
              <div>
                <strong>Câmera:</strong> Arraste para girar e faça pinça para aproximar ou afastar. No mouse, use o botão direito e a roda. Use Q e E para girar e R para restaurar a vista.
              </div>
            </div>
          </div>

          <h3 className="section-heading">NA HORA DO APERTO</h3>
          <p><strong>Caramelo (D)</strong> corre para a casa escolhida, late e segura a fila.
            Pode proteger uma torre na mesma casa. Chame de novo para mudar de lugar.
            Se cair, descansa {CARAMELO.rest} segundos e volta sozinho com a vida cheia.</p>
          <p>Durante a onda, escolha um dos três poderes sem gastar fichas.
            Depois de usar um, aguarde {POWERS.cooldown} segundos de combate para usar qualquer outro.
            O Caramelo continua disponível durante a recarga.</p>
          <ul>
            <li><strong>Pedra (Z)</strong> causa {POWERS.stoneDamage} de dano ao primeiro adversário do corredor, antes da blindagem.</li>
            <li><strong>Rodada (X)</strong> acelera os ataques de todas as torres em {(POWERS.boostRate - 1) * 100}% por {POWERS.boostDuration} segundos.</li>
            <li><strong>Caipirinha (C)</strong> recupera até {POWERS.heal} PV da torre ferida que você escolher.</li>
          </ul>
          <p>Toque no alvo ou use as teclas 1 a 5 para escolher o corredor.
            Pelo teclado, o Caramelo intercepta quem vem na frente e a caipirinha vai para quem tem menos vida em porcentagem.
            Esc cancela a seleção.</p>

          <h3 className="section-heading">COMANDAS DO SEU ZÉ</h3>
          <p>Os quatro primeiros turnos liberam um desafio de posicionamento por vitória.
            Acesse pelo botão Escolher turno. Cada comanda rende um porta-copos para a parede
            e pode ser repetida sem gastar fichas da campanha.</p>

          <h3 className="section-heading">ROTA DA CARAVANA</h3>
          <p>Na onda 17, compare os caminhos antes de iniciar. Na junção, o corredor 2 desemboca no 3.
            Na esquina, as torres das quatro primeiras casas do corredor 3 só enxergam até a curva.
            Conte as casas a partir do balcão.</p>

          <h3 className="section-heading">🍻 OS BEBUNS DEFENSORES</h3>
          <p>Selecione uma torre no tabuleiro para melhorar ou vender. No nível 3, escolha uma das
            duas especializações e confirme o gasto.</p>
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
                    <details className="guide-desc">
                      <summary>Opções do nível 3</summary>
                      {getHelperSpecializations(type).map(id => (
                        <p key={id}><strong>{HELPER_SPECIALIZATIONS[id].label}</strong> · {HELPER_SPECIALIZATIONS[id].description}</p>
                      ))}
                    </details>
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="section-heading">👜 QUEM VEM PELA RUA</h3>
          <p>A partir do segundo turno, algumas ondas começam com uma dupla no mesmo corredor.
            A Professora e o Mecânico ajudam um colega a até {NEIGHBOR_ABILITIES.reach} casas de distância na mesma fila.
            As chefes ficam de fora. Os PV abaixo são os iniciais e aumentam ao longo da campanha.</p>
          <div className="guide-grid">
            {Object.values(ENEMIES_CONFIG).map((cfg) => {
              const { type } = cfg;
              return (
                <div key={type} className="guide-item">
                  <EnemyPortrait type={type} size={44} />
                  <div>
                    <div className="guide-title">
                      {cfg.name} <span className="hp-pill">{cfg.maxHp} PV</span>
                    </div>
                    <div className="guide-role">{cfg.role}</div>
                    <div className="guide-desc">
                      {type === 'sogra'
                        ? 'Em algumas ondas, as Sogras blindadas reduzem o dano de cada acerto. Prefira golpes pesados.'
                        : `“${cfg.phrase}”`}
                    </div>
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
