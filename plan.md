# 1. プロダクト概要

## 1.1 目的

* 事前登録した任意個数（上限なし）の URL を、**一時的なウィンドウ（popup window）**で即座に開く生産性向上ツール。
* **グローバルショートカット**で URL リストを呼び出し、**カーソルキーで選択 → Enter/クリック**で起動。
* 一時ウィンドウはユーザーが **Ctrl+W** を押すと閉じる（標準ショートカット動作に依存）。

## 1.2 非目的 / 注意

* 「常に最前面」は Chrome 拡張 API でサポートしないため非対応。
* クリックで外側を押したら閉じる等の**オーバーレイ**は今回は要件外（別案で可能）。
* URL の「上限なし」は**実用上の制約（`chrome.storage.local` の容量）**を除く概念上の要件。容量監視とエクスポート/インポートで実用担保。

# 2. ユースケース & 受け入れ基準

## UC-1: URL を登録する

* **Given** オプションページを開いている
* **When** URL 入力→「追加」
* **Then** URL が保存され、**一覧が即時更新**される（ページリロード不要）

**受け入れ基準**

* 無効な URL はエラー表示（バリデーション）
* 重複登録は許容/禁止を設定可能（規定値：許容だが重複バッジ表示）
* タイトルは任意（未入力なら自動解決：`<title>` フェッチ or ドメイン名）
* タグ/メモの任意入力欄

## UC-2: ショートカットでリスト呼び出し

* **Given** 任意のタブにフォーカス
* **When** 事前定義のショートカット（例：`Alt+U`）を押下
* **Then** **拡張の小型ポップアップウィンドウ**が画面中央に表示され、登録 URL がリスト表示される

**受け入れ基準**

* 直近使用順（MRU）or 名前順など**ソート切替**できる（規定値：MRU）
* **検索ボックス**でインクリメンタルフィルタ（タイトル/URL/タグを対象）
* 初期フォーカスは検索入力。上下キーでリスト項目へ移動可

## UC-3: キーボード操作で起動

* **When** 上下キーで項目選択 → **Enter**
* **Then** 選択 URL が**新しい popup ウィンドウ**で開く。リストウィンドウは自動で閉じる

**受け入れ基準**

* **Ctrl+W** で一時ウィンドウが閉じる（Chrome 既定の挙動）
* **Esc** でリストウィンドウ自体を閉じる
* **マウスクリック**でも起動可能

## UC-4: URL 管理（一覧 / 編集 / 削除）

* オプションページで URL の**編集/削除/複製**、タグ編集、並べ替え（ドラッグ可）
* CSV/JSON **エクスポート/インポート**

# 3. アーキテクチャ / コンポーネント

## 3.1 Manifest V3

* `manifest_version: 3`
* **service_worker（background）**: コマンド受け取り、リストウィンドウ/一時ウィンドウの生成、ストレージ I/O
* **options_page**: URL 管理 UI（CRUD、インポート/エクスポート）
* **list window（独立 HTML）**: 検索＋リスト選択 UI（TypeScript + SCSS）
* **（任意）icon assets**: 16/48/128 px

## 3.2 ファイル構成（例）

```
/extension
  /src
    background/
      index.ts
      windows.ts             // window create/track helpers
      storage.ts             // CRUD & migration
      commands.ts            // chrome.commands wiring
      types.ts               // shared interfaces
    options/
      index.tsx
      OptionsApp.tsx
      options.scss
    list/
      index.tsx
      ListApp.tsx
      list.scss
      keymap.ts
      search.ts
    common/
      ui/
        Button.tsx
        Input.tsx
        ListItem.tsx
        Empty.tsx
      util/
        url.ts
        validate.ts
        debounce.ts
    assets/
      icon16.png
      icon48.png
      icon128.png
  manifest.json
  vite.config.ts
  package.json
  tsconfig.json
  postcss.config.cjs
  /dist (build output)
```

# 4. データモデル

```ts
// src/background/types.ts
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
    incognito: boolean;   // false (Incognito 対応は別許可)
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
```

* 永続化: `chrome.storage.local` に `DB` 丸ごと保存

  * 近似上限（5MB）に近づいたら警告＆**エクスポート推奨**
  * 将来的に IndexedDB 移行用の**migration 層**あり（`version` で制御）

# 5. ストレージ API

* `getDB(): Promise<DB>`
* `upsertItem(item: UrlItem): Promise<void>`
* `removeItem(id: Id): Promise<void>`
* `bulkImport(items: UrlItem[], mode: 'merge' | 'replace')`
* `updateSettings(patch: Partial<Settings>)`
* `stats(): { total: number, bytes: number }`

**変更通知:** `chrome.storage.onChanged` でオプション/リストを**ライブ更新**

# 6. ウィンドウ管理

## 6.1 リストウィンドウ（選択 UI）

* 生成: `chrome.windows.create({
    url: 'list/index.html',
    type: 'popup',
    width, height, focused: true
  })`
* **単一インスタンス**に制御（既に存在ならフォーカス）

