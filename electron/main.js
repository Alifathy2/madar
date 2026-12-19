const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const DB_FILE = () => path.join(app.getPath('userData'), 'erp-data.json');
const APP_FILE = () => path.join(app.getPath('userData'), 'app', 'index.html');

/* واجهة البرنامج: نسخة محدَّثة منزّلة، أو النسخة المدمجة */
function appEntry() {
  try {
    const f = APP_FILE();
    if (fs.existsSync(f) && fs.statSync(f).size > 20000) return f;
  } catch (e) { }
  return path.join(__dirname, 'index.html');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#f2f5fa',
    title: 'Madar ERP',
    autoHideMenuBar: true,
    show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false
    }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(appEntry());
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.key === 'F12') return;
  });
}

ipcMain.on('db-read', (e) => {
  try { e.returnValue = fs.readFileSync(DB_FILE(), 'utf8'); } catch (err) { e.returnValue = ''; }
});

ipcMain.on('db-write', (e, data) => {
  try {
    const tmp = DB_FILE() + '.tmp';
    fs.writeFileSync(tmp, String(data), 'utf8');
    fs.renameSync(tmp, DB_FILE());
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});

/* تنزيل تحديث: بيكتب واجهة البرنامج الجديدة بس — ملف البيانات erp-data.json مش بيتلمس */
ipcMain.on('app-write', (e, html) => {
  try {
    if (!html || String(html).length < 20000) { e.returnValue = false; return; }
    const dir = path.dirname(APP_FILE());
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, 'index.tmp.html');
    const bak = path.join(dir, 'index.prev.html');
    fs.writeFileSync(tmp, String(html), 'utf8');
    try { if (fs.existsSync(APP_FILE())) { fs.copyFileSync(APP_FILE(), bak); } } catch (err) { }
    fs.renameSync(tmp, APP_FILE());
    e.returnValue = true;
  } catch (err) { e.returnValue = false; }
});

ipcMain.on('app-restart', () => {
  app.relaunch();
  app.exit(0);
});

ipcMain.on('save-file', async (e, payload) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: payload.name });
    if (!canceled && filePath) fs.writeFileSync(filePath, String(payload.content), 'utf8');
  } catch (err) { }
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
