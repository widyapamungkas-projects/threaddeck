const { app, BaseWindow, WebContentsView, ipcMain, shell, session } = require('electron');
const fs = require('fs');
const path = require('path');

// Remove the "Electron/x" and app-name tokens from the User-Agent so pages see a regular Chrome
app.userAgentFallback = app.userAgentFallback
  .replace(/\s*Electron\/\S+/, '')
  .replace(new RegExp(`\\s*${app.getName()}\\/\\S+`), '');

// Portable mode: keep all data (config + login sessions) next to the .exe
// PORTABLE_EXECUTABLE_DIR is set automatically by electron-builder's portable target
if (process.env.PORTABLE_EXECUTABLE_DIR) {
  app.setPath('userData', path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'ThreadsDeckData'));
}

const TOP_H = 40;                       // global bar (add account, zoom, language)
const COLUMN_HEAD_H = 36;               // per-column navigation bar
const TOOLBAR_H = TOP_H + COLUMN_HEAD_H;
const GAP = 6;                          // divider width between columns (px)
const DIVIDER_COLOR = '#3b3b3b';
const HOME = 'https://www.threads.com/';
const ALLOWED_HOSTS = /(^|\.)(threads\.com|threads\.net|instagram\.com|facebook\.com|meta\.com)$/;
const cfgPath = path.join(app.getPath('userData'), 'config.json');

let cfg;
let win;
let toolbar;
let colRects = [];
const columns = new Map();   // id -> WebContentsView (insertion order = column order)
const navState = new Map();  // id -> { back, fwd, loading }

// ---------- config ----------
function loadCfg() {
  try {
    return { accounts: [], zoom: 1, lang: null, ...JSON.parse(fs.readFileSync(cfgPath, 'utf8')) };
  } catch {
    return {
      accounts: [
        { id: 'acc-1', name: '' },
        { id: 'acc-2', name: '' },
      ],
      zoom: 1,
      lang: null,
    };
  }
}
function saveCfg() {
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
}

// ---------- state shared with the toolbar ----------
function fullState() {
  return {
    accounts: cfg.accounts,
    zoom: cfg.zoom,
    lang: cfg.lang,
    cols: colRects,
    nav: Object.fromEntries(navState),
  };
}
function pushState() {
  if (toolbar && !toolbar.webContents.isDestroyed()) {
    toolbar.webContents.send('state', fullState());
  }
}

// ---------- navigation helpers ----------
const hist = (wc) => wc.navigationHistory;
const canBack = (wc) => (hist(wc) ? hist(wc).canGoBack() : wc.canGoBack());
const canFwd = (wc) => (hist(wc) ? hist(wc).canGoForward() : wc.canGoForward());
const goBack = (wc) => (hist(wc) ? hist(wc).goBack() : wc.goBack());
const goFwd = (wc) => (hist(wc) ? hist(wc).goForward() : wc.goForward());

function setNav(id, patch) {
  const view = columns.get(id);
  if (!view || view.webContents.isDestroyed()) return;
  const wc = view.webContents;
  navState.set(id, {
    ...(navState.get(id) || { loading: false }),
    back: canBack(wc),
    fwd: canFwd(wc),
    ...patch,
  });
  pushState();
}

// ---------- columns ----------
function createColumn(acc) {
  const view = new WebContentsView({
    webPreferences: { partition: `persist:${acc.id}` }, // separate cookies + storage per account
  });
  win.contentView.addChildView(view);
  const wc = view.webContents;

  // Meta links stay in this column, everything else opens in the default browser
  wc.setWindowOpenHandler(({ url }) => {
    try {
      const u = new URL(url);
      if (ALLOWED_HOSTS.test(u.hostname)) wc.loadURL(url);
      else if (u.protocol === 'http:' || u.protocol === 'https:') shell.openExternal(url);
    } catch {}
    return { action: 'deny' };
  });

  wc.on('dom-ready', () => wc.setZoomFactor(cfg.zoom));
  wc.on('did-navigate', () => setNav(acc.id, {}));
  wc.on('did-navigate-in-page', () => setNav(acc.id, {}));
  wc.on('did-start-loading', () => setNav(acc.id, { loading: true }));
  wc.on('did-stop-loading', () => setNav(acc.id, { loading: false }));

  columns.set(acc.id, view);
  setNav(acc.id, { loading: true });
  wc.loadURL(HOME);
}

