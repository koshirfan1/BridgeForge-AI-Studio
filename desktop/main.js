const { app, BrowserWindow } = require('electron');
const path = require('path');
const registerHandlers = require('../backend/ipc/handlers');

app.whenReady().then(() => {
  registerHandlers();
  const win = new BrowserWindow({ width: 1280, height: 800, backgroundColor: '#1b2028',
    autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile(path.join(__dirname, '../frontend/index.html'));
});
app.on('window-all-closed', () => app.quit());
