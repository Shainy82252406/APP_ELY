const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("api", {
  openScript: () => ipcRenderer.invoke("open-script"),
  readDropped: (o) => ipcRenderer.invoke("read-dropped", o),
  savePdf: (o) => ipcRenderer.invoke("save-pdf", o),
  saveFile: (o) => ipcRenderer.invoke("save-file", o),
  showInFolder: (p) => ipcRenderer.invoke("show-in-folder", p),
  getSettings: () => ipcRenderer.invoke("get-settings"),
  setSettings: (s) => ipcRenderer.invoke("set-settings", s),
  translate: (o) => ipcRenderer.invoke("translate", o),
  cancel: () => ipcRenderer.invoke("cancel-translate"),
});
