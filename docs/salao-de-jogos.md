# Salão de jogos do Aquela Breja

As cinco partidas ficam disponíveis desde o início pelo menu. Cada uma tem seus próprios controles, objetivo, placar e condição de derrota. A ligação entre os capítulos fica para a etapa de roteiro da [proposta da campanha](https://github.com/JERLELEUGAMES/operacao-boteco/issues/88).

## O que vale testar em cada partida

### Libera o Kadett

[Into the Breach](https://subsetgames.com/itb.html) revela as intenções antes da jogada. Isso permite resolver um turno prevendo o efeito de uma mudança de posição. [Final Fantasy Tactics](https://final-fantasy-tactics-the-ivalice-chronicles.square-enix-games.com/en-us) explora a combinação de papéis na equipe. Aqui a decisão é dividir três parceiros entre escoltar o carro e buscar tíquetes nos dois cantos do estacionamento.

Cada parceiro anda até três casas e pode usar um poder. O Grandão empurra, o Véio paralisa um quadrado ao redor dele e o Rei acerta vários cobradores em linha. As setas e a previsão da lataria mudam com cada ação. Dá para desfazer até encerrar a rodada. Os cobradores agem e o Kadett avança uma casa se puder. Um parceiro na pista dá passagem. Pare nos dois tíquetes para abrir o portão e saia em até 12 rodadas.

**Hipótese.** Poder prever o resultado incentiva a interceptar os cobradores e a usar empurrões e poças em sequência. O teste de fuga usa os três parceiros e termina na décima rodada. A lataria e as rodadas poupadas dão pontos extras.

### Copa da caçapa

A [orientação de controles de 8 Ball Pool](https://support.miniclip.com/hc/en-us/articles/35451942766865-Basic-Controls-Improving-your-skills-8-Ball-Pool) separa mira fina e força. Na copa, controlar a velocidade ajuda a deixar a branca bem posicionada para a próxima tacada. O traço curto prevê a direção da bola atingida. A dica do Seu Zé calcula uma sugestão sem bater, uma vez por mesa.

Passe pelas quartas, semifinal e final com duas, três e quatro bolas. Escolha entre duas tacadas extras e uma guia comprida para a mesa seguinte. A branca custa uma tacada adicional. Perdê-la junto com a última bola ou encaçapar a preta antes da hora encerra o torneio.

**Hipótese.** A escolha entre informação e margem para erro deve interessar tanto a quem prefere planejar ângulos quanto a quem prefere arriscar. Cada bola vale 100 pontos e cada tacada poupada vale 25.

### Final do Paulista

A economia por corredores de [Plants vs. Zombies](https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-PVZ/en_US_readme.html) e as intervenções durante as ondas de [Kingdom Rush](https://play.kingdomrush.com/kingdom-rush-presskit) sugerem duas decisões em tempos diferentes. Monte a defesa antes do apito e administre o bandeirão quando a torcida chegar.

São 53 adversários entre o primeiro tempo, o segundo e os acréscimos. O bandeirão acelera em 65% os ataques da faixa escolhida. Durante o jogo, trocar a faixa exige esperar quatro segundos até a próxima troca. No aviso de pênalti, coloque a bandeira na faixa da bola antes do fim da contagem. Cada defesa rende 25 fichas. Deixar passar uma cobrança custa uma das três vidas. Nos intervalos, escolha bilheteria ou recuperação. A Rodada acelera o time inteiro por seis segundos.

**Hipótese.** A bandeira faz o jogador escolher entre sustentar a faixa mais cheia e defender a próxima cobrança. Com a mesma formação de Garrafas, o teste sem trocar a faixa perde no segundo tempo. Ao reagir aos seis avisos, a formação vence.

### Clássico de mesa

Em [Soccer Stars](https://play.google.com/store/apps/details?id=com.miniclip.soccerstars), a palhetada e as colisões fazem parte da estratégia. No salão, os botões ficam onde pararam. A posição de cada um influencia tanto a próxima tentativa do jogador quanto a resposta da Oficina, que testa ângulos com a física da partida.

Ataque para a direita. Toque no campo para mirar ou puxe um botão azul para trás e ajuste a força. A Tabelinha dá duas jogadas consecutivas uma vez por partida. O primeiro a marcar dois gols vence. Após 16 jogadas vale a vantagem no placar, com gol de ouro no empate.

**Hipótese.** Guardar a Tabelinha para reposicionar um atacante cria oportunidades que a força máxima sozinha desperdiça. A vitória rende pontos extras por rapidez e por manter o gol invicto.

### Balcão lotado

[Overcooked! 2](https://www.team17.com/news/the-a-z-of-overcooked-2) recompensa entregar pratos na ordem dos pedidos. No balcão, servir na ordem rende gorjetas crescentes, mas um freguês apressado pode justificar abrir mão da sequência.

Escolha entre Pilsen e Escuro. Para pouca espuma, encha com a caneca inclinada. Para muita, endireite aos 65%. Pare quando os dois marcadores estiverem na faixa verde e sirva. A porção de torresmo dá seis segundos a todos na fila uma vez por plantão. Acerte pelo menos sete pedidos em nove. A terceira perda encerra a partida.

**Hipótese.** Precisão e escolha da ordem de atendimento dividem a atenção. O teste reproduz nove entregas na ordem a 30, 60 e 120 quadros por segundo e marca 1.620 pontos.

## Controles e validação

- Use **?** para consultar a regra da partida. **P** ou **Esc** alternam a pausa. Trocar de aba pausa a partida. O painel permite recomeçar ou escolher outro jogo.
- Na grade, use setas e Enter. Na tática, 1 a 3 selecionam o parceiro e A alterna o poder. Na defesa, 1 a 6 escolhem a carta.
- Nas mesas, use esquerda e direita para ajustar o ângulo, cima e baixo para a força e Espaço para bater. No botão, 1 a 4 escolhem a peça. Quando um controle tem foco, use suas teclas normais.
- No balcão, escolha a torneira com 1 ou 2. Segure Espaço para encher, use cima e baixo para inclinar e S para servir. Por toque, segure a alça de enchimento e deslize para cima para endireitar.
- Só a melhor pontuação em vitórias fica salva por jogo neste navegador. A campanha, as comandas e a sobrevivência permanecem independentes.
- Rode `npm test -- Parking Paulista Tables Taproom` para repetir as simulações. Confira também uma derrota e uma nova partida no navegador, a pausa, o toque e a volta a uma campanha salva.
