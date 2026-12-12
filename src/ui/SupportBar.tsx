import { CARAMELO, POWERS, TASK_BONUSES } from '../config/supportConfig';
import type { SupportAction } from '../game/SupportSystem';
import type { HudSnapshot } from '../game/types';
import './support.css';

const tools = [
  { id: 'caramelo', key: 'D', label: 'Caramelo', title: 'Escolha uma casa. Ele segura a fila e volta sozinho depois de descansar.' },
  { id: 'pedra', key: 'Z', label: 'Pedra', title: 'Acerte o adversário mais próximo do balcão no corredor escolhido.' },
  { id: 'rodada', key: 'X', label: 'Rodada', title: `Acelere os ataques de todas as torres por ${POWERS.boostDuration} segundos.` },
  { id: 'caipirinha', key: 'C', label: 'Caipirinha', title: 'Escolha uma torre ferida para restaurar a vida dela.' },
] as const;

export function supportShortcut(key: string) {
  return tools.find(tool => tool.key === key.toUpperCase())?.id;
}

const prompts = {
  caramelo: 'Toque na casa que o Caramelo vai defender',
  pedra: 'Toque no corredor para acertar quem vem na frente',
  caipirinha: 'Toque na casa de uma torre ferida',
};

function Icon({ id }: { id: SupportAction }) {
  if (id === 'caramelo') return <img src={`${import.meta.env.BASE_URL}caramelo.svg`} alt="" />;
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {id === 'pedra' && <>
        <path d="M4 14 H13 M2 23 H8 M5 32 H14" stroke="#f5d084" strokeWidth="3"/>
        <path d="M11 25 L20 10 L33 8 L44 20 L40 33 L29 40 L16 37Z" fill="#94a6ba" stroke="#e0e9f0"/>
        <path d="M11 25 L27 29 L44 20 L40 33 L29 40 L16 37Z" fill="#576881"/>
        <path d="M18 22 L24 14 L31 13" fill="none" stroke="#f6faff" strokeWidth="3"/>
      </>}
      {id === 'rodada' && <>
        <path d="M11 19 Q0 13 4 31 Q5 34 12 34 M37 19 Q48 13 44 31 Q43 34 36 34" fill="none" stroke="#ffe5b4" strokeWidth="4"/>
        <path d="M7 13 L21 11 L25 37 L11 39Z M27 11 L41 13 L37 39 L23 37Z" fill="#f8a320" stroke="#ffdf98"/>
        <path d="M6 18 Q3 11 9 10 Q12 4 17 8 Q23 5 22 15Z M26 15 Q24 6 30 8 Q37 4 39 10 Q45 11 42 18Z" fill="#fff0c8"/>
        <path d="M13 21 L15 32 M35 21 L33 32" stroke="#ffe9b6" strokeWidth="3"/>
      </>}
      {id === 'caipirinha' && <>
        <path d="M30 27 L39 3 H45" fill="none" stroke="#ffd76d" strokeWidth="3"/>
        <circle cx="14" cy="14" r="10" fill="#a4d744" stroke="#edf4af"/>
        <path d="M14 6 V22 M6 14 H22" stroke="#faffce"/>
        <path d="M9 15 H39 L35 41 H13Z" fill="#cceec5" stroke="#edfff8"/>
        <path d="M12 22 L36 19 L33 38 H15Z" fill="#86b93d" />
        <path d="M24 24 V34 M19 29 H29" stroke="#fff" strokeWidth="4"/>
      </>}
    </svg>
  );
}

export function SupportBar({ hud, onUse }: { hud: HudSnapshot; onUse: (action: SupportAction) => void }) {
  const { selected, dog, cooldown, boost } = hud.support;
  const bonus = hud.support.bonus && TASK_BONUSES[hud.support.bonus];
  const duration = hud.support.bonus === 'chope' ? TASK_BONUSES.chope.duration : POWERS.boostDuration;
  const dogStatus = dog.targetRow === null ? 'Chamar'
    : dog.moving ? 'Correndo' : `${dog.hp} PV · F${dog.targetRow + 1}`;
  const captions = {
    caramelo: dogStatus,
    pedra: `${POWERS.stoneDamage} dano`,
    rodada: `+${(POWERS.boostRate - 1) * 100}% · ${duration}s`,
    caipirinha: `+${POWERS.heal} PV`,
  };

  return (
    <div className="support-bar" role="group" aria-label="Caramelo e poderes do boteco">
      {selected && (
        <span role="status" className="support-prompt">
          {prompts[selected]}<span> · Teclas 1–5 por faixa</span>
        </span>
      )}
      {tools.map(({ id, key, label, title }) => {
        const prize = bonus?.action === id ? bonus : null;
        const hero = id === 'caramelo';
        const remaining = hero ? dog.respawn : cooldown;
        const disabled = remaining > 0 || (id === 'rodada' && !hud.hasTeam);
        const active = id === 'rodada' && boost > 0;
        const detail = active ? `Ativa · ${Math.ceil(boost)}s`
          : remaining > 0 ? `${hero ? 'Soneca ' : ''}${Math.ceil(remaining)}s`
          : prize?.action === 'pedra' ? prize.name : captions[id];

        const extra = prize ? `${detail === prize.name ? '' : ' · ' + prize.name}. ${prize.description}` : '';
        return (
          <button type="button" key={id} className={`support-btn ${id}${active ? ' active' : ''}`}
            aria-pressed={id === 'rodada' ? undefined : selected === id}
            data-bonus={prize?.name}
            aria-label={`${label} · ${detail}${extra}`} aria-keyshortcuts={key} disabled={disabled} onClick={() => onUse(id)}
            title={`${prize?.description ?? title} ${hero ? '' : 'Os três poderes dividem a mesma recarga. '}[${key}]`}>
            <Icon id={id} />
            {prize?.action === 'caramelo' && <span aria-hidden="true" className="dog-saves">{'🧤'.repeat(hud.support.saves)}</span>}
            <span><strong>{label}</strong><small>{detail}</small></span>
            <kbd>{key}</kbd>
            {remaining > 0 && <i style={{ width: `${100 * (1 - remaining / (hero ? CARAMELO.rest : POWERS.cooldown))}%` }} />}
          </button>
        );
      })}
    </div>
  );
}
