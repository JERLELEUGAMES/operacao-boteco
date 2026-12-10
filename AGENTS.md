# Operação Boteco

Tower defense 3D em React, TypeScript, Vite e Three.js. A versão web serve para jogar e testar. O objetivo de lançamento é publicar o jogo para Android no Google Play.

## Desenvolvimento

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
