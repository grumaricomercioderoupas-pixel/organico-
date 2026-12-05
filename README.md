# SOCIAL AGENT AI

Projeto para testar interação no Instagram e no TikTok com a conta do próprio usuário. Cada rede usa sua própria sessão local no navegador.

## Arquivos do projeto

- [Esboço do Instagram](esbocos/Esboco-Instagram.html)
- [Esboço do TikTok](esbocos/Esboco-TikTok.html)
- [Imagem do estúdio usada nos dois esboços](esbocos/assets/ya-estudio.jpg)
- [Motor experimental de interação](social.mjs)

## Esboços clicáveis

Abra `esbocos/Esboco-Instagram.html` ou `esbocos/Esboco-TikTok.html` no navegador. Mantenha a pasta `esbocos/assets` junto dos HTMLs para carregar a imagem. As páginas demonstram conta própria, conta-alvo, seguir, deixar de seguir, curtir, comentar, início, pausa e contador por conta. A conexão e as ações mostradas nos esboços são simuladas.

## Painel local experimental

No Windows, abra `Abrir-painel.cmd`. O computador precisa ter Node.js 22 ou superior. Escolha Instagram ou TikTok e mantenha o terminal aberto. Na primeira execução, o iniciador baixa as dependências e o Chromium. Também é possível rodar o painel com `npm run painel` depois da instalação descrita abaixo.

Preencha seu @ e clique em **Conectar conta**. Faça login na janela oficial da rede e clique em **Verificar login** no painel. Preencha o @ da conta-alvo, selecione as ações e clique em **Iniciar**. Curtidas e comentários usam a primeira publicação visível do perfil-alvo. **Pausar** interrompe a fila antes da próxima ação.

O painel mostra a janela da rede em imagens atualizadas e registra o resultado de cada ação. O contador registra cada conta uma vez por sessão, somente quando a plataforma mostra uma mudança confirmada. Se a página não mostrar o controle ou o resultado esperado, o painel informa isso. O painel ainda precisa de validação com sessões reais das duas redes.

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
