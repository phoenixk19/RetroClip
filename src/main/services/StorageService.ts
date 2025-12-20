import Store from 'electron-store';
import fs from 'fs-extra';
import path from 'path';
import { app } from 'electron';
import { ClipboardItem, AppSettings } from '../../shared/types';
import { v4 as uuidv4 } from 'uuid';

interface DataStore {
  history: ClipboardItem[];
  settings: AppSettings;
}

export class StorageService {
  private store: Store<DataStore>;
  private storagePath: string;

  constructor() {
    this.store = new Store<DataStore>({
      defaults: {
        history: [],
        settings: {
          maxHistory: 50,
          fileSizeLimit: 20 * 1024 * 1024, // 20MB
          storageLocation: path.join(app.getPath('userData'), 'storage'),
          theme: 'dark',
          autoClearDays: 0
        }
      }
    });

    this.storagePath = this.store.get('settings.storageLocation');
    fs.ensureDirSync(this.storagePath);
  }

  getSettings(): AppSettings {
    return this.store.get('settings');
  }

  updateSettings(settings: Partial<AppSettings>) {
    const current = this.getSettings();
    this.store.set('settings', { ...current, ...settings });
    
    // Update local path if changed
    if (settings.storageLocation && settings.storageLocation !== this.storagePath) {
      this.storagePath = settings.storageLocation;
      fs.ensureDirSync(this.storagePath);
      // TODO: Move existing files? For now just start using new path
    }
  }

  getHistory(): ClipboardItem[] {
    return this.store.get('history');
  }

  saveItem(item: ClipboardItem): void {
    const history = this.store.get('history');
    const settings = this.store.get('settings');

    // Remove duplicates (by content if text, hard for files)
    // For text, check if most recent item is same
    if (history.length > 0) {
      const last = history[0];
      if (last.type === item.type && last.content === item.content) {
        // Update timestamp instead of adding new
        last.createdAt = Date.now();
        this.store.set('history', history);
        return;
      }
    }

    // Add new item to start
    history.unshift(item);

    // Limit history size
    if (history.length > settings.maxHistory) {
      const removed = history.splice(settings.maxHistory);
      // Clean up files for removed items
      removed.forEach(i => {
        if (i.type !== 'text') {
           // We might want to keep files if they are starred? 
           // For now just delete non-text files that fall off history
           this.deleteFile(i.content);
        }
      });
    }

    this.store.set('history', history);
  }

  // Handle file storage
  async saveFile(sourcePath: string): Promise<string> {
    const settings = this.getSettings();
    const stats = await fs.stat(sourcePath);
    
    if (stats.size > settings.fileSizeLimit) {
      return sourcePath; // Store reference only
    }

    const ext = path.extname(sourcePath);
    const fileName = `${uuidv4()}${ext}`;
    const destPath = path.join(this.storagePath, fileName);
    
    await fs.copy(sourcePath, destPath);
    return destPath;
  }

  deleteItem(id: string) {
    const history = this.store.get('history');
    const index = history.findIndex(i => i.id === id);
    if (index !== -1) {
      const item = history[index];
      if (item.type !== 'text') {
        this.deleteFile(item.content);
      }
      history.splice(index, 1);
      this.store.set('history', history);
    }
  }

  clearHistory() {
    const history = this.store.get('history');
    // Delete all files
    history.forEach(i => {
      if (i.type !== 'text') {
        this.deleteFile(i.content);
      }
    });
    this.store.set('history', []);
  }

  private deleteFile(filePath: string) {
    // Only delete if it is in our storage path
    if (filePath.startsWith(this.storagePath)) {
      fs.remove(filePath).catch(err => console.error('Failed to delete file', err));
    }
  }
}