function layout() {
  const { width, height } = win.getContentBounds();
  toolbar.setBounds({ x: 0, y: 0, width, height: TOOLBAR_H });
  colRects = [];
  const n = columns.size;
  if (n) {
    const w = Math.floor((width - GAP * (n - 1)) / n);
    let i = 0;
    for (const [id, v] of columns) {
      const x = i * (w + GAP);
      const cw = i === n - 1 ? width - x : w;
      v.setBounds({ x, y: TOOLBAR_H, width: cw, height: Math.max(0, height - TOOLBAR_H) });
      colRects.push({ id, x, width: cw });
      i++;
    }
  }
  pushState();
}

// ---------- IPC (only accepted from the toolbar) ----------
function handle(channel, fn) {
  ipcMain.handle(channel, (e, ...args) => {
    if (!toolbar || e.sender !== toolbar.webContents) return undefined;
    return fn(...args);
  });
}

handle('state', () => fullState());

handle('add', (name) => {
  const acc = { id: `acc-${Date.now()}`, name: String(name || '').trim().slice(0, 40) };
  cfg.accounts.push(acc);
  saveCfg();
  createColumn(acc);
  layout();
});

handle('remove', async (id) => {
  const view = columns.get(id);
  if (view) {
    win.contentView.removeChildView(view);
    view.webContents.close();
    columns.delete(id);
  }
  navState.delete(id);
  cfg.accounts = cfg.accounts.filter((a) => a.id !== id);
  saveCfg();
  try {
    await session.fromPartition(`persist:${id}`).clearStorageData();
  } catch {}
  layout();
});

handle('rename', (id, name) => {
  const acc = cfg.accounts.find((a) => a.id === id);
  if (!acc) return;
  acc.name = String(name || '').trim().slice(0, 40);
  saveCfg();
  pushState();
});

handle('nav', (id, action) => {
  const view = columns.get(id);
  if (!view || view.webContents.isDestroyed()) return;
  const wc = view.webContents;
  switch (action) {
    case 'back': if (canBack(wc)) goBack(wc); break;
    case 'forward': if (canFwd(wc)) goFwd(wc); break;
    case 'home': wc.loadURL(HOME); break;
    case 'reload': wc.reload(); break;
    case 'top':
      wc.executeJavaScript(
        "(document.scrollingElement || document.documentElement).scrollTo({ top: 0, behavior: 'smooth' })"
      ).catch(() => {});
      break;
  }
});

handle('zoom', (z) => {
  cfg.zoom = Math.min(1.5, Math.max(0.5, Math.round(Number(z) * 100) / 100));
  saveCfg();
  for (const v of columns.values()) v.webContents.setZoomFactor(cfg.zoom);
  pushState();
});

handle('lang', (code) => {
  if (code !== 'id' && code !== 'en') return;
  cfg.lang = code;
  saveCfg();
  pushState();
});

// ---------- bootstrap ----------
app.whenReady().then(() => {
  cfg = loadCfg();
  if (cfg.lang !== 'id' && cfg.lang !== 'en') {
    cfg.lang = app.getLocale().toLowerCase().startsWith('id') ? 'id' : 'en';
  }

  win = new BaseWindow({
    width: cfg.bounds?.width || 1400,
    height: cfg.bounds?.height || 900,
    x: cfg.bounds?.x,
    y: cfg.bounds?.y,
    title: 'Threads Deck',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: DIVIDER_COLOR,
  });

  toolbar = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  try { toolbar.setBackgroundColor('#101010'); } catch {}
  win.contentView.addChildView(toolbar);
  toolbar.webContents.loadFile(path.join(__dirname, 'toolbar.html'));

  cfg.accounts.forEach(createColumn);
  layout();

  win.on('resize', layout);
  win.on('close', () => {
    cfg.bounds = win.getBounds();
    saveCfg();
  });
  win.on('closed', () => app.quit());
});

app.on('window-all-closed', () => app.quit());
