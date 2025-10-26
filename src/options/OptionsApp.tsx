import React, { useState, useEffect } from 'react';
import type { UrlItem } from '../background/types';
import {
  getItems,
  upsertItem,
  removeItem,
  exportDB,
  importDB
} from '../common/util/messaging';
import './options.scss';

export function OptionsApp() {
  const [items, setItems] = useState<UrlItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // フォーム
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  // ストレージ変更の監視
  useEffect(() => {
    const listener = () => {
      loadData();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  async function loadData() {
    try {
      const data = await getItems();
      setItems(data);
      setLoading(false);
    } catch (error) {
      console.error('Failed to load data:', error);
      setLoading(false);
    }
  }

  function validateUrl(urlString: string): boolean {
    try {
      new URL(urlString);
      return true;
    } catch {
      return false;
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!url) {
      setError('URLを入力してください');
      return;
    }

    if (!validateUrl(url)) {
      setError('有効なURLを入力してください（例: https://example.com）');
      return;
    }

    try {
      await upsertItem({
        url,
        title: title || undefined,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : undefined,
        note: note || undefined
      });

      // フォームをクリア
      setUrl('');
      setTitle('');
      setTags('');
      setNote('');
      
      alert('URLを追加しました');
    } catch (error) {
      setError('URLの追加に失敗しました: ' + (error as Error).message);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('このURLを削除しますか?')) return;
    
    try {
      await removeItem(id);
    } catch (error) {
      alert('削除に失敗しました: ' + (error as Error).message);
    }
  }

  async function handleExport() {
    try {
      const db = await exportDB();
      const dataStr = JSON.stringify(db, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `url-launcher-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert('エクスポートに失敗しました: ' + (error as Error).message);
    }
  }

  async function handleImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const data = JSON.parse(text);
        
        const mode = confirm('既存のデータと統合しますか?\n\nOK: 統合\nキャンセル: 上書き')
          ? 'merge'
          : 'replace';
        
        await importDB(data, mode);
        alert('インポートが完了しました');
      } catch (error) {
        alert('インポートに失敗しました: ' + (error as Error).message);
      }
    };
    input.click();
  }

  if (loading) {
    return (
      <div className="options-app loading">
        <div className="spinner">読み込み中...</div>
      </div>
    );
  }

  return (
    <div className="options-app">
      <header className="options-header">
        <h1>URL Launcher - 設定</h1>
      </header>

      <main className="options-main">
        <section className="add-section">
          <h2>URLを追加</h2>
          <form onSubmit={handleAdd} className="add-form">
            <div className="form-group">
              <label htmlFor="url">URL（必須）</label>
              <input
                id="url"
                type="text"
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://example.com"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="title">タイトル（任意）</label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="空欄の場合は自動で取得します"
              />
            </div>

            <div className="form-group">
              <label htmlFor="tags">タグ（任意、カンマ区切り）</label>
              <input
                id="tags"
                type="text"
                value={tags}
                onChange={e => setTags(e.target.value)}
                placeholder="例: work, important"
              />
            </div>

            <div className="form-group">
              <label htmlFor="note">メモ（任意）</label>
              <textarea
                id="note"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="メモ"
                rows={3}
              />
            </div>

            {error && <div className="error">{error}</div>}

            <button type="submit" className="btn-primary">
              追加
            </button>
          </form>
        </section>

        <section className="list-section">
          <div className="section-header">
            <h2>登録済みURL（{items.length}件）</h2>
            <div className="actions">
              <button onClick={handleExport} className="btn-secondary">
                エクスポート
              </button>
              <button onClick={handleImport} className="btn-secondary">
                インポート
              </button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="empty">URLが登録されていません</div>
          ) : (
            <div className="items-list">
              {items.map(item => (
                <div key={item.id} className="item-card">
                  <div className="item-icon">
                    <img
                      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(item.url).hostname)}&sz=16`}
                      alt=""
                      onError={e => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="item-info">
                    <div className="item-title">
                      {item.title || new URL(item.url).hostname}
                    </div>
                    <div className="item-url">{item.url}</div>
                    {item.tags && item.tags.length > 0 && (
                      <div className="item-tags">
                        {item.tags.map(tag => (
                          <span key={tag} className="tag">{tag}</span>
                        ))}
                      </div>
                    )}
                    {item.note && (
                      <div className="item-note">{item.note}</div>
                    )}
                    <div className="item-meta">
                      起動回数: {item.launchCount || 0}
                    </div>
                  </div>
                  <div className="item-actions">
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="btn-delete"
                      title="削除"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
