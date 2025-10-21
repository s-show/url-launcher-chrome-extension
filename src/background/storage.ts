import { nanoid } from 'nanoid';
import type { DB, UrlItem, Settings, Id } from './types';
import { DEFAULT_SETTINGS } from './types';

const STORAGE_KEY = 'url_launcher_db';
const CURRENT_VERSION = 1;

// 初期DBの作成
function createInitialDB(): DB {
  return {
    version: CURRENT_VERSION,
    items: {},
    order: [],
    settings: DEFAULT_SETTINGS
  };
}

// DBの取得
export async function getDB(): Promise<DB> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  if (!result[STORAGE_KEY]) {
    const initialDB = createInitialDB();
    await chrome.storage.local.set({ [STORAGE_KEY]: initialDB });
    return initialDB;
  }
  return result[STORAGE_KEY] as DB;
}

// DBの保存
async function saveDB(db: DB): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: db });
}

// アイテムの取得
export async function getItems(): Promise<UrlItem[]> {
  const db = await getDB();
  return db.order.map(id => db.items[id]).filter(Boolean);
}

// アイテムの追加/更新
export async function upsertItem(item: Partial<UrlItem> & { url: string }): Promise<UrlItem> {
  const db = await getDB();
  const now = Date.now();
  
  // 新規作成の場合
  if (!item.id) {
    const newItem: UrlItem = {
      id: nanoid(),
      url: item.url,
      title: item.title,
      tags: item.tags,
      note: item.note,
      createdAt: now,
      updatedAt: now,
      launchCount: 0
    };
    
    db.items[newItem.id] = newItem;
    db.order.push(newItem.id);
    await saveDB(db);
    return newItem;
  }
  
  // 更新の場合
  const existingItem = db.items[item.id];
  if (!existingItem) {
    throw new Error('Item not found');
  }
  
  const updatedItem: UrlItem = {
    ...existingItem,
    ...item,
    updatedAt: now
  };
  
  db.items[item.id] = updatedItem;
  await saveDB(db);
  return updatedItem;
}

// アイテムの削除
export async function removeItem(id: Id): Promise<void> {
  const db = await getDB();
  delete db.items[id];
  db.order = db.order.filter(itemId => itemId !== id);
  await saveDB(db);
}

// アイテムの起動記録
export async function recordLaunch(id: Id): Promise<void> {
  const db = await getDB();
  const item = db.items[id];
  if (!item) return;
  
  item.lastLaunchedAt = Date.now();
  item.launchCount = (item.launchCount || 0) + 1;
  
  // MRUの場合は順序を更新
  if (db.settings.sortMode === 'mru') {
    db.order = db.order.filter(itemId => itemId !== id);
    db.order.unshift(id);
  }
  
  await saveDB(db);
}

// 設定の取得
export async function getSettings(): Promise<Settings> {
  const db = await getDB();
  return db.settings;
}

// 設定の更新
export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const db = await getDB();
  db.settings = { ...db.settings, ...patch };
  await saveDB(db);
  return db.settings;
}

// 検索
export async function searchItems(query: string): Promise<UrlItem[]> {
  const items = await getItems();
  if (!query) return items;
  
  const lowerQuery = query.toLowerCase();
  return items.filter(item => {
    const titleMatch = item.title?.toLowerCase().includes(lowerQuery);
    const urlMatch = item.url.toLowerCase().includes(lowerQuery);
    const tagsMatch = item.tags?.some(tag => tag.toLowerCase().includes(lowerQuery));
    return titleMatch || urlMatch || tagsMatch;
  });
}

// エクスポート
export async function exportDB(): Promise<DB> {
  return await getDB();
}

// インポート
export async function importDB(data: Partial<DB>, mode: 'merge' | 'replace'): Promise<void> {
  const db = await getDB();
  
  if (mode === 'replace') {
    const newDB: DB = {
      version: CURRENT_VERSION,
      items: data.items || {},
      order: data.order || [],
      settings: data.settings || DEFAULT_SETTINGS
    };
    await saveDB(newDB);
  } else {
    // merge mode
    if (data.items) {
      Object.assign(db.items, data.items);
    }
    if (data.order) {
      const existingIds = new Set(db.order);
      data.order.forEach(id => {
        if (!existingIds.has(id)) {
          db.order.push(id);
        }
      });
    }
    if (data.settings) {
      db.settings = { ...db.settings, ...data.settings };
    }
    await saveDB(db);
  }
}

// ストレージ統計
export async function stats(): Promise<{ total: number; bytes: number }> {
  const db = await getDB();
  const bytes = new Blob([JSON.stringify(db)]).size;
  return {
    total: db.order.length,
    bytes
  };
}

// 順序の更新
export async function updateOrder(newOrder: Id[]): Promise<void> {
  const db = await getDB();
  db.order = newOrder;
  await saveDB(db);
}
