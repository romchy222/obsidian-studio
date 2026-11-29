const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

const DEFAULT_DATA_DIR = 'C:\\Kairos OS';
let dataDir = DEFAULT_DATA_DIR;

function getConfigPath() {
  return path.join(app.getPath('userData'), 'kairos-config.json');
}

function resolveDataDir() {
  try {
    const cfgPath = getConfigPath();
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg && typeof cfg.dataDir === 'string' && cfg.dataDir.trim()) {
        dataDir = cfg.dataDir.trim();
      }
    }
  } catch {
    // use default
  }
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(path.join(dataDir, '70 Знания'), { recursive: true });
    return dataDir;
  } catch {
    dataDir = path.join(app.getPath('documents'), 'Kairos OS');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(path.join(dataDir, '70 Знания'), { recursive: true });
    return dataDir;
  }
}

function saveConfigDir(dir) {
  try {
    fs.writeFileSync(getConfigPath(), JSON.stringify({ dataDir: dir }, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

function stateFilePath() {
  return path.join(dataDir, 'kairos-state.json');
}

function vaultRootDir() {
  const dir = path.join(dataDir, '70 Знания');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readVaultRecursive(rootDir, prefix = '') {
  const out = [];
  if (!fs.existsSync(rootDir)) return out;
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(rootDir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...readVaultRecursive(full, rel));
    } else if (entry.isFile()) {
      const lower = entry.name.toLowerCase();
      if (lower.endsWith('.md') || lower.endsWith('.canvas')) {
        const content = fs.readFileSync(full, 'utf8');
        const stat = fs.statSync(full);
        const idx = rel.lastIndexOf('/');
        const name = idx === -1 ? rel : rel.slice(idx + 1);
        const folder = idx === -1 ? '' : rel.slice(0, idx);
        const basename = name.replace(/\.(md|canvas)$/i, '');
        out.push({
          path: rel,
          name,
          basename,
          folder,
          type: lower.endsWith('.canvas') ? 'canvas' : 'md',
          content,
          updatedAt: stat.mtimeMs,
        });
      }
    }
  }
  return out;
}

function safeResolveVaultPath(relPath) {
  const root = path.resolve(vaultRootDir());
  const clean = String(relPath || '').replace(/^\/+/, '').replace(/\.\./g, '');
  const target = path.resolve(root, clean);
  if (!target.startsWith(root)) {
    throw new Error('Invalid vault path');
  }
  return target;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Kairos OS — Personal Growth Studio',
    backgroundColor: '#090c17',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  resolveDataDir();

  ipcMain.handle('kairos:getDataDir', () => dataDir);

  ipcMain.handle('kairos:chooseDataDir', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Выберите папку хранилища Kairos OS',
      defaultPath: dataDir,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    dataDir = res.filePaths[0];
    fs.mkdirSync(vaultRootDir(), { recursive: true });
    saveConfigDir(dataDir);
    return dataDir;
  });

  ipcMain.handle('kairos:loadState', () => {
    try {
      const p = stateFilePath();
      if (!fs.existsSync(p)) return null;
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      return null;
    }
  });

  ipcMain.handle('kairos:saveState', (_event, state) => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      const p = stateFilePath();
      const tmp = p + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, p);
      return true;
    } catch (err) {
      console.error('Failed to save Kairos state:', err);
      return false;
    }
  });

  ipcMain.handle('kairos:loadVaultFiles', () => {
    try {
      return readVaultRecursive(vaultRootDir());
    } catch {
      return [];
    }
  });

  ipcMain.handle('kairos:saveVaultFile', (_event, relPath, content) => {
    try {
      const full = safeResolveVaultPath(relPath);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, String(content ?? ''), 'utf8');
      return true;
    } catch (err) {
      console.error('Failed to save vault file:', err);
      return false;
    }
  });

  ipcMain.handle('kairos:deleteVaultFile', (_event, relPath) => {
    try {
      const full = safeResolveVaultPath(relPath);
      if (fs.existsSync(full)) fs.unlinkSync(full);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('kairos:notify', (_event, title, body) => {
    if (Notification.isSupported()) {
      new Notification({ title: String(title || 'Kairos OS'), body: String(body || '') }).show();
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
