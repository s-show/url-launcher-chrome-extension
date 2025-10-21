import type { Message, MessageResponse } from '../../background/types';

export async function sendMessage(message: Message): Promise<any> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: MessageResponse) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response.success) {
        resolve(response.data);
      } else {
        reject(new Error(response.error || 'Unknown error'));
      }
    });
  });
}

export async function getItems() {
  return sendMessage({ type: 'GET_ITEMS' });
}

export async function searchItems(query: string) {
  return sendMessage({ type: 'SEARCH_ITEMS', payload: { query } });
}

export async function launchItem(id: string, url: string) {
  return sendMessage({ type: 'LAUNCH_ITEM', payload: { id, url } });
}

export async function upsertItem(item: any) {
  return sendMessage({ type: 'UPSERT_ITEM', payload: item });
}

export async function removeItem(id: string) {
  return sendMessage({ type: 'REMOVE_ITEM', payload: { id } });
}

export async function getSettings() {
  return sendMessage({ type: 'GET_SETTINGS' });
}

export async function patchSettings(settings: any) {
  return sendMessage({ type: 'PATCH_SETTINGS', payload: settings });
}

export async function exportDB() {
  return sendMessage({ type: 'EXPORT_DB' });
}

export async function importDB(data: any, mode: 'merge' | 'replace') {
  return sendMessage({ type: 'IMPORT_DB', payload: { data, mode } });
}
