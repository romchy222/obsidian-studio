const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kairosDesktop', {
  isDesktop: true,
  getDataDir: () => ipcRenderer.invoke('kairos:getDataDir'),
  chooseDataDir: () => ipcRenderer.invoke('kairos:chooseDataDir'),
  loadState: () => ipcRenderer.invoke('kairos:loadState'),
  saveState: (state) => ipcRenderer.invoke('kairos:saveState', state),
  loadVaultFiles: () => ipcRenderer.invoke('kairos:loadVaultFiles'),
  saveVaultFile: (relPath, content) => ipcRenderer.invoke('kairos:saveVaultFile', relPath, content),
  deleteVaultFile: (relPath) => ipcRenderer.invoke('kairos:deleteVaultFile', relPath),
  notify: (title, body) => ipcRenderer.invoke('kairos:notify', title, body),
});
