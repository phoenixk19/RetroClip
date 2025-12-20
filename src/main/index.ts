import { app, shell, BrowserWindow, ipcMain, Tray, Menu, nativeImage } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { ClipboardService } from './services/ClipboardService'
import { StorageService } from './services/StorageService'
// import { ClipboardItem } from '../shared/types' // Unused
import fs from 'fs-extra'
import path from 'path'

// Initialize services (lazy load or straight init)
let storageService: StorageService;
let clipboardService: ClipboardService;
let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

function createWindow(): void {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
    return false;
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function createTray() {
  const iconPath = process.platform === 'linux' ? icon : icon; // Adjust if needed
  // Note: 'icon' imported handled by vite is string path
  const image = nativeImage.createFromPath(iconPath);
  tray = new Tray(image);
  
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show App', click: () => mainWindow?.show() },
    { type: 'separator' },
    { label: 'Clear History', click: () => {
      storageService.clearHistory();
      mainWindow?.webContents.send('clipboard:cleared');
    }},
    { type: 'separator' },
    { label: 'Quit', click: () => {
      app.isQuitting = true;
      app.quit();
    }}
  ]);

  tray.setToolTip('RetroClip Manager');
  tray.setContextMenu(contextMenu);
  
  tray.on('click', () => {
    mainWindow?.isVisible() ? mainWindow?.hide() : mainWindow?.show();
  });
}

// Global flag to handle quit vs minimize
declare global {
  namespace Electron {
    interface App {
      isQuitting?: boolean;
    }
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.electron')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Services Init
  storageService = new StorageService();
  clipboardService = new ClipboardService(async (item) => {
    // Intercept new items
    try {
      if (item.type === 'image' && item.content === 'IMAGE_DATA' && item.preview) {
        const matches = item.preview.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
            const buffer = Buffer.from(matches[2], 'base64');
            const tempFile = path.join(app.getPath('temp'), `clip-${item.id}.png`);
            await fs.writeFile(tempFile, buffer);
            const savedPath = await storageService.saveFile(tempFile);
            item.content = savedPath;
            fs.remove(tempFile).catch(console.error);
        }
      }
      
      storageService.saveItem(item);
      mainWindow?.webContents.send('clipboard:new-item', item);
    } catch (e) {
      console.error('Error handling new clipboard item:', e);
    }
  });

  clipboardService.startMonitoring();

  // IPC Handlers
  ipcMain.handle('db:get-history', () => storageService.getHistory());
  ipcMain.handle('db:clear', () => storageService.clearHistory());
  ipcMain.handle('db:delete-item', (_, id) => storageService.deleteItem(id));
  ipcMain.handle('db:get-settings', () => storageService.getSettings());
  ipcMain.handle('db:update-settings', (_, s) => {
    storageService.updateSettings(s);
    // Handle startup
    if (typeof s.autoLaunch === 'boolean') {
      const loginSettings = app.getLoginItemSettings();
      if (loginSettings.openAtLogin !== s.autoLaunch) {
        app.setLoginItemSettings({
          openAtLogin: s.autoLaunch,
          path: app.getPath('exe') // Optional, helps on some OS
        });
      }
    }
  });

  createWindow()
  createTray()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Do not quit on window closed, as we have tray
  if (process.platform !== 'darwin') {
     // app.quit() // Removed to allow tray
  }
})

// Ensure full quit handles monitoring stop
app.on('before-quit', () => {
  app.isQuitting = true;
  clipboardService.stopMonitoring();
});

