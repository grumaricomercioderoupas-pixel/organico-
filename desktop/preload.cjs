const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('socialDesktop', {
  resizeBrowser: rectangle => ipcRenderer.send('painel:limites', rectangle),
});
