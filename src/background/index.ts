import {
  getItems,
  searchItems,
  upsertItem,
  removeItem,
  recordLaunch,
  getSettings,
  updateSettings,
  exportDB,
  importDB
} from './storage';
import { ensureListWindow, closeListWindow, openTemporaryWindow, setupWindowListeners } from './windows';
import type { Message, MessageResponse } from './types';

// 初期化
setupWindowListeners();

// コマンドリスナー
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-url-list') {
    await ensureListWindow();
  }
});

// メッセージリスナー
chrome.runtime.onMessage.addListener((
  message: Message,
  _sender,
  sendResponse: (response: MessageResponse) => void
) => {
  handleMessage(message)
    .then(data => sendResponse({ success: true, data }))
    .catch(error => sendResponse({ success: false, error: error.message }));
  
  return true; // 非同期レスポンスを有効化
});

// メッセージハンドラー
async function handleMessage(message: Message): Promise<any> {
  switch (message.type) {
    case 'GET_ITEMS':
      return await getItems();
    
    case 'SEARCH_ITEMS':
      return await searchItems(message.payload.query);
    
    case 'LAUNCH_ITEM': {
      const { id, url } = message.payload;
      await recordLaunch(id);
      await openTemporaryWindow(url);
      await closeListWindow();
      return { success: true };
    }
    
    case 'UPSERT_ITEM':
      return await upsertItem(message.payload);
    
    case 'REMOVE_ITEM':
      await removeItem(message.payload.id);
      return { success: true };
    
    case 'GET_SETTINGS':
      return await getSettings();
    
    case 'PATCH_SETTINGS':
      return await updateSettings(message.payload);
    
    case 'EXPORT_DB':
      return await exportDB();
    
    case 'IMPORT_DB':
      await importDB(message.payload.data, message.payload.mode);
      return { success: true };
    
    case 'CLOSE_SELF':
      await closeListWindow();
      return { success: true };
    
    default:
      throw new Error(`Unknown message type: ${message.type}`);
  }
}

// インストール時の処理
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // 初回インストール時の処理
    console.log('Extension installed');
  }
});
