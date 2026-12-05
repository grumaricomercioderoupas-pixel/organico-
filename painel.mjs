import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { assertDestination, interact, networks, profilePath } from './interacoes.mjs';

const token = randomBytes(32).toString('hex');
const handlePattern = /^(?=.*[a-z0-9_])[a-z0-9_.]{1,40}$/i;
const actions = {
  Curtir: 'curtir',
  Comentar: 'comentar',
  Seguir: 'seguir',
  'Deixar de seguir': 'deixar-de-seguir',
};
const files = new Map([
  ['/Esboco-Instagram.html', 'text/html;charset=utf-8'],
  ['/Esboco-TikTok.html', 'text/html;charset=utf-8'],
  ['/interacao.js', 'text/javascript;charset=utf-8'],
  ['/assets/ya-estudio.jpg', 'image/jpeg'],
]);

let connection;
let connecting = false;
let desktop;
let origin;

function lookup(platform) {
  if (!Object.hasOwn(networks, platform)) throw new Error('Rede inválida.');
  return networks[platform];
}

function getConnection(platform) {
  if (connection?.platform !== platform) throw new Error('Abra a sessão desta rede primeiro.');
  return connection;
}

async function openSession(platform, account) {
  const network = lookup(platform);
  if (typeof account !== 'string' || !handlePattern.test(account)) throw new Error('Seu @ é inválido.');
  if (connecting || connection) throw new Error('Desconecte a rede atual antes de abrir outra sessão.');
  connecting = true;
  let context;
  let openingDesktop = false;
  try {
    let page;
    if (desktop) {
      openingDesktop = true;
      const marker = origin + '/quadro#' + randomBytes(16).toString('hex');
      page = await desktop.create(platform, marker);
    } else {
      const profile = join(homedir(), '.social-agent-ai', platform);
      context = await chromium.launchPersistentContext(profile, { headless: false });
      page = context.pages()[0] ?? await context.newPage();
    }
    page.setDefaultTimeout(7000);
    const entry = desktop || network.studio ? new URL(network.login, network.origin).href : network.origin;
    await page.goto(entry, { waitUntil: 'domcontentloaded', timeout: 15000 });
    connection = { page, network, platform, account, ready: false, running: false,
      stop: false, history: [], accounts: new Set(), target: '',
      close: desktop ? () => desktop.close() : () => context.close(),
      status: desktop ? 'Entre no quadro e clique em Verificar login.' : 'Faça login na janela aberta e clique em Verificar login.' };
    page.once('close', () => {
      if (connection?.page === page) connection = undefined;
    });
  } catch (error) {
    if (openingDesktop) await desktop.close();
    else await context?.close();
    throw error;
  } finally {
    connecting = false;
  }
}

