export type ClipboardType = 'text' | 'image' | 'file';

export interface ClipboardItem {
  id: string;
  type: ClipboardType;
  content: string; // Text content or file path
  preview?: string; // Base64 preview for images
  createdAt: number;
  metadata?: {
    originalFormat?: string;
    size?: number; // File size in bytes
    dimensions?: { width: number; height: number }; // For images
    app?: string; // App it was copied from (if possible to detect)
  };
  isFavorite?: boolean;
}

export interface AppSettings {
  maxHistory: number; // Number of items
  fileSizeLimit: number; // Bytes, default 20MB
  storageLocation: string;
  theme: 'dark' | 'light' | 'system';
  autoClearDays: number; // 0 for never
}
