import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { _electron } from 'playwright';
import { startPanel } from './painel.mjs';

export async function launchDesktop(platform, { chromiumSandbox = true } = {}) {
  if (!['instagram', 'tiktok'].includes(platform)) throw new Error('Escolha Instagram ou TikTok.');

  const bundled = fileURLToPath(new URL('./electron/electron.exe', import.meta.url));
  const executablePath = process.env.SOCIAL_ELECTRON_PATH || (existsSync(bundled) ? bundled : undefined);
  let electron;
  const panel = await startPanel({
    async create(platform, marker) {
      if (!electron) throw new Error('Aguarde a abertura do navegador integrado.');
      const context = electron.context();
      try {
        await electron.evaluate((_module, options) =>
          globalThis.integratedBrowser.create(options.platform, options.marker), { platform, marker });
        for (let i = 0; i < 50; i += 1) {
          const page = context.pages().find(page => page.url() === marker);
          if (page) return page;
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        throw new Error('O navegador integrado não ficou disponível.');
      } catch (error) {
        await this.close();
        throw error;
      }
    },
    async close() {
      await electron?.evaluate(() => globalThis.integratedBrowser.close()).catch(() => {});
    },
  });

  try {
    const env = { ...process.env, SOCIAL_PANEL_URL: panel.urls[platform], PW_CHROMIUM_ATTACH_TO_OTHER: '1' };
    delete env.ELECTRON_RUN_AS_NODE;
    process.env.PW_CHROMIUM_ATTACH_TO_OTHER = '1';
    electron = await _electron.launch({
      args: [fileURLToPath(new URL('./desktop/main.cjs', import.meta.url))],
      executablePath,
      env,
      chromiumSandbox,
      timeout: 20000,
    });
    electron.once('close', panel.close);
    return { electron, urls: panel.urls };
  } catch (error) {
    panel.close();
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    await launchDesktop(process.argv[2] || 'instagram');
  } catch (error) {
    console.error('Falha ao abrir o painel integrado. ' + error.message);
    process.exitCode = 1;
  }
}