## 6.2 一時ウィンドウ（URL 起動）

* 生成: `chrome.windows.create({
    url: targetURL,
    type: 'popup',
    width, height, focused
  })`
* 直近起動を MRU に反映（`lastLaunchedAt`/`launchCount` 更新）
* **Ctrl+W** は Chrome 既定。追加コード不要（補助として `beforeunload` で測定は可）

# 7. コマンド / メッセージング

## 7.1 `chrome.commands`

```json
"commands": {
  "toggle-url-list": {
    "suggested_key": { "default": "Alt+U" },
    "description": "Open URL list window"
  }
}
```

## 7.2 runtime messaging

* `background` ⇄ `list window` ⇄ `options` で以下のメッセージ

  * `GET_ITEMS`, `SEARCH_ITEMS`, `LAUNCH_ITEM`, `UPSERT_ITEM`, `REMOVE_ITEM`, `GET_SETTINGS`, `PATCH_SETTINGS`, `EXPORT_DB`, `IMPORT_DB`

# 8. リスト UI 仕様（ListApp）

## 8.1 レイアウト

* ヘッダ：検索入力、ソート切替（MRU/名前/作成日）、設定ショートカット（⚙）
* 本体：仮想リスト（最大数想定、パフォーマンス考慮）
* フッタ：ヒント（`↑/↓: 移動` `Enter: 開く` `Esc: 閉じる`）

## 8.2 キーボード

* **初期フォーカス**は検索入力
* `ArrowUp/ArrowDown`: 選択移動（循環）
* `Enter`: 一時ウィンドウで開く → リストウィンドウは自動 close
* `Ctrl+F` or `/`: 検索へフォーカス
* `Esc`: リストウィンドウ close

## 8.3 検索

* タイトル / URL / タグを対象に**インクリメンタル**
* 前方一致 + 部分一致の簡易 FZF 風スコアリング（`search.ts`）
* 大規模でも O(n) で十分。必要なら prefix index 追加

## 8.4 アクセシビリティ

* 各項目は `button` ロール、`aria-selected` 管理
* ホバー/フォーカス可視化、コントラスト比 AA 以上
* スクリーンリーダーに選択状態をアナウンス

# 9. オプション（登録画面）仕様（OptionsApp）

## 9.1 機能

* **追加フォーム**：`URL`（必須） / `タイトル` / `タグ` / `メモ`

  * 追加後、**一覧が即時更新**（要求仕様）
* 一覧（CRUD、タグ編集、検索）
* ソート / 重複許可設定 / ウィンドウサイズ設定
* **エクスポート（JSON/CSV） / インポート**
* 容量インジケータ（% と推定バイト表示）

## 9.2 バリデーション

* URL: `new URL(input)` で正規化、プロトコル必須（http/https/chrome 内も許容設定可）
* タイトル自動補完: 可能なら `fetch` で `<title>` 抽出（失敗時はホスト名）

  * （注意）CSP/権限の都合で必要に応じ `declarativeNetRequest` 追加検討

# 10. スタイルガイド（SCSS）

* ベース: ダーク/ライト対応（`prefers-color-scheme`）
* フォント: システム UI
* リスト項目高さ: 40px（アイコン + 2行テキスト）
* ホバー/フォーカス/選択状態のトークン定義
* コンポーネントごとに BEM or CSS Modules 風名前空間

# 11. エラー処理 / 例外

* ストレージ容量超過: 追加を拒否してダイアログ（エクスポート促し）
* URL 無効: inline エラー
* ウィンドウ生成失敗: 再試行ボタン＋ログ保存（`chrome.runtime.lastError` 表示）
* コマンドが未割当: 初回起動時に**ショートカット設定ガイド**を表示

# 12. セキュリティ / 権限

## 12.1 `manifest.json` 必要権限

```json
"permissions": [
  "storage",
  "tabs",
  "windows",
  "commands"
],
"host_permissions": []  // 任意URLを開くだけなら不要
```

* `<title>` 取得等でクロスフェッチを行う場合は要再検討（基本は不要）

## 12.2 CSP

* 既定の MV3 CSP を踏襲。外部スクリプト非許可
* 画像（favicon）は `chrome://favicon/size/16@2x/URL` を `<img>` で参照（権限不要）

# 13. ビルド / 開発

* **Vite + React + TypeScript + SCSS**
* 拡張向け: `vite-plugin-crx-mv3`（エントリに background, options, list）
* Lint: ESLint, Stylelint, Prettier
* テスト: Vitest（ユニット）、Playwright（E2E／キーボード操作確認）

### 13.1 `package.json`（要点）

* `build`: `vite build`
* `dev`: `vite`（Chrome で「パッケージ化されていない拡張機能を読み込む」）
* `test`, `test:e2e`

# 14. 詳細フロー（シーケンス）

## 14.1 ショートカット → リスト表示

