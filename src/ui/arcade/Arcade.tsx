import { useEffect, useState } from 'react';
import { ParkingGame } from './ParkingGame';
import { TableGame } from './TableGame';
import { TapGame } from './TapGame';
import { PaulistaGame } from './PaulistaGame';
import type { Score, MatchProps } from './common';
import type { SoundManager } from '../../audio/SoundManager';
import './arcade.css';

const games = {
  tatica: {
    name: 'Libera o Kadett',
    genre: 'Tática por turnos',
    Game: ParkingGame,
    goal: 'Pegue os dois tíquetes dourados e leve o Kadett até a saída em até 12 rodadas.',
    rules: [
      'Cada parceiro pode andar até três casas azuis e usar um poder por rodada. Atacar encerra a vez dele. Pare sobre um tíquete para pegá-lo.',
      'As setas mostram os cobradores. Quem estiver no caminho perde 1 de vida. Depois o carro anda uma casa se a pista estiver livre. Os parceiros dão passagem.',
      'Use 1, 2 ou 3 para selecionar, A para alternar o poder e as setas e Enter para escolher a casa. Desfaça ações antes de encerrar a rodada.',
    ],
  },
  sinuca: {
    name: 'Copa da caçapa',
    genre: 'Sinuca de bairro',
    Game: (p: MatchProps) => <TableGame {...p} pool />,
    goal: 'Limpe três mesas com tacadas limitadas. Escolha uma vantagem a cada vitória e deixe a preta por último na final.',
    rules: [
      'Toque na mesa para mirar. A linha contínua indica a direção da primeira bola atingida. Uma vez por mesa, peça uma sugestão de mira e força ao Seu Zé.',
      'Encaçapar a branca custa uma tacada extra. Se cair junto com a última bola, você perde. A preta só pode cair depois das coloridas.',
      'Use ← e → para a mira fina, ↑ e ↓ para a força e Espaço para jogar. Cada bola vale 100 pontos e cada tacada poupada vale 25.',
    ],
  },
  paulista: {
    name: 'Final do Paulista',
    genre: 'Defesa de corredores',
    Game: PaulistaGame,
    goal: 'Segure a torcida até o fim dos acréscimos. Mude o bandeirão de faixa para acelerar os parceiros.',
    rules: [
      'Escolha a carta e depois a casa. Os números à direita indicam quantos vêm por faixa. Cada invasão tira uma vida. Selecione um parceiro instalado para melhorar ou vender.',
      'Clique no número à esquerda para levar o bandeirão. Os parceiros daquela faixa atacam 65% mais rápido. Quando a cobrança aparecer, leve a bandeira até a faixa indicada antes do apito. Se errar, perde uma vida. Aguarde 4 s entre trocas.',
      'Use 1 a 6 para as cartas e as setas e Enter na grade. As fichas são recolhidas automaticamente. Escolha o reforço nos dois intervalos.',
    ],
  },
  botao: {
    name: 'Clássico de mesa',
    genre: 'Futebol de botão',
    Game: (p: MatchProps) => <TableGame {...p} pool={false} />,
    goal: 'Aquela Breja contra Oficina. Ataque para a direita com os botões azuis e marque dois gols.',
    rules: [
      'Selecione um botão azul. Toque no campo para mirar ou puxe o botão para trás para definir a força também. Confirme em Palhetada.',
      'Ative Tabelinha antes de bater para jogar duas vezes seguidas. Vale uma vez por partida e um gol encerra o lance.',
      'Use 1 a 4 para escolher, as setas para ajustar e Espaço para bater. Após 16 jogadas vence quem estiver à frente. Empate leva ao gol de ouro.',
    ],
  },
  chope: {
    name: 'Balcão lotado',
    genre: 'Plantão de chope',
    Game: TapGame,
    goal: 'Acerte pelo menos sete dos nove pedidos antes que os fregueses percam a paciência.',
    rules: [
      'Escolha a torneira e segure para encher. Solte para parar. Para fazer espuma, deslize para cima enquanto enche ou use o botão de inclinação.',
      'Para pouca espuma, mantenha o copo deitado. Para muita, endireite perto dos 65%. Sirva com os dois marcadores no verde.',
      'Use 1 ou 2 para as torneiras, Espaço para encher, ↑ e ↓ para inclinar e S para servir. Siga a ordem da fila para bônus ou priorize quem tem pressa. O torresmo dá mais 6 s à fila.',
    ],
  },
};
type Mode = keyof typeof games;
const modes = Object.keys(games) as Mode[];
const key = (mode: Mode) => 'operacao-boteco:salao:v1:' + mode;
function record(mode: Mode) {
  try {
    const score = Number(localStorage.getItem(key(mode)));
    return Number.isSafeInteger(score) && score > 0 ? score : 0;
  } catch {
    return 0;
  }
}

