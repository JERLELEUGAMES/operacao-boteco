# Roadmap do Operação Boteco

Criar um tower defense longo, dividido em sessões fáceis de retomar, com variedade de estratégias e desbloqueios conquistados jogando. O projeto também é um exercício de design, implementação e testes em dupla com apoio de IA.

As ideias abaixo incluem decisões a discutir e experimentos a validar. Seguimos os princípios do [AGENTS.md](AGENTS.md) para manter a progressão previsível e livre de recompensas diárias, baús aleatórios, chamadas de compra e outros dark patterns.

## Primeiro ciclo de refinamento

- [ ] Redesenhar as cinco primeiras ondas. Introduzir uma ameaça por vez e mostrar quais corredores receberão inimigos antes de iniciar a onda.
- [ ] Começar com Garrafa e Cadeira. Montar uma onda que permita testar a escolha entre melhorar uma torre e cobrir outro corredor.
- [ ] Encerrar o primeiro turno com um chefe que sinalize o corredor afetado antes do grito. Testar o Copo como desbloqueio garantido pela vitória.
- [ ] Retirar no protótipo a perda de vida por ignorar minigames. Testar a sinuca no intervalo como atividade opcional, com recompensa fixa e anunciada.
- [ ] Observar alguém jogar as cinco ondas sem ajuda. Anotar onde a pessoa hesita, como explica uma derrota e o que tentaria numa nova partida.

## Bugs reproduzidos

- [ ] Corrigir a barra de torres em retrato. O tutorial cobre as cartas e as cartas das pontas ficam fora da tela.
- [ ] Ajustar o HUD em retrato para manter pausa, reinício, mudo e configurações acessíveis.
- [ ] Ajustar o menu principal em paisagem para manter o botão de configurações dentro da tela.
- [ ] Exibir uma mensagem de incompatibilidade quando a criação do contexto WebGL falhar. Hoje o jogo abre em branco.
- [ ] Corrigir `npm run preview` para servir o build no caminho `/operacao-boteco/` por padrão. O comando atual exige informar a base explicitamente.

## Melhorias de jogabilidade e interface

- [ ] Ensinar colocação, economia e melhorias durante as primeiras ondas, com dicas posicionadas fora do tabuleiro e dos controles.
- [ ] Mostrar alcance, papel da torre, efeitos e custo do próximo upgrade antes de confirmar a ação.
- [ ] Dar ao Rei da Latinha uma função clara contra grupos. Experimentar projéteis que atravessem inimigos alinhados e ajustar a descrição ao efeito escolhido.
- [ ] Facilitar controle de câmera por toque. Testar zoom por pinça ou botões e garantir que girar a câmera seja fácil de distinguir de posicionar uma torre.
- [ ] Facilitar pausa, retorno à partida e reinício no celular. Salvar mudo, volumes e preferência de tutorial.
- [ ] Mostrar no fim da partida a onda alcançada e por onde os inimigos passaram, para ajudar o jogador a planejar a próxima tentativa.

## Novidades e mecânicas

- [ ] Discutir a campanha em seis turnos de cinco ondas, com seleção de turnos concluídos e uma situação tática nova em cada turno.
- [ ] Testar variações de onda que valorizem composições diferentes, como inimigos velozes, grupos compactos, pressão em dois corredores e orçamento apertado.
- [ ] Experimentar duas especializações no nível 3 de uma única torre. No Copo, comparar uma poça breve com lentidão forte e uma poça duradoura com lentidão moderada.
- [ ] Testar um orçamento previsível de fichas por onda e preparação iniciada pelo jogador, com renda e cronômetros parados durante o planejamento. Avaliar o papel das fichas coletáveis.
- [ ] Salvar o progresso local entre ondas e testar a retomada ao fechar e reabrir o jogo. Definir quais dados da partida o salvamento precisa restaurar.
- [ ] Definir o que cada vitória desbloqueia e mostrar os critérios antes de jogar. Usar a campanha para liberar ferramentas táticas.
- [ ] Experimentar desafios que continuem disponíveis, como vencer com até três torres. Testar recompensas fixas, como visuais, registros de conquistas ou variantes de fase.
- [ ] Decidir onde encaixar equilíbrio, futebol e ligações depois de testar a sinuca opcional.
- [ ] Avaliar um controle opcional de velocidade 2× depois de validar o ritmo normal.

### Experimentos de tabuleiro

- [x] Prototipar a caixa térmica nas duas primeiras ondas. Uma comporta por onda libera gelo e engradados no corredor escolhido. As comportas dividem colunas da pilha, então o que cai agora muda as opções da próxima onda.
- [ ] Fazer um playtest da caixa térmica. Observar se é fácil prever a queda e se as pessoas mudam a escolha conforme a próxima onda. Experimentar pilhas em forma de caneca ou violão se o primeiro teste funcionar.
- [ ] Discutir a sinuca de calçada. Uma tacada por onda ricocheteia nos bancos e aciona barricadas, com prévia da trajetória.
- [ ] Discutir as portas de enrolar em contrapeso. Abrir um corredor fecha outro e muda o caminho da caravana.
- [ ] Discutir o mosaico da calçada. Azulejos quebrados revelam canaletas que levam a poça do Copo a outro corredor.

## Balanceamento, desempenho e testes

- [ ] Usar simulações do motor para comparar renda, custos, composição das ondas e duas estratégias sob a mesma sequência de inimigos.
- [ ] Verificar se a campanha pode ser vencida com a economia-base e se escolhas diferentes de torre funcionam em situações distintas.
- [ ] Jogar as 30 ondas em sequência depois de validar o primeiro turno. Ajustar duração, picos de dificuldade e variedade dos chefes a partir dessas partidas.
- [ ] Medir carregamento e fluidez em Android físico nas ondas mais cheias. Avaliar a simplificação do logo 3D, das sombras e dos efeitos com base nas medições.
- [ ] Testar com toque os minigames escolhidos, seleção e upgrade de torres, pausa e retomada em telas de tamanhos diferentes.
- [ ] Rodar `npm test` e `npm run build` a cada rodada de mudanças e cobrir regressões novas do motor com testes específicos.

## Publicação na Play Store · última etapa

Começar depois do refinamento e da validação da campanha.

- [ ] Confirmar o empacotamento Android, com Capacitor como candidato. Testar o jogo instalado com os assets locais e em modo avião.
- [ ] Definir o identificador do aplicativo, conferir a API alvo exigida e gerar um Android App Bundle assinado.
- [ ] Documentar a origem e as permissões de uso das músicas, do modelo 3D e dos demais assets do jogo.
- [ ] Preparar o nome, o ícone, a arte promocional, as descrições e as capturas para a ficha da loja.
- [ ] Publicar a política de privacidade e preencher as declarações de Segurança dos dados, público-alvo e classificação indicativa.
- [ ] Fazer o teste interno, cumprir o teste fechado se a conta exigir e enviar a versão para revisão.
