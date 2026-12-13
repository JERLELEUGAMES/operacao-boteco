import React, { useEffect, useReducer, useRef, useState } from 'react';
import type { SoundManager } from '../audio/SoundManager';
import { ALLIES, COMBOS, COMBO_IDS, ITEMS, POSTS, POWERS, POWER_IDS, RANKS, STREET, type Ally, type Power } from '../config/survivalConfig';
import { comboHint } from '../game/StreetPowers';
import { Survival, type StreetSound } from '../game/Survival';
import type { GameEventType } from '../game/types';
import type { BotecoScene } from '../three/BotecoScene';
import { SurvivalScene } from '../three/SurvivalScene';
import { HelperPortrait } from './CharacterIcons';
import './survival.css';

interface Props {
  renderer: BotecoScene;
  sound: SoundManager;
  campaign: boolean;
  muted: boolean;
  onMute: () => void;
  onExit: () => void;
}

const soundEvents: Record<StreetSound, GameEventType> = {
  punch: 'chair_hit', coin: 'tip_collect', upgrade: 'upgrade_helper', hit: 'helper_hit',
  break: 'puddle_splash', won: 'victory', lost: 'defeat', deploy: 'wave_start', item: 'team_boost',
};

const stamps: Record<Power, React.ReactNode> = {
  faro: <><path d="M7 21c-5 0-6-6-2-6 2 0 3-6 7-6s5 6 7 6c4 0 3 6-2 6l-5-1z"/><path d="M3 7v2m6-6v2m6-2v2m6 2v2" strokeWidth="4"/></>,
  mao: <path d="M6 22v-4L2 12V8q0-3 4-2V4q0-3 4-1v6-6q2-2 4 0v6-5q3-2 4 1v5-3q3-1 4 2v5l-4 5v3zM3 10h9l-2 4H7"/>,
  gelo: <path d="M12 1v22M3 7l18 10M3 17 21 7M9 3l3 3 3-3M9 21l3-3 3 3M3 11l4-2-1-4M18 19l-1-4 4-2M6 19l1-4-4-2M21 11l-4-2 1-4"/>,
  troco: <path d="M14 1 3 14h8l-1 9 11-14h-8z"/>,
  mordida: <path d="M6 15 2 11V3l7 3 3-1 3 1 7-3v8l-4 4q0 7-6 7t-6-7zM7 11h1m8 0h1m-7 5h4l-2 2z"/>,
  roda: <><circle cx="12" cy="12" r="6"/><path d="M2 8l1-5 5-1m8 0 5 1 1 5m0 8-1 5-5 1M2 16l1 5 5 1"/></>,
  lata: <g transform="rotate(22 12 12)"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M6 6h12M6 18h12m-12-3 12-6"/></g>,
  lanche: <path d="M2 6h20v13H2zM5 10v4m14-4v4m-9-2h4m-2-2v4"/>,
};

function Stamp({ id }: { id: Power }) {
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none">{stamps[id]}</svg>;
}

function Bus() {
  return <svg aria-hidden="true" viewBox="0 0 36 36" width="36" height="36" fill="currentColor">
    <rect x="4" y="2" width="28" height="29" rx="6"/><path d="M7 28h5v6H7zm17 0h5v6h-5z"/>
    <path fill="#101d30" d="M8 10h20v10H8zM12 5h12v2H12zM8 24h5v3H8zm15 0h5v3h-5z"/>
  </svg>;
}

