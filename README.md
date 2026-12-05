# SOCIAL AGENT AI

Projeto para testar interação no Instagram e no TikTok com a conta do próprio usuário. Cada rede usa sua própria sessão local no navegador.

## Arquivos do projeto

- [Esboço do Instagram](esbocos/Esboco-Instagram.html)
- [Esboço do TikTok](esbocos/Esboco-TikTok.html)
- [Imagem do estúdio usada nos dois esboços](esbocos/assets/ya-estudio.jpg)
- [Motor experimental de interação](social.mjs)

## Esboços clicáveis

Abra `esbocos/Esboco-Instagram.html` ou `esbocos/Esboco-TikTok.html` no navegador. Mantenha a pasta `esbocos/assets` junto dos HTMLs para carregar a imagem. As páginas demonstram conta própria, conta-alvo, seguir, deixar de seguir, curtir, comentar, início, pausa e contador por conta. A conexão e as ações mostradas nos esboços são simuladas.

## Painel de Windows com navegador integrado

Extraia todo o ZIP para Windows 64 bits e abra `Abrir-Instagram.cmd` ou `Abrir-TikTok.cmd`. O pacote portátil inclui o Node.js, o Electron e a biblioteca de automação.

Digite seu nome de usuário no campo **Seu @** e clique em **Conectar conta**. Entre na página oficial dentro do quadro do painel. A opção TikTok abre o TikTok Studio. Preencha o @ da conta-alvo e selecione as ações. **Iniciar** confere o login antes de executar a ação. Para testar a curtida ou o comentário em uma publicação sua, use o seu @ também no campo da conta-alvo.

As sessões do Instagram e do TikTok ficam salvas separadamente e podem ser reutilizadas ao reabrir o painel, enquanto a rede mantiver o login válido. Curtidas e comentários usam a primeira publicação visível do perfil-alvo. O histórico distingue ações confirmadas e ações sem confirmação. O contador soma cada perfil uma vez por sessão. **Pausar** interrompe a fila antes da próxima ação.

No código-fonte, instale as dependências com `npm install` e rode `npm run desktop -- instagram` ou `npm run desktop -- tiktok`.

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

O terminal aceita `seguir`, `deixar-de-seguir`, `curtir` e `comentar`. Use a URL completa com `www`. Informe o perfil para seguir ou deixar de seguir, ou a publicação para curtir ou comentar. Para comentário, acrescente `--texto "O comentário"`. O navegador abre o destino e o terminal solicita a confirmação de uma única ação. A execução precisa ser validada em sessões reais. Se um controle estiver ausente ou ambíguo, a execução para.

## Código aberto consultado

- [SimpleInstaBot](https://github.com/mifi/SimpleInstaBot) (MIT), referência original do fluxo de seguir e deixar de seguir no Instagram.
- [TTAutomator](https://github.com/dawidmostorski/TTAutomator), referência de interação com TikTok em Android via Appium e ADB.
- [Playwright](https://github.com/microsoft/playwright) (Apache-2.0), dependência do motor de navegador para as duas redes.
