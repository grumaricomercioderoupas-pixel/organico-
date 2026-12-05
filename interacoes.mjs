export const networks = {
  instagram: {
    origin: 'https://www.instagram.com',
    login: '/accounts/login/',
    post: /^\/(?:p|reel)\/[\w-]+\/?$/,
    profile: /^\/[\w.]+\/?$/,
    editor: 'textarea',
  },
  tiktok: {
    origin: 'https://www.tiktok.com',
    login: '/tiktokstudio',
    studio: '/tiktokstudio',
    post: /^\/@[\w.]+\/video\/\d+\/?$/,
    profile: /^\/@[\w.]+\/?$/,
    editor: '[contenteditable="true"]',
  },
};

const interactionLabels = {
  curtir: /^curtir$|^like$/i,
  seguir: /^seguir$|^follow$/i,
  confirmar: /^deixar de seguir$|^unfollow$/i,
  publicar: /^publicar$|^post$|^enviar$/i,
};

const reflectedLabels = {
  curtir: /^descurtir$|^unlike$|^remover curtida$/i,
  seguir: /^seguindo$|^following$|^solicitado$|^requested$/i,
};

function visibleButton(page, label) {
  const buttons = page.getByRole('button', { name: label })
    .or(page.locator('button,[role="button"]').filter({ has: page.getByLabel(label) }));
  return buttons.filter({ visible: true });
}

export async function interact(page, network, action, comment, account) {
  const content = page.locator('main, [role="main"]').filter({ visible: true });
  await content.first().waitFor({ state: 'visible' });
  if (await content.count() !== 1) throw new Error('Área principal da página ausente ou ambígua.');

  if (action === 'comentar') {
    const editor = content.locator(network.editor).filter({ visible: true });
    await editor.first().waitFor({ state: 'visible' });
    if (await editor.count() !== 1) throw new Error('Campo de comentário ausente ou ambíguo.');
    const publish = visibleButton(content, interactionLabels.publicar);
    const posted = content.getByText(comment, { exact: true }).filter({ visible: true });
    const previous = await posted.count();
    await editor.fill(comment);
    if (await publish.count() !== 1) throw new Error('Botão de publicação ausente ou ambíguo.');
    await publish.click();
    if (!account) return 'sent';

    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      if (await posted.count() > previous) {
        for (const item of await posted.all()) {
          const ownerVerified = await item.evaluate((element, expectedPath) => {
            const path = link => new URL(link.href).pathname.replace(/\/$/, '').toLowerCase();
            const row = element.closest('li, [role="listitem"], [data-e2e="comment-item"]');
            return Boolean(row && [...row.querySelectorAll('a[href]')].some(link => path(link) === expectedPath));
          }, profilePath(network, account).toLowerCase());
          if (ownerVerified) return 'confirmed';
        }
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    return 'sent';
  }

  const unfollow = action === 'deixar-de-seguir';
  const before = unfollow ? reflectedLabels.seguir : interactionLabels[action];
  const after = unfollow ? interactionLabels.seguir : reflectedLabels[action];
  const control = visibleButton(content, before);
  const result = visibleButton(content, after);
  await control.or(result).first().waitFor({ state: 'visible' });
  const [controlCount, resultCount] = await Promise.all([control.count(), result.count()]);
  if (controlCount === 0 && resultCount === 1) return 'unchanged';
  if (controlCount !== 1 || resultCount !== 0) throw new Error('Controle ausente ou ambíguo na página aberta.');
  await control.click();

  if (unfollow && await result.count() === 0) {
    const confirm = visibleButton(page.getByRole('dialog'), interactionLabels.confirmar);
    try {
      await confirm.waitFor({ state: 'visible', timeout: 2000 });
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error;
    }
    if (await confirm.count() === 1) await confirm.click();
  }
  await result.waitFor({ state: 'visible', timeout: 5000 });
  return 'confirmed';
}

export function profilePath(network, handle) {
  return (network === networks.tiktok ? '/@' : '/') + handle;
}

export function assertDestination(page, destination) {
  const active = new URL(page.url());
  const normalizedPath = url => url.pathname.replace(/\/$/, '');
  if (active.origin !== destination.origin || normalizedPath(active) !== normalizedPath(destination)) {
    throw new Error('A página aberta diverge do destino informado.');
  }
}
