import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx, defineManifest } from '@crxjs/vite-plugin';

const manifest = defineManifest({
  manifest_version: 3,
  name: 'URL Launcher',
  version: '1.0.0',
  description: '登録されたURLを別ウィンドウで開く拡張機能',
  
  permissions: [
    'storage',
    'tabs',
    'windows',
    'commands'
  ],
  
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module'
  },
  
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true
  },
  
  commands: {
    'toggle-url-list': {
      suggested_key: {
        default: 'Alt+U',
        windows: 'Alt+U',
        mac: 'Alt+U',
        linux: 'Alt+U'
      },
      description: 'URLリストを開く'
    }
  }
});

export default defineConfig({
  plugins: [
    react(),
    crx({ manifest })
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: 'src/background/index.ts',
        options: 'src/options/index.html',
        list: 'src/list/index.html'
      }
    }
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
    },
  },
});
