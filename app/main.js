// Muse Windows版ラッパー 安全強化版（非公式・個人利用のみ）
// Fork of yorukaze-luru/muse-windows v1.2.1, hardened by ayusak82.
// 公式サイト https://muse.ai/ を単独ウィンドウで表示するだけの Electron ラッパー。
//
// Hardening vs. upstream:
// - Plugin system removed entirely: no plugins/ folder scanning, no spawning
//   of plugin executables, no unsigned zip download/extract, no Muse Link
//   catalog or legacy-install detection, no registry queries, no taskkill.
// - No child_process, no https download helpers, no IPC handlers at all.
// - Popup allowlist is strict: the auth/login URL-substring fallback from
//   upstream was removed. Only listed domain suffixes may open in-app.
// - Main-frame navigation is restricted to the same allowlist; other
//   http/https navigations are handed to the default browser instead.
// - Permission requests are denied by default, except microphone/media on
//   muse.ai itself (for voice input).
// - Auto-update now follows this fork's own GitHub Releases
//   (ayusak82/muse-windows), not the upstream author's releases.
// - DevTools menu entry removed.
const { app, BrowserWindow, Menu, dialog, shell, session } = require('electron');
const path = require('path');

const MUSE_URL = 'https://muse.ai/';

// Domains allowed to open inside the app (popups and main-frame navigation).
// Muse itself plus the identity providers used by its sign-in flow.
const ALLOWED_SUFFIXES = [
  'muse.ai',
  'meta.com',
  'meta.ai',
  'facebook.com',
  'fb.com',
  'instagram.com',
  'whatsapp.com',
  'google.com',
  'apple.com',
  'microsoftonline.com',
  'live.com',
];

function isAllowedUrl(url) {
  if (url === 'about:blank') return true;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  const host = parsed.hostname.toLowerCase();
  return ALLOWED_SUFFIXES.some((d) => host === d || host.endsWith('.' + d));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1000,
    minHeight: 640,
    title: 'Muse（非公式Windows版・安全強化版）',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#ffffff',
    show: false,
    autoHideMenuBar: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // No preload: nothing is injected into the page.
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedUrl(url)) return { action: 'allow' };
    if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Restrict main-frame navigation to the allowlist. Sign-in redirects to
  // listed identity providers still work; anything else opens externally.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isAllowedUrl(url)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.focus();
  });
  mainWindow.on('closed', () => { mainWindow = null; });

  let splashDone = false;
  mainWindow.webContents.once('did-finish-load', () => {
    if (splashDone) return;
    splashDone = true;
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.loadURL(MUSE_URL);
    }, 250);
  });
  mainWindow.loadFile(path.join(__dirname, 'assets', 'splash.html'));
  return mainWindow;
}

function buildMenu() {
  const template = [
    {
      label: '表示',
      submenu: [
        { role: 'reload', label: '再読み込み' },
        { role: 'forceReload', label: '強制的に再読み込み' },
        { type: 'separator' },
        { role: 'zoomIn', label: '拡大' },
        { role: 'zoomOut', label: '縮小' },
        { role: 'resetZoom', label: '実際のサイズ' },
      ],
    },
    {
      label: '移動',
      submenu: [
        {
          label: '戻る',
          accelerator: 'Alt+Left',
          click: () => { if (mainWindow && mainWindow.webContents.canGoBack()) mainWindow.webContents.goBack(); },
        },
        {
          label: '進む',
          accelerator: 'Alt+Right',
          click: () => { if (mainWindow && mainWindow.webContents.canGoForward()) mainWindow.webContents.goForward(); },
        },
        { type: 'separator' },
        {
          label: 'Muse ホームを開く',
          click: () => { if (mainWindow) mainWindow.loadURL(MUSE_URL); },
        },
      ],
    },
    {
      label: 'ヘルプ',
      submenu: [
        {
          label: 'このアプリについて',
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: 'このアプリについて',
              message: 'Muse Windows版ラッパー（非公式・安全強化版） v' + app.getVersion(),
              detail: '公式サイト muse.ai を単独ウィンドウで表示するだけのラッパーです。\n'
                + '公式アプリではありません。\n'
                + 'ログインは公式ページ上で行います。プラグイン機能はありません。',
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Deny web permission requests by default. Only media (microphone) from
// muse.ai itself is allowed, for voice input.
function setupPermissions() {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    try {
      const url = webContents.getURL() || '';
      if (permission === 'media' && url.startsWith('https://muse.ai')) {
        callback(true);
        return;
      }
    } catch {}
    callback(false);
  });
}

// Auto-update: follows THIS fork's GitHub Releases (ayusak82/muse-windows),
// configured via the publish block in package.json / app-update.yml.
// Failures are ignored so startup continues offline.
function setupAutoUpdate() {
  if (!app.isPackaged) return;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.autoDownload = true;
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  } catch {}
}

app.whenReady().then(() => {
  setupPermissions();
  buildMenu();
  createWindow();
  setupAutoUpdate();
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