1. user: `Alt+U`
2. `chrome.commands.onCommand` → background で `toggle-url-list`
3. background: 既存 listWindow を検索
   a) あれば `chrome.windows.update(focused: true)`
   b) なければ `chrome.windows.create(...)`
4. list window 起動時、`GET_ITEMS` を background に要求 → 初期データ取得

## 14.2 項目選択 → 起動

1. list: `Enter` on focused item → `LAUNCH_ITEM(id)`
2. background: DB 更新（`lastLaunchedAt`, `launchCount`）→ `chrome.windows.create({url})`
3. background → list: `CLOSE_SELF` 通知
4. list: `window.close()`

## 14.3 登録後の即時更新

1. options: 追加フォーム submit → `UPSERT_ITEM(item)`
2. background: DB 保存 → `chrome.storage.local.set`
3. `chrome.storage.onChanged` を購読している options/list で**自動反映**

# 15. キーマップ仕様（決定版）

* グローバル：`Alt+U`（推奨、ユーザー変更可）
* リストウィンドウ内：

  * `↑/↓`：選択移動（循環）
  * `Enter`：起動
  * `Esc`：閉じる
  * `/` or `Ctrl+F`：検索入力にフォーカス
* 一時ウィンドウ：`Ctrl+W`：閉じる（Chrome 既定）

# 16. アクセシビリティ / i18n

* 各 UI は `aria-*` 適用、フォーカスインジケータ可視
* 国際化：`_locales/ja/messages.json`, `_locales/en/messages.json`

  * 文字列キー：`app_title`, `add_url`, `search_placeholder`, `open_hint` など

# 17. テレメトリ / プライバシー

* 既定：**外部送信なし**（ローカルのみ）
* 利用統計（起動回数など）は DB 内ローカル保持。**オプトインでのみ**外部送信（今回は未実装）

# 18. パフォーマンス指標

* リスト 1 万件まで快適操作（仮想リスト＋ O(1) 移動）
* ショートカット押下からリスト UI 表示まで **<150ms**（キャッシュ済前提）
* 起動コマンドから一時ウィンドウ表示まで **<200ms** を目標

# 19. 例外設計（大量登録時）

* 容量 80% 到達で**警告表示**
* エクスポートで JSON 保存推奨、CSV は URL/タイトル/タグ/メモ/日時のみ
* 将来 IndexedDB 移行を想定（`DB.version` による migration 手順を用意）

# 20. 受け入れテスト（高優先）

1. **ショートカット起動**：`Alt+U` でリスト表示
2. **カーソル選択**：`↓` で選択状態が視覚 & ARIA 的に変化
3. **Enter 起動**：新しい popup ウィンドウで URL が開く
4. **Ctrl+W 閉じ**：起動した popup が閉じる
5. **登録画面更新**：URL 追加直後に一覧へ反映（リロード不要）
6. **大量データ**：5,000 件登録で検索/選択が遅延なく機能
7. **重複**：同一 URL 追加時のバッジ表示（設定で禁止も可）

# 21. 実装テンプレ（抜粋・擬似コード）

### 21.1 background `commands.ts`

```ts
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-url-list') {
    await ensureListWindow();
  }
});
```

### 21.2 background `windows.ts`

```ts
export async function ensureListWindow() {
  const existing = await findListWindow();
  if (existing) {
    await chrome.windows.update(existing.id!, { focused: true });
    return;
  }
  await chrome.windows.create({
    url: chrome.runtime.getURL('list/index.html'),
    type: 'popup',
    width: settings.listWindow.width,
    height: settings.listWindow.height,
    focused: true
  });
}

export async function openTemporaryWindow(url: string) {
  await chrome.windows.create({
    url,
    type: settings.openWindow.type, // 'popup'
    width: settings.openWindow.width,
    height: settings.openWindow.height,
    focused: settings.openWindow.focused
  });
}
```

### 21.3 list `keymap.ts`

```ts
export function bindListKeys(api: Api) {
  window.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowDown': api.move(1); e.preventDefault(); break;
      case 'ArrowUp':   api.move(-1); e.preventDefault(); break;
      case 'Enter':     api.launchSelected(); break;
      case 'Escape':    window.close(); break;
      case '/':         api.focusSearch(); e.preventDefault(); break;
      default: break;
    }
  });
}
```

### 21.4 options 登録 → 即時反映

```ts
async function onAdd(url, title, tags) {
  const item = makeItem(url, title, tags);
  await storage.upsertItem(item); // storage.local.set で保存
  // storage.onChanged 経由で UI は自動更新
}
```

# 22. アイコン

* 必要サイズ：**16 / 48 / 128 px**（PNG）
* シンボル案：**チェッカーフラグのタブ** or **雷アイコン＋ウィンドウ**（クリック＝起動の連想）

# 23. 今後の拡張（任意）

* **コンテンツスクリプトのオーバーレイ**版（現在タブ上に半透明パレットを表示）
* **クイックタグ起動**（`Alt+U` → `#work foo` でタグ絞り→Enter）
* **グループ/フォルダ**・**並列起動**（選択複数を一括で複数 popup）