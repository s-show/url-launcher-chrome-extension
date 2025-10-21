# URL Launcher Chrome Extension

登録したURLを一時的なポップアップウィンドウで開くChrome拡張機能です。

## 機能

- グローバルショートカット（Alt+U）でURLリスト表示
- キーボード操作でURL選択・起動
- URL管理（追加・編集・削除）
- タグ・メモによる分類
- エクスポート/インポート機能
- MRU（最近使用順）ソート

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. ビルド

```bash
npm run build
```

### 3. Chrome拡張機能として読み込み

1. Chromeで `chrome://extensions/` を開く
2. 「デベロッパーモード」を有効化
3. 「パッケージ化されていない拡張機能を読み込む」をクリック
4. `dist` フォルダを選択

## 開発

### 開発サーバー起動

```bash
npm run dev
```

### ビルド

```bash
npm run build
```

## 使い方

### URLの登録

1. 拡張機能のオプションページを開く
2. URLを入力して「追加」をクリック
3. タイトル、タグ、メモは任意

### URLの起動

1. `Alt+U` でURLリストを表示
2. 矢印キーで選択
3. `Enter` で起動
4. 起動したウィンドウは `Ctrl+W` で閉じる

### キーボードショートカット

- `Alt+U`: URLリスト表示
- `↑/↓`: 選択移動
- `Enter`: URL起動
- `Esc`: リスト閉じる
- `/`: 検索にフォーカス

## アイコンについて

`public/icons/` にアイコンファイル（16x16、48x48、128x128px）を配置してください。
PNGフォーマットを推奨します。

簡易的なアイコンを自動生成する場合は、以下のようなオンラインツールを使用できます：
- https://www.favicon-generator.org/
- https://realfavicongenerator.net/

## 技術スタック

- TypeScript
- React
- Vite
- SCSS
- Chrome Extension Manifest V3

## ライセンス

MIT
