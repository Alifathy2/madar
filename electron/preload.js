const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ZakaNative', {
  read: () => ipcRenderer.sendSync('db-read'),
  write: (s) => ipcRenderer.sendSync('db-write', s),
  saveFile: (name, content) => ipcRenderer.send('save-file', { name: name, content: content }),
  writeApp: (html) => ipcRenderer.sendSync('app-write', html),
  restartApp: () => ipcRenderer.send('app-restart')
});