async function verifyAccount(session) {
  const { page, network, account } = session;
  if (new URL(page.url()).origin !== network.origin) throw new Error('Volte para a página oficial da rede na janela aberta.');
  const profile = page.getByRole('link', { name: /^(meu perfil|perfil|ver perfil|profile|view profile)$/i });
  const links = await profile.evaluateAll(elements => elements.map(element => element.href));
  const expected = profilePath(network, account).toLowerCase();
  const matches = links.some(link => {
    const url = new URL(link);
    return url.origin === network.origin && url.pathname.replace(/\/$/, '').toLowerCase() === expected;
  });
  if (matches) return;

  // Studio's creator menu can omit the direct profile link used by the public site.
  if (network.studio && new URL(page.url()).pathname.startsWith(network.studio)) {
    const creatorProfile = new URL(profilePath(network, account), network.origin);
    const studio = new URL(network.studio, network.origin);
    let ownsProfile = false;
    try {
      await page.goto(creatorProfile.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
      const edit = page.getByRole('button', { name: /^(editar perfil|edit profile)$/i })
        .or(page.getByRole('link', { name: /^(editar perfil|edit profile)$/i })).first();
      try {
        await edit.waitFor({ state: 'visible', timeout: 3500 });
        assertDestination(page, creatorProfile);
        ownsProfile = true;
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error;
      }
    } finally {
      await page.goto(studio.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
    }
    if (ownsProfile) return;
  }
  throw new Error('O painel ainda não identificou o seu @ na sessão. Confira o login e o nome do perfil.');
}

async function findPost(session, target) {
  const { page, network, platform } = session;
  const links = await page.getByRole('main').locator('a[href]').filter({ visible: true })
    .evaluateAll(elements => elements.map(element => element.href));
  for (const link of links) {
    const url = new URL(link);
    if (url.origin !== network.origin || !network.post.test(url.pathname)) continue;
    if (platform === 'tiktok' && !url.pathname.toLowerCase().startsWith('/@' + target.toLowerCase() + '/video/')) continue;
    return new URL(url.pathname, network.origin);
  }
  throw new Error('Nenhuma publicação visível da conta-alvo foi encontrada.');
}

function log(session, action, target, result) {
  session.history.push({ action, target, result });
  if (session.history.length > 100) session.history.shift();
}

async function run(session, target, requested, comment) {
  const { page, network, account } = session;
  if (!session.ready || session.running) throw new Error('Verifique o login e aguarde a ação atual.');
  if (typeof target !== 'string' || !handlePattern.test(target) || target.toLowerCase() === account.toLowerCase()) throw new Error('Informe um @ de destino diferente da sua conta.');
  if (!Array.isArray(requested) || !requested.length || requested.some(action => !Object.hasOwn(actions, action))) throw new Error('Escolha uma ação válida.');
  if (requested.includes('Seguir') && requested.includes('Deixar de seguir')) throw new Error('Escolha seguir ou deixar de seguir.');
  if (requested.includes('Comentar') && (typeof comment !== 'string' || !comment.trim() || comment.length > 1000)) throw new Error('Preencha um comentário de até 1.000 caracteres.');

  const targetUrl = new URL(profilePath(network, target), network.origin);
  session.running = true;
  session.stop = false;
  session.target = target;
  session.status = 'Verificando sua conta…';
  try {
    await verifyAccount(session);
    let post;
    for (const action of new Set(requested)) {
      if (session.stop) break;
      session.status = action + ' · @' + target;
      const requiresPost = action === 'Curtir' || action === 'Comentar';
      try {
        if (requiresPost && !post) {
          await page.goto(targetUrl.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
          assertDestination(page, targetUrl);
          post = await findPost(session, target);
        }
        const destination = requiresPost ? post : targetUrl;
        await page.goto(destination.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
        assertDestination(page, destination);
        if (session.stop) break;
        const result = await interact(page, network, actions[action], comment, account);
        if (result === 'confirmed') session.accounts.add(target.toLowerCase());
        log(session, action, target, {
          confirmed: 'Confirmado na plataforma',
          unchanged: 'Já estava no estado solicitado',
          sent: 'Envio sem confirmação visível',
        }[result]);
      } catch (error) {
        log(session, action, target, 'Sem confirmação. ' + error.message.split('\n')[0]);
        session.status = 'Execução interrompida. Confira o histórico.';
        return;
      }
    }
    session.status = session.stop ? 'Execução pausada.' : 'Execução concluída.';
  } catch (error) {
    session.status = error.message;
  } finally {
    session.running = false;
  }
}

function status(platform) {
  if (connection?.platform !== platform) return { blocked: Boolean(connection) || connecting };
  const { account, ready, running, history, accounts, target, status } = connection;
  return { account, ready, running, history, count: accounts.size, target, status };
}

async function command(platform, body) {
  if (body.command === 'connect') {
    await openSession(platform, body.account);
  } else {
    const session = getConnection(platform);
    if (body.command === 'verify') {
      if (session.running) throw new Error('Aguarde a ação atual.');
      await verifyAccount(session);
      session.ready = true;
      session.status = 'Conta reconhecida. Escolha o alvo e as ações.';
    } else if (body.command === 'start') {
      if (session.running) throw new Error('Aguarde a ação atual.');
      const pending = run(session, body.target, body.actions, body.comment);
      if (!session.running) await pending;
    } else if (body.command === 'pause') {
      session.stop = true;
      if (session.running) session.status = 'Pausando antes da próxima ação…';
    } else if (body.command === 'disconnect') {
      if (session.running) throw new Error('Pause e aguarde o fim da ação atual.');
      await session.close();
      if (connection === session) connection = undefined;
    } else {
      throw new Error('Comando inválido.');
    }
  }
  return status(platform);
}

async function readCommand(request) {
  let data = '';
  for await (const chunk of request) {
    data += chunk;
    if (data.length > 8000) throw new Error('Comando muito longo.');
  }
  return JSON.parse(data);
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  const host = '127.0.0.1:' + server.address().port;
  if (request.headers.host !== host) {
    response.writeHead(403).end();
    return;
  }
  const pathname = new URL(request.url, 'http://' + host).pathname;
  try {
    if (request.method === 'GET' && pathname === '/quadro' && desktop) {
      response.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }).end('<!doctype html><title>Navegador integrado</title>');
      return;
    }
    if (request.method === 'GET' && files.has(pathname)) {
      const data = await readFile(new URL('./esbocos' + pathname, import.meta.url));
      response.writeHead(200, { 'Content-Type': files.get(pathname) }).end(data);
      return;
    }

    const route = pathname.match(/^\/api\/(instagram|tiktok)\/(status|command|preview)$/);
    if (!route || request.headers['x-social-agent-token'] !== token ||
      (request.headers.origin && request.headers.origin !== 'http://' + host)) {
      response.writeHead(403).end();
      return;
    }
    const [, platform, operation] = route;
    if (request.method === 'GET' && operation === 'preview') {
      const session = getConnection(platform);
      if (desktop || !session.ready || new URL(session.page.url()).origin !== session.network.origin) {
        response.writeHead(404).end();
        return;
      }
      if (/login|checkpoint|captcha|challenge/i.test(new URL(session.page.url()).pathname)) {
        response.writeHead(404).end();
        return;
      }
      const data = await session.page.screenshot({ type: 'jpeg', quality: 55, timeout: 1500 });
      response.writeHead(200, { 'Content-Type': 'image/jpeg' }).end(data);
      return;
    }
    const data = request.method === 'GET' && operation === 'status' ? status(platform)
      : request.method === 'POST' && operation === 'command' ? await command(platform, await readCommand(request))
      : null;
    response.writeHead(data ? 200 : 405, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  } catch (error) {
    response.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: error.message.split('\n')[0] }));
  }
});

export async function startPanel(embedded) {
  desktop = embedded;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  origin = 'http://127.0.0.1:' + server.address().port;
  const urls = {
    instagram: origin + '/Esboco-Instagram.html#' + token,
    tiktok: origin + '/Esboco-TikTok.html#' + token,
  };
  return { urls, close: () => server.close() };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { urls } = await startPanel();
  console.log('Abra o link da rede que deseja usar e mantenha este terminal aberto.');
  console.log('Instagram   ' + urls.instagram);
  console.log('TikTok   ' + urls.tiktok);
  const open = urls[process.argv[2]];
  if (open && process.platform === 'win32') {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', open], error => {
      if (error) console.log('Abra o endereço da rede no navegador.');
    });
  }
}
