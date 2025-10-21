// 型定義
export type Id = string; // nanoid

export interface UrlItem {
  id: Id;
  url: string;            // normalized absolute URL
  title?: string;         // optional, fallback = hostname
  tags?: string[];        // optional
  note?: string;          // optional
  createdAt: number;      // epoch ms
  updatedAt: number;      // epoch ms
  lastLaunchedAt?: number;
  launchCount?: number;   // usage metrics (local only)
}

export interface Settings {
  sortMode: 'mru' | 'alpha' | 'createdAt';
  openWindow: {
    width: number;        // default 1000
    height: number;       // default 700
    focused: boolean;     // true
    incognito: boolean;   // false
    type: 'popup' | 'normal'; // default 'popup'
  };
  listWindow: {
    width: number;        // default 560
    height: number;       // default 600
    center: boolean;      // center on current display
  };
  allowDuplicates: boolean; // default true
}

export interface DB {
  version: number;        // schema migration用
  items: Record<Id, UrlItem>;
  order: Id[];            // stable ordering reference
  settings: Settings;
}

// デフォルト設定
export const DEFAULT_SETTINGS: Settings = {
  sortMode: 'mru',
  openWindow: {
    width: 1000,
    height: 700,
    focused: true,
    incognito: false,
    type: 'popup'
  },
  listWindow: {
    width: 560,
    height: 600,
    center: true
  },
  allowDuplicates: true
};

// メッセージ型定義
export type MessageType =
  | 'GET_ITEMS'
  | 'SEARCH_ITEMS'
  | 'LAUNCH_ITEM'
  | 'UPSERT_ITEM'
  | 'REMOVE_ITEM'
  | 'GET_SETTINGS'
  | 'PATCH_SETTINGS'
  | 'EXPORT_DB'
  | 'IMPORT_DB'
  | 'CLOSE_SELF';

export interface Message {
  type: MessageType;
  payload?: any;
}

export interface MessageResponse {
  success: boolean;
  data?: any;
  error?: string;
}
