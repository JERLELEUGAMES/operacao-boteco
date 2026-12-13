# 🍺 Operação Boteco — Segura a Patroa!

Defenda o **Aquela Breja** em um tower defense 3D com humor brasileiro. O jogo usa React, TypeScript, Vite e Three.js.

## Salão de jogos

Entre pelo menu ou abra o [salão no servidor local](http://localhost:5185/?modo=jogos). As cinco partidas estão disponíveis desde o início. Cada uma guarda seu melhor placar em vitórias sem alterar a onda salva.

| Partida | Objetivo |
| --- | --- |
| [Libera o Kadett](http://localhost:5185/?modo=tatica) | Coordene três parceiros por turnos, pegue os tíquetes e abra a saída do estacionamento. |
| [Copa da caçapa](http://localhost:5185/?modo=sinuca) | Vença três mesas e deixe a preta por último na final. |
| [Final do Paulista](http://localhost:5185/?modo=paulista) | Posicione a defesa e mova o bandeirão para segurar a torcida e defender os pênaltis. |
| [Clássico de mesa](http://localhost:5185/?modo=botao) | Marque dois gols contra a Oficina com quatro botões e uma Tabelinha. |
| [Balcão lotado](http://localhost:5185/?modo=chope) | Sirva pelo menos sete dos nove clientes com o chope e a espuma pedidos. |

Abra **?** para ver os controles ou consulte as [regras, referências de design e testes](docs/salao-de-jogos.md).

## Campanha

- **Seis turnos, 30 ondas.** A previsão indica a pressão em cada corredor. Reserve fichas para a chefe da quinta onda de cada turno. Os avisos antecipam gritos, multas, blindagem e caravanas.
- **Cobranças do bairro.** Na onda 6, a Professora vem cobrar o material escolar e dá um pique no Tio da Van. Depois chegam a Tia da Rifa, o Cunhado, o Mecânico do Kadett, o Dono do Imóvel, o Eletricista e o Agiota. A preparação mostra o corredor das duplas. Em **Como jogar**, veja cada retrato e a habilidade do adversário.
- **Seis torres.** Comece com Garrafa e Cadeira. Os quatro primeiros turnos liberam Copo, Pedrada, Latinha e Trabuco, nessa ordem. No nível 3, compare os efeitos das duas especializações antes de confirmar a compra.
- **Mira no chão.** Selecione uma carta e passe o mouse ou segure o dedo sobre uma casa. O azul mostra onde a torre pode mirar. Veja a área de cada especialização antes de comprar.
- **Véio do Copo.** Começa com um quadrado de 3 × 3 casas centrado nele. Cada melhoria acrescenta uma casa de alcance em todas as direções, até os limites do tabuleiro. Joga uma poça por vez, inclusive atrás dele. Prioriza a própria fila.
- **Trabuco.** O triângulo começa na própria fila e se abre mais um corredor de cada lado a cada três casas à frente. No nível 3, Tiro lateral amplia a abertura e Rajada concentrada foca na própria fila. A Pedrada lateral mantém a faixa de três corredores.
- **Comandas do Seu Zé.** A cada torre liberada, experimente um desafio de posicionamento. Acesse pela tela de vitória ou em **Escolher turno**. Cada desafio rende um porta-copos para a parede. A tentativa usa um tabuleiro separado e preserva o turno salvo.
- **Caravana.** Na preparação da onda 17, experimente as fileiras retas, a junção do corredor 2 com o 3 ou a esquina com visão limitada. As setas mostram o caminho. As casas são contadas a partir do balcão.
- **Minigames opcionais.** Ao vencer, escolha 25 fichas ou um bônus que vale na próxima onda. Pular, perder ou desistir preserva vidas e fichas.
  - **Sinuca.** Encaçape as três coloridas em 36 s. Derrubar a branca custa 3 s. Com **De tabela**, a Pedra ricocheteia e atinge o segundo adversário da fila com metade do dano base.
  - **Futebol de botão.** Faça dois gols em três palhetadas contra o goleiro e o zagueiro. Para defender também, escolha **Jogar duelo** antes do primeiro chute. O rival começa e quem fizer dois gols primeiro vence. **Camisa 1** protege o Caramelo dos dois primeiros golpes.
  - **Tirar Chope.** Segure e deslize para cima (ou use Espaço e setas) para acertar o colarinho pedido. **Saideira** prolonga a primeira Rodada de 6 para 8 s.
- **Memórias do boteco.** As vitórias mudam a TV, as fotos, a clientela e a roda de choro no cenário. Vença a Abertura com até três instalações para conquistar a Trinca.
- **Gorjetas e petiscos.** A primeira moeda de +10 aparece aos 3 segundos. Outras chegam a cada 7,5 segundos de combate, até 15 por onda. Você tem 15 segundos reais para pegar cada uma, inclusive em 2×. Cada adversário vencido deixa uma coxinha, um pastel ou uma salsicha em conserva de +1. Toque para receber na hora ou deixe o Seu Zé recolher após quatro segundos ou no fim da onda.
- **Caramelo.** Durante a onda, chame o cachorro e escolha uma casa. Ele bloqueia a fila e pode proteger uma torre na mesma casa. Redirecione-o quando precisar. Se cair, ele descansa 14 segundos e volta ao mesmo lugar com a vida cheia.
- **Poderes.** A Pedra causa 100 de dano antes da blindagem. A Rodada acelera as torres em 50% por seis segundos. A Caipirinha restaura até 120 PV de uma torre. Os três dividem uma recarga de 20 segundos de combate. O Caramelo age de forma independente. Cada onda começa com tudo pronto.

O navegador guarda a última preparação válida. Use **Retomar onda** para voltar a ela. Se fechar durante o combate, a onda recomeça da preparação.

## Sobrevivência em Diadema

O Mecânico avisou que o Kadett está pronto. Em **O último ônibus**, vá com o Caramelo até o ponto, segure a área por 25 segundos e embarque. A fase aparece depois da onda 7. Você também pode entrar pelo menu ou [jogar a travessia no servidor local](http://localhost:5185/?modo=sobrevivencia).

- Escolha a **Rua da Feira** (61 m, mais moedas) ou o **Beco do Giba** (41 m, passagem estreita e uma emboscada na saída do boteco). Na pausa ou no fim, **Escolher outro caminho** inicia uma nova tentativa.
- Ande com **WASD** ou arraste à esquerda. O **Soco** atinge tudo no anel e permite andar também pelas setas. Fique perto dos caixotes para quebrá-los. Os mais baixos, de barra verde, cedem primeiro.
- Aperte **Q** ou toque no nome do ataque para alternar entre **Soco**, **Garrafão** (impacto e empurrão em área), **Labareda** (garrafa encantada que deixa fogo no chão) e **Taco de sinuca** (atinge todos em linha). Nos três últimos, mire com o mouse, as setas ou arraste à direita. O golpe dispara quando há algo na mira e o intervalo terminou. O Caramelo e as latinhas continuam por conta própria.
- Os adversários ocupam espaço. Ande contra um deles para empurrá-lo. Se a turma estiver prensada contra uma barreira, procure uma brecha ou quebre as caixas.
- Cada trecho tem um grupo limitado de adversários. Depois do aviso **Trecho livre!**, atravesse a próxima fileira de caixotes para encontrar mais gente. A cada duas fileiras novas, você recupera até 6 de vida. Voltar e cruzar a mesma fileira não renova o grupo.
- As evoluções custam 3, 4, 5, 6, 7 e 8 moedas. Depois, o custo sobe de duas em duas. Escolha com **1**, **2**, **3**, clique ou toque. Enquanto a rua está azul, o tempo corre a **16%**. A música segue normal. Ainda dá para andar, tomar dano ou até pegar o ônibus.
- Cada poder tem quatro níveis. Para ativar um combo, junte os dois poderes e some pelo menos quatro níveis entre eles, como II + II ou III + I. A carta com borda dourada ativa um combo. A pausa mostra o guia completo e marca os combos ativos.
- Ao entrar no círculo, escolha um posto fixo para o Véio do Copo ou o Tio da Pedrada. Também dá para dispensar a ajuda. Sair do círculo pausa a espera e a chegada de reforços. Quem já está na rua continua perseguindo você.
- Depois de 7 s no ponto, o **Síndico do Ponto** entra na briga. Saia do círculo vermelho antes do pisão. Quando os 25 s terminarem, você terá 10 s para acabar com o Síndico, caso ainda esteja de pé, e dar sinal pisando no amarelo à direita. Siga os pontos verdes até a porta à esquerda em até 8 s.
- Use **Esc**, **P** ou o botão de pausa para interromper ou reiniciar. A combinação vale por uma tentativa. Pular, perder ou repetir a travessia preserva a preparação da onda 8. Pelo menu, a campanha salva também fica intacta.

### De olho na turma

O **Entregador** dispara na faixa amarela. O **Porteiro** resiste aos empurrões. A **Sogra** chama dois parentes que não deixam moedas. A **Socorrista** cura os vizinhos próximos. O **Batedor** leva até três moedas do nível atual. Derrube-o para recuperá-las. O **Fiscal** suspende um poder por até 4 s. Derrubá-lo encerra a suspensão.

### Combinações

| Poderes | Efeito do combo |
| --- | --- |
| Mão pesada + Abre a roda | **Chega pra lá** solta uma onda em volta do soco ou na ponta da mira a cada três golpes. |
| Copo gelado + Mordida dupla | **Quebra-gelo** faz o Caramelo espalhar dano e lentidão ao morder um alvo lento. |
| Copo gelado + Abre a roda | **Frente fria** congela os alvos a cada terceiro golpe. |
| Faro de ouro + Troco quente | **Troco em dobro** libera uma onda de dano a cada cinco moedas. |
| Troco quente + Latinha giratória | **Furacão de latinhas** põe seis latas em órbitas opostas. O dano salta para outro alvo enquanto durar a aceleração. |
| Faro de ouro + Mordida dupla | **Matilha caramelo** traz dois cães para cercar outros alvos e recolher moedas. |
| Pastel da feira + Faro de ouro | **Marmita reserva** protege contra um golpe a cada doze moedas. |

Passe sobre os itens para coletá-los. O Caramelo busca só moedas. O **Caldo de cana** restaura 28 de vida e fica no chão se a vida estiver cheia. O **Cafezinho** acelera os passos e ajuda a empurrar por 8 s. O **Canhão de espuma** ataca grupos automaticamente por 7 s e deixa os alvos lentos.

Na Rua da Feira, no primeiro cruzamento depois dos caixotes, a **Pimenta braba** à esquerda aumenta o dano do golpe principal em 60% e reduz a velocidade em 25% por 9 s. À direita, o **Fiado** rende seis moedas e chama quatro cobradores. Também dá para passar pelo meio e seguir sem pegar nenhum dos dois.

## Jukebox

O botão ♫ abre a jukebox e pausa o combate. A roda automática sorteia os temas sem repetir até completar a volta. As setas percorrem a roda, inclusive com a música pausada. Escolha uma faixa na lista para repeti-la. A roda inclui Choro do Boteco e sete arranjos de [temas históricos](public/audio/CREDITOS.md). As três novas transcrições também estão disponíveis em [MIDI](scripts/midi).

## Controles

- Clique ou toque para escolher uma carta, colocar uma torre, recolher uma ficha ou gerenciar uma torre já instalada.
- Use as teclas de 1 a 6 para selecionar cartas. Esc cancela a seleção ou pausa a partida. P alterna a pausa.
- Durante o combate, D chama o Caramelo, Z seleciona a Pedra, X ativa a Rodada e C seleciona a Caipirinha. Toque no alvo ou pressione 1 a 5 para escolher uma faixa. Pelo teclado, a cura vai para a torre com menor percentual de vida na faixa, e o Caramelo corre à frente do primeiro adversário.
- Arraste ou use Q e E para girar a câmera. Faça pinça ou use a roda do mouse para ajustar o zoom. R restaura a visão inicial.
- O botão 1× ou 2× muda a velocidade do combate.

## Execução local

Use Node.js 20, como na CI. O servidor de desenvolvimento abre em [localhost na porta 5185](http://localhost:5185/).

```bash
npm ci
npm run dev
```

Para validar a versão web, abra [o preview com o prefixo do projeto](http://localhost:4185/operacao-boteco/) após executar os comandos abaixo.

```bash
npm test
npm run build
npm run preview -- --base /operacao-boteco/
```

## Comparações de balanceamento

Use `VITE_SIMULACAO=1 npm test -- SurvivalBalance --reporter=default` para comparar quatro estratégias de sobrevivência em 100 trajetos por cenário. A simulação compara o avanço direto e o avanço a um quarto do passo, ambos circulando no ponto. Também percorre o beco e repete o avanço direto ficando parado no ponto. Os trajetos variam a direção, o parceiro e o posto. O jogador espera 2,5 segundos reais antes de escolher cada poder. O relatório mostra chegadas, nível na chegada, derrotas do chefão, sinais ao ônibus, vitórias e médias de nível, combos e vida nas vitórias.

A suíte usa 25 sementes por estratégia. Para ampliar para 100 e imprimir as derrotas por onda, as fugas na junção e as perdas de torres contra blindadas, use o comando abaixo em Bash.

```bash
VITE_SIMULACAO=1 npm test -- CampaignBalance Junction --reporter=default
```

Cada estratégia recebe as mesmas filas por semente. A simulação padrão inclui os petiscos automáticos e deixa de fora moedas, minigames, Caramelo e poderes. O relatório também mede o efeito de coletar automaticamente as fichas do chão com a estratégia de Garrafas.

Para comparar a mesma preparação sem alterar as entradas, abra o jogo no mesmo navegador e use **Retomar onda**. A redução por acerto aparece na previsão e no escudo da Sogra.

| Versão de teste | Onda 12 | Onda 14 | Onda 23 |
| --- | ---: | ---: | ---: |
| [Campanha](http://localhost:5185/) | 16 | 16 | 8 |
| [Blindagem anterior](http://localhost:5185/?blindagem=classica) | 6 | 6 | 6 |
| [Mudança isolada na onda 12](http://localhost:5185/?blindagem=onda12) | 16 | 6 | 6 |

A opção vale enquanto estiver na URL. As comandas usam sempre a mesma dificuldade. Consulte o [quadro do projeto](https://github.com/users/vituri/projects/11) para acompanhar os testes com jogadores e em Android.