function StreetHud({ game, onPause }: { game: Survival; onPause: () => void }) {
  const wait = Math.ceil(STREET.wait - game.held);
  const toStop = Math.atan2(STREET.stop.x - game.hero.x, STREET.stop.y - game.hero.y);
  const rush = game.held > STREET.rushAfter;
  const powers = POWER_IDS.filter(id => game.powers[id]);
  const nearby = game.nearbyItem;
  const trades = game.items.filter(i => (i.kind === 'pimenta' || i.kind === 'fiado') &&
    i.y >= game.hero.y - 0.85 && i.y <= game.hero.y + 6.3 && !game.decided);
  const previews = trades.length ? trades : nearby ? [nearby] : [];
  const preview = previews.map(pickup => {
    const item = ITEMS[pickup.kind];
    return <b className="street-item" key={pickup.kind} style={{borderColor: item.color}}>
      <strong style={{color: item.color}}>
        {pickup.x < game.hero.x - 0.8 ? '← ' : ''}{item.name}{pickup.x > game.hero.x + 0.8 ? ' →' : ''}
      </strong>
      {item.effect}{item.seconds ? ' por ' + item.seconds + ' s' : ''}
    </b>;
  });
  const active = (['cafe', 'pimenta', 'espuma'] as const).filter(k => game.buffs[k] > 0);
  return <>
    <header className="street-hud">
      <div className="street-stats">
        <div><span>♥ {game.hero.hp}</span><b>Nível {game.level}</b><span>● {game.maxed ? 'Máx.' : game.xp + '/' + game.required}</span></div>
        <progress aria-label="Vida" value={game.hero.hp} max={STREET.hp}/>
        <progress aria-label="Moedas para evoluir" value={game.maxed ? game.required : Math.min(game.xp, game.required)} max={game.required}/>
      </div>
      <div className="street-destination">
        <Bus/>
        {game.atStop ? (rush ? 'Última leva!' : 'Segure o ponto') : game.decided ? 'Volte ao círculo' :
          game.hero.y >= STREET.stop.y - 5 ? 'Entre no círculo' : game.blockClear ? 'Trecho livre!' : 'Ponto de ônibus'}
        {!game.atStop && <span style={{ transform: 'rotate(' + toStop + 'rad)' }}>↑</span>}
        <b>{game.decided ? wait + ' s' : game.meters + ' m'}</b>
        {game.decided && <progress aria-label="Espera" value={game.held} max={STREET.wait}/>}
      </div>
      <button className="street-pause" aria-label="Pausar travessia" onClick={onPause}>Ⅱ</button>
    </header>
    <aside className="street-effects">
      {game.shield && <b>Escudo</b>}
      {game.haste > 0 && <b>Troco quente · {Math.ceil(game.haste)} s</b>}
      {active.map(k => <b key={k} style={{color: ITEMS[k].color}}>{ITEMS[k].name} · {Math.ceil(game.buffs[k])} s</b>)}
      {game.phase === 'upgrade' && trades.length > 0 && <div className="street-trades">{preview}</div>}
    </aside>
    {game.phase !== 'upgrade' && <footer className="street-stack">
      {game.notice && <b role="status">{game.notice.text}</b>}
      {previews.length ? <div className="street-trades">{preview}</div> : game.notice ? null :
        game.blocked && !game.decided ? <b>Continue perto para quebrar</b> :
        !powers.length && <b>Recolha 3 moedas para evoluir</b>}
      <div>{powers.map(id => <span key={id} title={POWERS[id].name} aria-label={POWERS[id].name + ' ' + game.powers[id]}>
        <Stamp id={id}/>{game.powers[id]}
      </span>)}</div>
    </footer>}
  </>;
}

function PowerChoices({ game, choose }: { game: Survival; choose: (id: Power) => void }) {
  return <>
    <header><strong>Nível {game.level} · Escolha um poder</strong><span>Tempo a {STREET.choiceSpeed * 100}%</span></header>
    <div className="street-choices">
      {game.choices.map((id, i) => {
        const power = POWERS[id];
        const rank = game.powers[id];
        const hint = comboHint(game.powers, id);
        return <button key={id} className={hint?.ready ? 'street-linkup' : ''} onClick={() => choose(id)}>
          <Stamp id={id}/>
          <span><strong>{power.name} <em>{RANKS[rank]}</em></strong>
            {power.effects[rank]}{hint && <small>{hint.ready && 'Ativa '}{hint.text}</small>}</span>
          <kbd>{i + 1}</kbd>
        </button>;
      })}
    </div>
  </>;
}

const controls = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];

