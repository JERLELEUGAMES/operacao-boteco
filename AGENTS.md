# Operação Boteco

Tower defense 3D em React, TypeScript, Vite e Three.js. O projeto é um exercício de criação de jogos do zero com apoio de IA. A versão web serve para jogar e testar.

## Prioridades do jogo

- Refine a campanha, os upgrades e os desbloqueáveis primeiro. Proponha mudanças pequenas, explicite a hipótese de design e valide com partidas e testes.
- Use objetivos claros e desbloqueios previsíveis que o jogador conquista jogando. Mantenha o jogo livre de dark patterns, incluindo recompensas diárias, sequências por calendário, baús com prêmios aleatórios e chamadas de compra.
- Deixe o empacotamento para distribuição e os preparativos de publicação no Google Play para a última etapa, depois de refinar e validar o jogo.

## Desenvolvimento

- Registre todo bug, funcionalidade, melhoria ou outra tarefa do projeto nas [issues do repositório](https://github.com/JERLELEUGAMES/operacao-boteco/issues). Procure uma issue existente antes de abrir outra. Adicione a issue ao [Project Operação Boteco](https://github.com/users/vituri/projects/11), com etiqueta e prioridade.
- Antes de criar uma branch ou editar arquivos, confira o responsável e o status da issue. Se outra pessoa já estiver responsável, combine a troca com ela antes de começar. Ao assumir a issue, atribua-a à conta do GitHub da pessoa que fará o trabalho e mova o item no Project para `In Progress`.
- Sempre que o usuário pedir uma mudança não trivial no código, crie uma branch a partir da `main` para a solicitação. Faça nessa branch os commits necessários até concluir a implementação. Depois de validar a mudança, faça o merge na `main`. Vincule a entrega à issue e, quando o trabalho estiver concluído, feche a issue e confira se o item está como `Done` no Project.
- Use a versão de Node.js definida em `.github/workflows/deploy.yml` para reproduzir a CI. Instale as dependências com `npm ci`.
- Rode `npm run dev` para desenvolver em `http://localhost:5185/`.
- Valide mudanças com `npm test` e `npm run build`. Para testar o build, rode `npm run preview -- --base /operacao-boteco/` e abra `http://localhost:4185/operacao-boteco/`.

## Onde mexer

- `src/game/` contém as regras da partida, do combate, das ondas e das tarefas. Mantenha essa lógica independente de React, do DOM e de Three.js. Os testes do motor ficam em `src/__tests__/`.
- `src/config/` concentra o balanceamento e a configuração de torres, inimigos e ondas.
- `src/three/` cuida da cena, dos modelos, dos efeitos e da interação com o tabuleiro. `src/App.tsx` liga o motor à cena, à interface e ao áudio.
- `src/ui/` e `src/styles/game.css` cuidam dos menus, HUD e minigames. Escreva os textos do jogo em português do Brasil.

## Web e Android

- Preserve o caminho `/operacao-boteco/` do GitHub Pages no build web. Resolva os caminhos dos arquivos de `public/` com `import.meta.env.BASE_URL`, como já é feito para áudio, logo 3D e Draco.
- Ao alterar controles ou layout, confira mouse e teclado, além de toque e telas estreitas. Ao alterar a cena 3D ou os assets, verifique carregamento e desempenho em Android físico quando houver aparelho disponível.
- Registre a origem e a licença de assets de terceiros adicionados ao jogo. Mantenha chaves de assinatura e credenciais fora do Git. Consulte os requisitos vigentes do Play Console ao preparar um lançamento.
