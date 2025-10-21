import { getSettings } from './storage';

let listWindowId: number | null = null;

// リストウィンドウの検索
async function findListWindow(): Promise<chrome.windows.Window | null> {
  if (listWindowId === null) return null;
  
  try {
    const window = await chrome.windows.get(listWindowId);
    return window;
  } catch {
    listWindowId = null;
    return null;
  }
}

// リストウィンドウの確保（既存ならフォーカス、なければ作成）
export async function ensureListWindow(): Promise<void> {
  const existing = await findListWindow();
  
  if (existing) {
    await chrome.windows.update(existing.id!, { focused: true });
    return;
  }
  
  const settings = await getSettings();
  const { width, height, center } = settings.listWindow;
  
  // 画面中央に配置する場合の座標計算
  let left: number | undefined;
  let top: number | undefined;
  
  if (center) {
    // プライマリディスプレイの情報を取得
    const displays = await chrome.system?.display?.getInfo?.();
    if (displays && displays.length > 0) {
      const primary = displays[0];
      left = Math.round((primary.bounds.width - width) / 2);
      top = Math.round((primary.bounds.height - height) / 2);
    }
  }
  
  const window = await chrome.windows.create({
    url: chrome.runtime.getURL('src/list/index.html'),
    type: 'popup',
    width,
    height,
    left,
    top,
    focused: true
  });
  
  if (window?.id) {
    listWindowId = window.id;
  }
}

// リストウィンドウを閉じる
export async function closeListWindow(): Promise<void> {
  if (listWindowId !== null) {
    try {
      await chrome.windows.remove(listWindowId);
    } catch {
      // すでに閉じられている場合は無視
    }
    listWindowId = null;
  }
}

// 一時ウィンドウで開く
export async function openTemporaryWindow(url: string): Promise<void> {
  const settings = await getSettings();
  const { width, height, focused, type, incognito } = settings.openWindow;
  
  await chrome.windows.create({
    url,
    type: type as 'popup' | 'normal',
    width,
    height,
    focused,
    incognito
  });
}

// ウィンドウが閉じられたときのイベントハンドラ
export function setupWindowListeners(): void {
  chrome.windows.onRemoved.addListener((windowId) => {
    if (windowId === listWindowId) {
      listWindowId = null;
    }
  });
}