export function SurvivalStage({ renderer, sound, campaign, muted, onMute, onExit }: Props) {
  const [game, setGame] = useState(() => new Survival());
  const [, refresh] = useReducer(value => value + 1, 0);
  const [ally, setAlly] = useState<Ally>('copo');
  const [post, setPost] = useState(0);
  const selectedPost = useRef(post);
  const surface = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const phase = game.phase;
  const exitLabel = campaign ? 'Voltar à onda 8' : 'Voltar ao menu';
  const playing = game.active;
  const intro = phase === 'intro';

  function release() {
    if (stick.current) stick.current.hidden = true;
    drag.current = null;
  }

  useEffect(() => {
    selectedPost.current = post;
  }, [post]);

  useEffect(() => {
    const view = new SurvivalScene();
    const keys = new Set<string>();
    let frame = 0;
    let last = performance.now();
    let hudTime = 0;
    let lastScene = '';
    const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
    function tick(now: number) {
      const dt = Math.min((now - last) / 1000, 0.12);
      last = now;
      const pointer = drag.current;
      const before = game.phase;
      const host = surface.current!;
      game.update(dt, {
        x: pointer ? pointer.dx : down('d', 'arrowright') - down('a', 'arrowleft'),
        y: pointer ? pointer.dy : down('w', 'arrowup') - down('s', 'arrowdown'),
      });
      for (const event of game.sounds) sound.handleGameEvent({ type: soundEvents[event] });
      game.sounds.clear();
      if (game.phase !== before) {
        if (!game.active) {
          release();
          keys.clear();
        }
        refresh();
      } else if (game.active && now - hudTime > 50) {
        hudTime = now;
        refresh();
      }
      const width = host.clientWidth, height = host.clientHeight;
      const key = [game.phase, selectedPost.current, renderer.canvasRevision, width, height, ticket.current?.offsetHeight].join('/');
      if (width && height && (game.active || key !== lastScene)) {
        view.update(game, width, height, game.timeScale * dt, selectedPost.current, ticket.current?.getBoundingClientRect());
        renderer.renderStreet(view.scene, view.camera);
        lastScene = key;
      }
      frame = requestAnimationFrame(tick);
    }

    function keydown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (controls.includes(key)) {
        if (game.active) {
          e.preventDefault();
          keys.add(key);
        }
        return;
      }
      if (e.repeat) return;
      if (game.phase === 'upgrade' && /^[123]$/.test(key)) {
        game.choose(game.choices[Number(key) - 1]);
      } else if (key === 'escape' || key === 'p') {
        if (game.phase === 'paused') game.start();
        else game.pause();
        release();
        keys.clear();
      } else if (key === 'enter' && game.phase === 'intro' && !(e.target instanceof HTMLButtonElement)) {
        game.start();
      }
      refresh();
    }
    const keyup = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    function blur() {
      keys.clear();
      release();
      game.pause();
      refresh();
    }
    function visibility() { if (document.hidden) blur(); }
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
      view.dispose();
    };
  }, [game, renderer, sound]);

  useEffect(() => {
    if (playing) {
      sound.startMusic();
      surface.current?.focus({ preventScroll: true });
    } else {
      release();
      if (!intro) sound.setGamePaused(true);
    }
  }, [playing, intro, sound]);

  function retry() {
    const next = new Survival();
    next.start();
    setAlly('copo');
    setPost(0);
    setGame(next);
  }

  function pointerMove(e: React.PointerEvent) {
    const base = drag.current;
    if (!base || base.id !== e.pointerId) return;
    const dx = e.clientX - base.x, dy = base.y - e.clientY;
    const scale = Math.max(36, Math.hypot(dx, dy));
    base.dx = dx / scale;
    base.dy = dy / scale;
    stick.current!.firstElementChild!.setAttribute('style',
      'transform:translate(' + base.dx * 32 + 'px,' + -base.dy * 32 + 'px)');
  }

  return (
    <div className={'street-stage street-' + phase} ref={surface} tabIndex={-1}
      onContextMenu={e => e.preventDefault()}>
      {playing && <>
        <div className="street-pad" onPointerDown={e => {
          if (drag.current || e.button !== 0) return;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
          e.currentTarget.setPointerCapture(e.pointerId);
          const pad = stick.current!;
          pad.hidden = false;
          pad.style.left = e.clientX + 'px';
          pad.style.top = e.clientY + 'px';
          pointerMove(e);
        }} onPointerMove={pointerMove} onLostPointerCapture={e => {
          if (e.pointerId === drag.current?.id) release();
        }}>
          <div className="street-stick" ref={stick} hidden><span/></div>
        </div>
        <StreetHud game={game} onPause={() => { game.pause(); refresh(); }}/>
        {phase === 'upgrade' && <section ref={ticket} className="street-evolve" aria-label="Escolher evolução">
          <PowerChoices game={game} choose={id => { game.choose(id); refresh(); }}/>
        </section>}
        {game.hero.immune > 0.66 && <div className="street-hit" />}
      </>}
      {!playing && <section ref={ticket} className="street-ticket" role="dialog" aria-modal="true" aria-labelledby="street-title">
        <header><Bus/><strong>Diadema</strong><span>Sobrevivência · 01</span></header>
        <div className="street-ticket-body">
          {phase === 'intro' && <>
            <h1 id="street-title">O último ônibus</h1>
            <p className="street-message">“O Kadett tá pronto, chefe! Corre que eu já tô baixando a porta.” <b>— Mecânico</b></p>
            <p>Vá até o ponto com o Caramelo. Quebre os caixotes e segure a área por <strong>{STREET.wait} segundos</strong>.</p>
            <p>Use <strong>WASD</strong>, as <strong>setas</strong> ou <strong>arraste</strong> pela tela. Ataque automático. Caminhe sobre os itens. Ao evoluir, a rua fica em câmera lenta.</p>
            <button className="street-go" onClick={() => { game.start(); refresh(); }}>Sair do boteco ↑</button>
          </>}
          {phase === 'deploy' && <>
            <h2 id="street-title">Quem segura o ponto?</h2>
            <div className="street-allies">
              {(['copo', 'pedrada'] as const).map(id =>
                <button key={id} aria-pressed={ally === id} onClick={() => setAlly(id)}>
                  <span><HelperPortrait type={id}/></span>{ALLIES[id].name}
                </button>)}
            </div>
            <p>{ALLIES[ally].detail}</p>
            <div className="street-posts" role="group" aria-label="Posição fixa">
              {POSTS.map((p, i) => <button key={i} aria-pressed={post === i} onClick={() => setPost(i)}>{p.label}</button>)}
            </div>
            <p>Fique no círculo por {STREET.wait} s. Sair pausa a contagem e os reforços. Você recupera até 20 de vida na chegada.</p>
            <button className="street-go" onClick={() => { game.deploy(ally, post); refresh(); }}>Posicionar e defender</button>
            <button className="street-link" onClick={() => { game.deploy(null, post); refresh(); }}>Dispensar ajuda</button>
          </>}
          {phase === 'paused' && <>
            <h2 id="street-title">Travessia pausada</h2>
            <p>Use WASD, setas ou arraste. Empurre a turma e recolha itens. As teclas 1, 2 e 3 escolhem um poder.</p>
            <button className="street-go" onClick={() => { game.start(); refresh(); }}>Continuar</button>
            <button className="street-link" onClick={onMute}>{muted ? 'Ativar som' : 'Silenciar'}</button>
            <button className="street-link" onClick={retry}>Reiniciar fase</button>
            <details className="street-guide">
              <summary>Combinações e itens da rua</summary>
              <p>Cada trecho tem uma turma. Depois de limpar a rua, passe pelos caixotes para encontrar a próxima.</p>
              <p>Some quatro níveis entre os dois poderes para ativar o combo. Vale II + II ou III + I.</p>
              {COMBO_IDS.map(id => <p key={id}><strong>{game.combos.includes(id) && '✓ '}{COMBOS[id].name}</strong>
                <br/>{COMBOS[id].pair.map(p => POWERS[p].name).join(' + ')}<br/>{COMBOS[id].effect}</p>)}
              {Object.values(ITEMS).map(i => <p key={i.name}><strong>{i.name}</strong> · {i.effect}{i.seconds ? ' por ' + i.seconds + ' s' : ''}</p>)}
            </details>
          </>}
          {(phase === 'won' || phase === 'lost') && <>
            <h2 id="street-title">{phase === 'won' ? 'O ônibus chegou!' : 'Perdeu o ônibus!'}</h2>
            <p>{phase === 'won' ? 'Você e o Caramelo garantiram a carona. Próxima parada, a feira!' :
              'Tente abrir caminho pelos caixotes mais baixos. Recolha moedas antes de encarar o cerco.'}</p>
            <p><strong>{game.defeated}</strong> derrubados · <strong>{game.collected}</strong> moedas · <strong>{game.broken}</strong> caixotes · <strong>{game.picked}</strong> {game.picked === 1 ? 'item' : 'itens'}</p>
            <button className="street-go" onClick={retry}>{phase === 'won' ? 'Jogar de novo' : 'Tentar outra vez'}</button>
          </>}
          {['paused', 'won', 'lost'].includes(phase) && <div className="street-recap">
            {POWER_IDS.filter(id => game.powers[id]).map(id => <span key={id}>{POWERS[id].name} {RANKS[game.powers[id] - 1]}</span>)}
            {game.combos.map(c => <strong key={c}>✓ {COMBOS[c].name}</strong>)}
          </div>}
          <button className="street-link" onClick={onExit}>{phase === 'intro' && campaign ? 'Seguir para a onda 8' : exitLabel}</button>
        </div>
      </section>}
    </div>
  );
}
