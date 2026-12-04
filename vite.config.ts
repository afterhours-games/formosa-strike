import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages 的網址是 https://<帳號>.github.io/<repo 名稱>/，
// 所以部署時要把 base 設成 /<repo 名稱>/。
// GitHub Actions 會自動帶入 BASE_PATH；本機開發時用根目錄 /。
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: '福爾摩沙空戰 Formosa Strike',
        short_name: '福爾摩沙空戰',
        description: '飛越台灣街道的縱向捲軸射擊遊戲',
        lang: 'zh-TW',
        orientation: 'portrait',
        display: 'fullscreen',
        background_color: '#0b0d1a',
        theme_color: '#0b0d1a',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,ogg,mp3,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
