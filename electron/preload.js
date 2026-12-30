const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('archiveAPI', {
  isDesktop: true,
  bootstrap: () => ipcRenderer.invoke('archive:bootstrap'),
  saveSettings: (payload) => ipcRenderer.invoke('archive:saveSettings', payload),

  createDepartment: (data) => ipcRenderer.invoke('archive:createDepartment', data),
  updateDepartment: (id, data) => ipcRenderer.invoke('archive:updateDepartment', id, data),
  deleteDepartment: (id) => ipcRenderer.invoke('archive:deleteDepartment', id),

  createTab: (data) => ipcRenderer.invoke('archive:createTab', data),
  updateTab: (id, data) => ipcRenderer.invoke('archive:updateTab', id, data),
  deleteTab: (id) => ipcRenderer.invoke('archive:deleteTab', id),
  reorderTabs: (departmentId, orderedIds) => ipcRenderer.invoke('archive:reorderTabs', departmentId, orderedIds),

  createShelf: (data) => ipcRenderer.invoke('archive:createShelf', data),
  updateShelf: (id, data) => ipcRenderer.invoke('archive:updateShelf', id, data),
  deleteShelf: (id) => ipcRenderer.invoke('archive:deleteShelf', id),

  createBox: (data) => ipcRenderer.invoke('archive:createBox', data),
  updateBox: (id, data) => ipcRenderer.invoke('archive:updateBox', id, data),
  deleteBox: (id) => ipcRenderer.invoke('archive:deleteBox', id),

  createFile: (data) => ipcRenderer.invoke('archive:createFile', data),
  updateFile: (id, data) => ipcRenderer.invoke('archive:updateFile', id, data),
  deleteFile: (id) => ipcRenderer.invoke('archive:deleteFile', id),
  bulkImportFiles: (payload) => ipcRenderer.invoke('archive:bulkImportFiles', payload),

  backupDatabase: () => ipcRenderer.invoke('archive:backupDatabase'),
  restoreDatabase: () => ipcRenderer.invoke('archive:restoreDatabase'),
  revealDatabaseFolder: () => ipcRenderer.invoke('archive:revealDatabaseFolder'),
  exportCsv: (filename, csvContent) => ipcRenderer.invoke('archive:exportCsv', filename, csvContent),
  printPage: () => ipcRenderer.invoke('archive:printPage')
});
