# SOCIAL AGENT AI

Projeto para testar interação no Instagram e no TikTok com a conta do próprio usuário. Cada rede usa sua própria sessão local no navegador.

## Arquivos do projeto

- [Esboço do Instagram](esbocos/Esboco-Instagram.html)
- [Esboço do TikTok](esbocos/Esboco-TikTok.html)
- [Imagem do estúdio usada nos dois esboços](esbocos/assets/ya-estudio.jpg)
- [Motor experimental de interação](social.mjs)

## Esboços clicáveis

Abra `esbocos/Esboco-Instagram.html` ou `esbocos/Esboco-TikTok.html` no navegador. Mantenha a pasta `esbocos/assets` junto dos HTMLs para carregar a imagem. As páginas demonstram conexão, seleção de ações, comentário, início e pausa. A conexão e as ações mostradas nos esboços são simuladas.

## Motor experimental

Instale Node.js 22 ou superior. Na pasta do projeto, execute:

```sh
npm install
npx playwright install chromium
```

Abra a rede desejada e entre na sua conta na janela do navegador. A sessão fica no perfil local da rede.

```sh
npm run social -- instagram login
npm run social -- tiktok login
```

O terminal aceita `seguir`, `curtir` e `comentar`. Use a URL completa com `www`. Informe o perfil para seguir, ou a publicação para curtir ou comentar. Para comentário, acrescente `--texto "O comentário"`. O navegador abre o destino e o terminal solicita a confirmação de uma única ação. O motor ainda precisa ser validado em sessões reais antes de integrar os botões dos esboços. Se um controle estiver ausente ou ambíguo, a execução para.

## Código aberto consultado

- [SimpleInstaBot](https://github.com/mifi/SimpleInstaBot) (MIT), referência original do fluxo de seguir e deixar de seguir no Instagram.
- [TTAutomator](https://github.com/dawidmostorski/TTAutomator), referência de interação com TikTok em Android via Appium e ADB.
- [Playwright](https://github.com/microsoft/playwright) (Apache-2.0), dependência do motor de navegador para as duas redes.
