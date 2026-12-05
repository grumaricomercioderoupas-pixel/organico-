const { app, BrowserWindow, WebContentsView, ipcMain } = require('electron');
const { join } = require('node:path');

// Playwright waits on this hook when started with a bundled Electron executable.
globalThis.__playwright_run = () => app.whenReady();

const panelUrl = new URL(process.env.SOCIAL_PANEL_URL);
if (panelUrl.protocol !== 'http:' || panelUrl.hostname !== '127.0.0.1') {
  throw new Error('Endereço do painel inválido.');
}

app.setName('Social Agent AI');
app.setPath('userData', join(app.getPath('appData'), 'Social Agent AI'));
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(openWindow);
}

let window;
let guest;
let bounds;
let guestPlatform;

function openWindow() {
  window = new BrowserWindow({
    title: 'Social Agent AI',
    width: 1320,
    height: 880,
    minWidth: 780,
    minHeight: 570,
    backgroundColor: '#161612',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.on('closed', () => {
    closeGuest();
    window = undefined;
  });
  window.loadURL(panelUrl.href);
}

function closeGuest() {
  if (!guest) return;
  const closing = guest;
  guest = undefined;
  guestPlatform = undefined;
  if (window && !window.isDestroyed()) window.contentView.removeChildView(closing);
  if (!closing.webContents.isDestroyed()) closing.webContents.close({ waitForBeforeUnload: false });
}

function sizeGuest() {
  if (!bounds || !guest || !window || window.isDestroyed()) return;
  const [maxWidth, maxHeight] = window.getContentSize();
  const x = Math.min(maxWidth, Math.max(0, Math.ceil(bounds.x)));
  const y = Math.min(maxHeight, Math.max(0, Math.ceil(bounds.y)));
  const width = Math.max(0, Math.min(maxWidth - x, Math.floor(bounds.x + bounds.width) - x));
  const height = Math.max(0, Math.min(maxHeight - y, Math.floor(bounds.y + bounds.height) - y));
  guest.setVisible(width > 0 && height > 0);
  if (!width || !height) return;
  guest.setBounds({ x, y, width, height });
  if (guestPlatform === 'instagram') {
    const zoom = Math.max(0.45, Math.min(0.85, width / 440, height / 640));
    if (Math.abs(guest.webContents.getZoomFactor() - zoom) > 0.01) guest.webContents.setZoomFactor(zoom);
  }
}

ipcMain.on('painel:limites', (event, rectangle) => {
  if (window?.isDestroyed() !== false || event.sender !== window.webContents) return;
  if (!rectangle || !['x', 'y', 'width', 'height'].every(key => Number.isFinite(rectangle[key]))) return;
  bounds = rectangle;
  sizeGuest();
});

function allowedNavigation(url, platform) {
  try {
    const destination = new URL(url);
    const domain = platform === 'instagram' ? 'instagram.com' : 'tiktok.com';
    return destination.protocol === 'https:' && !destination.username && !destination.password &&
      (destination.hostname === domain || destination.hostname.endsWith('.' + domain));
  } catch {
    return false;
  }
}

globalThis.integratedBrowser = {
  async create(platform, marker) {
    if (!window || window.isDestroyed() || guest || !['instagram', 'tiktok'].includes(platform)) {
      throw new Error('O quadro do navegador está indisponível.');
    }
    const waiting = new URL(marker);
    if (waiting.origin !== panelUrl.origin || waiting.pathname !== '/quadro') {
      throw new Error('Endereço inicial do quadro inválido.');
    }

    const current = new WebContentsView({
      webPreferences: {
        partition: 'persist:social-' + platform,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    guest = current;
    guestPlatform = platform;
    const contents = current.webContents;
    contents.session.setPermissionRequestHandler((_contents, _permission, done) => done(false));
    contents.session.setPermissionCheckHandler(() => false);
    const blockOutside = (event, url) => {
      if (event.isMainFrame !== false && !allowedNavigation(event.url ?? url, platform)) event.preventDefault();
    };
    contents.on('did-finish-load', sizeGuest);
    contents.on('will-navigate', blockOutside);
    contents.on('will-redirect', blockOutside);
    contents.setWindowOpenHandler(({ url }) => {
      if (allowedNavigation(url, platform) && !contents.isDestroyed()) {
        contents.loadURL(url).catch(() => {});
      }
      return { action: 'deny' };
    });

    current.setVisible(false);
    window.contentView.addChildView(current);
    sizeGuest();
    try {
      await contents.loadURL(marker);
    } catch (error) {
      closeGuest();
      throw error;
    }
  },
  close: closeGuest,
};

app.on('window-all-closed', () => app.quit());
