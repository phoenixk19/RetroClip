import { clipboard } from 'electron';
import { v4 as uuidv4 } from 'uuid';
import { ClipboardItem } from '../../shared/types';

export class ClipboardService {
  private lastText: string = '';
  private lastImageHash: string = ''; // Simple check
  private interval: NodeJS.Timeout | null = null;
  private onNewItem: (item: ClipboardItem) => void;

  constructor(onNewItem: (item: ClipboardItem) => void) {
    this.onNewItem = onNewItem;
  }

  startMonitoring() {
    this.checkClipboard();
    this.interval = setInterval(() => this.checkClipboard(), 1000);
  }

  stopMonitoring() {
    if (this.interval) clearInterval(this.interval);
  }

  private async checkClipboard() {
    // Check Formats
    // const formats = clipboard.availableFormats();
    
    // 1. Check Text
    const text = clipboard.readText();
    if (text && text !== this.lastText) {
      this.lastText = text;
      this.onNewItem({
        id: uuidv4(),
        type: 'text',
        content: text,
        createdAt: Date.now()
      });
      return;
    }

    // 2. Check Image
    const image = clipboard.readImage();
    if (!image.isEmpty()) {
      const dataUrl = image.toDataURL();
      const hash = dataUrl.slice(0, 50) + dataUrl.slice(-50); // Simple hash proxy
      if (hash !== this.lastImageHash) {
        this.lastImageHash = hash;
        
        this.onNewItem({
          id: uuidv4(),
          type: 'image',
          content: 'IMAGE_DATA',
          preview: dataUrl,
          createdAt: Date.now(),
          metadata: {
             dimensions: image.getSize()
          }
        });
        return;
      }
    }
  }
}
