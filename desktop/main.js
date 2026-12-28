const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const registerHandlers = require('../backend/ipc/handlers');

app.whenReady().then(() => {
  registerHandlers();
  const win = new BrowserWindow({ width: 1280, height: 800, backgroundColor: '#1b2028',
    autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile(path.join(__dirname, '../frontend/index.html'));
  // Fires when the page has unsaved changes and the window is closing.
  win.webContents.on('will-prevent-unload', event => {
    const choice = dialog.showMessageBoxSync(win, { type: 'question', message: 'Close without saving your changes?',
      buttons: ['Keep editing', 'Close without saving'], defaultId: 0, cancelId: 0 });
    if (choice === 1) event.preventDefault();
  });
});
app.on('window-all-closed', () => app.quit());
