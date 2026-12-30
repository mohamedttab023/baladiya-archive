const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { ArchiveDatabase } = require('./database');

let mainWindow = null;
let archiveDb = null;

function getDbPath() {
  const userDataDir = app.getPath('userData');
  return path.join(userDataDir, 'data', 'baladiya-archive.sqlite');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'أرشيف البلدية — نظام إدارة الأرشيف البلدي',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#f3f6f4',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.setMenuBarVisibility(false);

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function wrap(handler) {
  return async (_event, ...args) => {
    try {
      const data = await handler(...args);
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: err?.message || 'حدث خطأ غير متوقع' };
    }
  };
}

function registerIpc() {
  ipcMain.handle('archive:bootstrap', wrap(() => archiveDb.getBootstrap()));
  ipcMain.handle('archive:saveSettings', wrap((payload) => archiveDb.saveSettings(payload)));

  ipcMain.handle('archive:createDepartment', wrap((data) => archiveDb.createDepartment(data)));
  ipcMain.handle('archive:updateDepartment', wrap((id, data) => archiveDb.updateDepartment(id, data)));
  ipcMain.handle('archive:deleteDepartment', wrap((id) => archiveDb.deleteDepartment(id)));

  ipcMain.handle('archive:createTab', wrap((data) => archiveDb.createTab(data)));
  ipcMain.handle('archive:updateTab', wrap((id, data) => archiveDb.updateTab(id, data)));
  ipcMain.handle('archive:deleteTab', wrap((id) => archiveDb.deleteTab(id)));
  ipcMain.handle('archive:reorderTabs', wrap((departmentId, orderedIds) => archiveDb.reorderTabs(departmentId, orderedIds)));

  ipcMain.handle('archive:createShelf', wrap((data) => archiveDb.createShelf(data)));
  ipcMain.handle('archive:updateShelf', wrap((id, data) => archiveDb.updateShelf(id, data)));
  ipcMain.handle('archive:deleteShelf', wrap((id) => archiveDb.deleteShelf(id)));

  ipcMain.handle('archive:createBox', wrap((data) => archiveDb.createBox(data)));
  ipcMain.handle('archive:updateBox', wrap((id, data) => archiveDb.updateBox(id, data)));
  ipcMain.handle('archive:deleteBox', wrap((id) => archiveDb.deleteBox(id)));

  ipcMain.handle('archive:createFile', wrap((data) => archiveDb.createFile(data)));
  ipcMain.handle('archive:updateFile', wrap((id, data) => archiveDb.updateFile(id, data)));
  ipcMain.handle('archive:deleteFile', wrap((id) => archiveDb.deleteFile(id)));
  ipcMain.handle('archive:bulkImportFiles', wrap((payload) => archiveDb.bulkImportFiles(payload)));

  ipcMain.handle('archive:backupDatabase', wrap(async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ نسخة احتياطية من قاعدة البيانات',
      defaultPath: `baladiya-archive-backup-${stamp}.sqlite`,
      filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
    });
    if (canceled || !filePath) return { canceled: true };
    return archiveDb.exportToFile(filePath);
  }));

  ipcMain.handle('archive:restoreDatabase', wrap(async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'استعادة نسخة احتياطية لقاعدة البيانات',
      properties: ['openFile'],
      filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
    });
    if (canceled || !filePaths || !filePaths.length) return { canceled: true };
    const state = archiveDb.importFromFile(filePaths[0]);
    return { restoredFrom: filePaths[0], state };
  }));

  ipcMain.handle('archive:revealDatabaseFolder', wrap(() => {
    const dbPath = getDbPath();
    if (fs.existsSync(dbPath)) {
      shell.showItemInFolder(dbPath);
    } else {
      shell.openPath(path.dirname(dbPath));
    }
    return { path: dbPath };
  }));

  ipcMain.handle('archive:exportCsv', wrap(async (filename, csvContent) => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'تصدير السجل إلى Excel (CSV)',
      defaultPath: filename || 'archive-export.csv',
      filters: [{ name: 'CSV UTF-8 (Excel)', extensions: ['csv'] }]
    });
    if (canceled || !filePath) return { canceled: true };
    // Prepend UTF-8 BOM so Microsoft Excel displays Arabic characters properly
    fs.writeFileSync(filePath, '\uFEFF' + csvContent, 'utf8');
    return { filePath };
  }));

  ipcMain.handle('archive:printPage', wrap(() => {
    if (mainWindow) {
      mainWindow.webContents.print({ silent: false, printBackground: true });
    }
    return true;
  }));
}

app.whenReady().then(async () => {
  archiveDb = new ArchiveDatabase(getDbPath());
  await archiveDb.init();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (archiveDb) {
    try {
      archiveDb.persist();
    } catch {
      // ignore on exit
    }
  }
  if (process.platform !== 'darwin') app.quit();
});
