import { parseArgs } from 'node:util';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { chromium } from 'playwright';

const networks = {
  instagram: {
    origin: 'https://www.instagram.com',
    post: /^\/(?:p|reel)\/[\w-]+\/?$/,
    profile: /^\/[\w.]+\/?$/,
    editor: 'textarea',
  },
  tiktok: {
    origin: 'https://www.tiktok.com',
    post: /^\/@[\w.]+\/video\/\d+\/?$/,
    profile: /^\/@[\w.]+\/?$/,
    editor: '[contenteditable="true"]',
  },
};

const interactionLabels = {
  curtir: /^curtir$|^like$/i,
  seguir: /^seguir$|^follow$/i,
  publicar: /^publicar$|^post$|^enviar$/i,
};

const reflectedLabels = {
  curtir: /^descurtir$|^unlike$|^remover curtida$/i,
  seguir: /^seguindo$|^following$|^solicitado$|^requested$/i,
};

async function visibleButton(page, label) {
  const buttons = page.getByRole('button', { name: label })
    .or(page.locator('button,[role="button"]').filter({ has: page.getByLabel(label) }));
  return buttons.filter({ visible: true });
}

async function interact(page, network, action, comment) {
  if (action === 'comentar') {
    const editor = page.locator(network.editor).filter({ visible: true });
    if (await editor.count() !== 1) throw new Error('Campo de comentário ausente ou ambíguo.');
    const publish = await visibleButton(page, interactionLabels.publicar);
    if (await publish.count() !== 1) throw new Error('Botão de publicação ausente ou ambíguo.');
    await editor.fill(comment);
    await publish.click();
    console.log('Clique de publicação enviado. Confira o comentário na página.');
    return;
  }

  const applied = await visibleButton(page, reflectedLabels[action]);
  if (await applied.count() === 1) {
    console.log('A página já indica que a ação foi aplicada.');
    return;
  }
  const button = await visibleButton(page, interactionLabels[action]);
  if (await button.count() !== 1) throw new Error('Controle ausente ou ambíguo na página aberta.');
  await button.click();
  await applied.waitFor({ state: 'visible', timeout: 5000 });
  console.log('A página confirmou a mudança de estado.');
}

async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { texto: { type: 'string' } },
  });
  const [platform, action, target] = positionals;
  if (!Object.hasOwn(networks, platform) || !['login', 'seguir', 'curtir', 'comentar'].includes(action)) {
    throw new Error('Use instagram ou tiktok, seguido de login, seguir, curtir ou comentar.');
  }

  const network = networks[platform];
  const comment = values.texto?.trim();
  const login = action === 'login';
  const destination = login ? new URL(network.origin) : new URL(target);
  if (!login) {
    const expectedPath = action === 'seguir' ? network.profile : network.post;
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

    const active = new URL(page.url());
    if (active.origin !== destination.origin || active.pathname.replace(/\/$/, '') !== destination.pathname.replace(/\/$/, '')) {
      throw new Error('A página aberta diverge do destino informado.');
    }
    await interact(page, network, action, comment);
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
