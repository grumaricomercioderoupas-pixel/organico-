import { parseArgs } from 'node:util';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { chromium } from 'playwright';

import { networks, interact, assertDestination } from './interacoes.mjs';

async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { texto: { type: 'string' } },
  });
  const [platform, action, target] = positionals;
  if (!Object.hasOwn(networks, platform) || !['login', 'seguir', 'deixar-de-seguir', 'curtir', 'comentar'].includes(action)) {
    throw new Error('Use instagram ou tiktok, seguido de login, seguir, deixar-de-seguir, curtir ou comentar.');
  }

  const network = networks[platform];
  const comment = values.texto?.trim();
  const login = action === 'login';
  const destination = login ? new URL(network.origin) : new URL(target);
  if (!login) {
    const expectedPath = ['seguir', 'deixar-de-seguir'].includes(action) ? network.profile : network.post;
    if (destination.origin !== network.origin || destination.username || destination.password || !expectedPath.test(destination.pathname)) {
      throw new Error('Informe o link www da rede escolhida e do tipo esperado para a ação.');
    }
    if (action === 'comentar' && !comment) throw new Error('Informe o comentário com --texto.');
    destination.search = '';
    destination.hash = '';
  }

  const profile = join(homedir(), '.social-agent-ai', platform);
  const context = await chromium.launchPersistentContext(profile, { headless: false });
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    page.setDefaultTimeout(7000);
    await page.goto(destination.href, { waitUntil: 'domcontentloaded' });

    if (login) {
      await terminal.question('Entre na sua conta na janela aberta. Pressione Enter quando terminar. ');
      return;
    }

    console.log(`Ação: ${action} | Destino: ${destination.href}`);
    if (comment) console.log(`Comentário: ${comment}`);
    const answer = await terminal.question('Revise a aba aberta e digite SIM para executar. ');
    if (answer.trim() !== 'SIM') return;

    assertDestination(page, destination);
    const result = await interact(page, network, action, comment);
    const labels = {
      confirmed: 'A página confirmou a mudança de estado.',
      unchanged: 'A página já estava no estado solicitado.',
      sent: 'Clique de publicação enviado. Confira o comentário na página.',
    };
    console.log(labels[result]);
    await terminal.question('Pressione Enter para fechar o navegador. ');
  } finally {
    terminal.close();
    await context.close();
  }
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