export default function Arcade({
  initial,
  onExit,
  sound,
  muted,
  onMute,
}: {
  initial: string;
  onExit: () => void;
  sound: SoundManager;
  muted: boolean;
  onMute: () => void;
}) {
  const direct = modes.find((m) => m === initial);
  const [mode, choose] = useState<Mode>(direct ?? 'tatica');
  const [playing, play] = useState(!!direct);
  const [version, reset] = useState(0);
  const [paused, pause] = useState(false);
  const [result, setResult] = useState<Score | null>(null);
  const { name, Game, goal, rules } = games[mode];
  const active = playing && !paused && !result;
  function restart() {
    reset((n) => n + 1);
    setResult(null);
    pause(false);
    play(true);
  }
  function lobby() {
    play(false);
    setResult(null);
    pause(false);
  }
  function finish(score: Score) {
    if (score.won && score.points > record(mode)) {
      try {
        localStorage.setItem(key(mode), String(score.points));
      } catch {
        /* Storage is optional. */
      }
    }
    sound.handleGameEvent({ type: score.won ? 'victory' : 'defeat' });
    setResult(score);
  }
  useEffect(() => {
    if (playing) sound.startMusic();
    else sound.playMenuMusic();
  }, [playing, sound]);
  useEffect(() => {
    sound.setGamePaused(paused);
    return () => sound.setGamePaused(false);
  }, [paused, sound]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' || (playing && e.key.toLowerCase() === 'p')) {
        if (!playing) onExit();
        else if (result) lobby();
        else pause((p) => !p);
      }
    }
    function hide() {
      if (active && document.hidden) pause(true);
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', keys);
    };
  }, [active, onExit, playing, result]);

  return (
    <div
      className="arcade"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) sound.playClick();
      }}
    >
      <main className={'arc-room' + (playing ? '' : ' arc-lobby')} inert={paused || !!result}>
        <header>
          <button onClick={playing ? () => pause(true) : onExit}>{playing ? 'Ⅱ Pausa' : '‹ Menu'}</button>
          <h1>{playing ? name : 'Salão de jogos'}</h1>
          <div>
            {playing && (
              <button onClick={() => pause(true)} aria-label="Como jogar">
                ?
              </button>
            )}
            <button onClick={onMute} aria-pressed={!muted}>
              {muted ? 'Sem som' : 'Som'}
            </button>
          </div>
        </header>
        <div className="arc-match">
          <Game key={mode + version + playing} preview={!playing} active={active} sound={sound} finish={finish} />
          {!playing && (
            <nav className="arc-list" aria-label="Modalidades">
              {modes.map((m) => (
                <button key={m} onClick={() => choose(m)} aria-pressed={mode === m}>
                  <span>
                    <strong>{games[m].name}</strong>
                    <small>{games[m].genre}</small>
                  </span>
                  <b>{record(m) ? '★ ' + record(m) : '›'}</b>
                </button>
              ))}
            </nav>
          )}
        </div>
        {!playing && (
          <footer>
            <p>{goal}</p>
            <button className="arc-go" onClick={restart}>
              Jogar agora
            </button>
          </footer>
        )}
      </main>
      {(paused || result) && (
        <div className="arc-shade">
          <section className="arc-dialog" role="dialog" aria-modal="true" aria-label={result?.title ?? 'Pausa'}>
            <h2>{result?.title ?? name}</h2>
            {result ? (
              <>
                <p>{result.detail}</p>
                <h3>
                  {result.points} pontos {record(mode) > 0 && ' · Recorde ' + record(mode)}
                </h3>
              </>
            ) : (
              <>
                <strong>{goal}</strong>
                {rules.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </>
            )}
            <div className="arc-buttons">
              {!result && (
                <button className="arc-go" autoFocus onClick={() => pause(false)}>
                  Continuar
                </button>
              )}
              <button className={result ? 'arc-go' : ''} autoFocus={!!result} onClick={restart}>
                {result ? 'Jogar de novo' : 'Reiniciar'}
              </button>
              <button onClick={lobby}>Salão de jogos</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
