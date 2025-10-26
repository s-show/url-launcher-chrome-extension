import { useState, useEffect, useRef } from 'react';
import type { UrlItem } from '../background/types';
import { getItems, launchItem } from '../common/util/messaging';
import './list.scss';

export function ListApp() {
  const [items, setItems] = useState<UrlItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<UrlItem[]>([]);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 初期データ取得
  useEffect(() => {
    loadItems();
    searchInputRef.current?.focus();
  }, []);

  // グローバルキーボードイベント
  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      // 検索入力にフォーカスがある場合でも、特定のキーはリスト操作を優先
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (filteredItems.length > 0) {
          e.preventDefault();
          if (e.key === 'ArrowDown') {
            setSelectedIndex(prev => (prev + 1) % filteredItems.length);
          } else {
            setSelectedIndex(prev => (prev - 1 + filteredItems.length) % filteredItems.length);
          }
        }
      } else if (e.key === 'Enter') {
        if (filteredItems.length > 0) {
          e.preventDefault();
          handleLaunch(filteredItems[selectedIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        window.close();
      } else if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [filteredItems, selectedIndex]);

  // 検索
  useEffect(() => {
    if (!query) {
      setFilteredItems(items);
      setSelectedIndex(0);
      return;
    }

    const lowerQuery = query.toLowerCase();
    const filtered = items.filter(item => {
      const titleMatch = item.title?.toLowerCase().includes(lowerQuery);
      const urlMatch = item.url.toLowerCase().includes(lowerQuery);
      const tagsMatch = item.tags?.some(tag => tag.toLowerCase().includes(lowerQuery));
      return titleMatch || urlMatch || tagsMatch;
    });

    setFilteredItems(filtered);
    setSelectedIndex(0);
  }, [query, items]);

  // ストレージ変更の監視
  useEffect(() => {
    const listener = () => {
      loadItems();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  async function loadItems() {
    try {
      const data = await getItems();
      setItems(data);
      setFilteredItems(data);
      setLoading(false);
    } catch (error) {
      console.error('Failed to load items:', error);
      setLoading(false);
    }
  }

  async function handleLaunch(item: UrlItem) {
    if (!item) return;
    try {
      await launchItem(item.id, item.url);
      window.close();
    } catch (error) {
      console.error('Failed to launch item:', error);
    }
  }

  // スクロール調整
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.children[selectedIndex] as HTMLElement;
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  if (loading) {
    return (
      <div className="list-app loading">
        <div className="spinner">読み込み中...</div>
      </div>
    );
  }

  return (
    <div className="list-app">
      <header className="list-header">
        <input
          ref={searchInputRef}
          type="text"
          className="search-input"
          placeholder="URLを検索... (/, Ctrl+F)"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </header>

      <main className="list-body" ref={listRef}>
        {filteredItems.length === 0 ? (
          <div className="empty">
            {query ? '一致する項目がありません' : 'URLが登録されていません'}
          </div>
        ) : (
          filteredItems.map((item, index) => (
            <button
              key={item.id}
              className={`list-item ${index === selectedIndex ? 'selected' : ''}`}
              onClick={() => handleLaunch(item)}
              aria-selected={index === selectedIndex}
            >
              <div className="item-icon">
                <img
                  src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(item.url).hostname)}&sz=16`}
                  alt=""
                  onError={e => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
              <div className="item-content">
                <div className="item-title">{item.title || new URL(item.url).hostname}</div>
                <div className="item-url">{item.url}</div>
              </div>
              {item.tags && item.tags.length > 0 && (
                <div className="item-tags">
                  {item.tags.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
              )}
            </button>
          ))
        )}
      </main>

      <footer className="list-footer">
        <span>↑/↓: 移動</span>
        <span>Enter: 開く</span>
        <span>Esc: 閉じる</span>
      </footer>
    </div>
  );
}
