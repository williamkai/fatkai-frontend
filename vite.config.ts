/*
 * Vite 建置設定（專案根目錄）。
 *
 * 與「可省略手寫 import」相關的外掛：
 * - unplugin-auto-import：Vue、Vue Router、Pinia 的 API；ElMessage、ElMessageBox；以及
 *   dirs 所掃之目錄內具名匯出（見下方 AutoImport.dirs）：根目錄 composables、各 feature 之 composables、stores。
 * - unplugin-vue-components：掃描通用 components、各 feature 之 components、layouts；模板可直接寫標籤；
 *   Element Plus 與圖示前綴 i-ep-（enabledCollections: ep）由 resolver 按需解析。
 * - unplugin-icons：autoInstall 為 false，圖示集依 package.json 固定安裝，利離線 CI。
 *
 * 仍建議手寫 import：型別、@/core 下模組、各 feature 的 api 與 types、未列入 dirs 的檔案等。
 *
 * 開發或 build 後會生成型別輔助檔（見 tsconfig.app.json include）：src/auto-imports.d.ts、src/components.d.ts。
 * 這兩檔已加入 .gitignore（不追蹤，避免本機每次 regenerate 都造成 git 變更雜訊），首次 clone 請先 npm run dev 或 build 產生。
 *
 * 維護：若調整 AutoImport.dirs、Components.dirs 或 resolvers，請同步更新 README.md（含「變更對照表」）
 * 與 `AGENTS.md`「參考索引」；並執行 npm run type-check 確認型別無迴歸。
 *
 * PWA：vite-plugin-pwa 於 production build 產生 manifest 與 Service Worker（快取前端靜態資源）。
 *
 * 官方文件：https://vitejs.dev/config/
 */
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import AutoImport from 'unplugin-auto-import/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Icons from 'unplugin-icons/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/vite'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import vueDevTools from 'vite-plugin-vue-devtools'
import packageJson from './package.json'
import { guestInviteOgPlugin } from './scripts/guestInviteOgPage'

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const env = loadEnv(mode, process.cwd())
    const hasApiBase =
      Object.prototype.hasOwnProperty.call(env, 'VITE_API_BASE_URL') ||
      Object.prototype.hasOwnProperty.call(process.env, 'VITE_API_BASE_URL')
    if (!hasApiBase) {
      throw new Error(
        '[vite] production build 需要設定 VITE_API_BASE_URL（同源 API 請設為空字串：VITE_API_BASE_URL=）',
      )
    }
  }

  return {
    plugins: [
      vue(),
      // 僅開發伺服器載入，production build 不帶入 devtools
      ...(command === 'serve' ? [vueDevTools()] : []),
      tailwindcss(),
      // 訪客邀請頁專屬 OG 靜態頁（LINE 爬蟲不執行 JS），見 scripts/guestInviteOgPage.ts
      guestInviteOgPlugin(),

      AutoImport({
        imports: [
          'vue',
          'vue-router',
          'pinia',
          {
            'element-plus': ['ElMessage', 'ElMessageBox'],
          },
        ],
        dirs: ['src/composables/**', 'src/features/**/composables', 'src/stores/**'],
        resolvers: [ElementPlusResolver()],
        dts: 'src/auto-imports.d.ts',
        eslintrc: {
          enabled: false,
        },
      }),
      Icons({
        autoInstall: false,
      }),

      Components({
        dirs: ['src/components', 'src/features/**/components', 'src/layouts'],
        resolvers: [
          ElementPlusResolver({
            importStyle: 'css',
          }),
          IconsResolver({
            prefix: 'i',
            enabledCollections: ['ep'],
          }),
        ],
        types: [
          {
            from: 'vue-router',
            names: ['RouterLink', 'RouterView'],
          },
        ],
        dts: 'src/components.d.ts',
      }),

      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'pwa-64x64.png', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'Kai Studio',
          short_name: 'Kai Studio',
          description: 'Kai Studio - 專屬於你的個人化數位整合平台，紀錄飲食、追蹤體態。',
          theme_color: '#4f46e5',
          background_color: '#f9fafb',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'zh-TW',
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          navigateFallback: 'index.html',
          // 實體靜態檔不應被 SPA fallback 蓋成 index.html（已安裝 PWA 直接開網址時）
          navigateFallbackDenylist: [/^\/robots\.txt$/, /^\/sitemap\.xml$/],
          // Vditor 的進階 Markdown runtime 資源約 23 MB，改在功能使用時從同源載入。
          globIgnores: ['vditor/**/*'],
          // Web Push 的 push／notificationclick 處理邏輯；純 classic script，dev 模式（module SW）
          // 不支援 importScripts，要測推播請用 npm run build + npm run preview。
          importScripts: ['push-sw.js'],
        },
        devOptions: {
          enabled: true, // 改為 true，讓 dev 模式也載入 Service Worker 與 Manifest
          type: 'module',
        },
      }),
    ],
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version),
    },

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    server: {
      // 預設只綁 localhost；不對同網段開放 dev server（含 Vue devtools 外掛）。需要手機連電腦實測時
      // 再臨時使用 `npm run dev -- --host`
      port: 3000,
    },
  }
})
