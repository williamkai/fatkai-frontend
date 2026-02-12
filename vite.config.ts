import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

import tailwindcss from '@tailwindcss/vite'
// ★★★ 1. 引入自動化插件 ★★★
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import packageJson from './package.json'

export default defineConfig(({ mode }) => {
  // 載入環境變數
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      vue(),
      vueDevTools(),
      tailwindcss(),

      // ★★★ 2. 設定 AutoImport (自動引入函數) ★★★
      // 讓你不用寫 import { ref, onMounted } from 'vue'
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia'], // 自動引入這三個庫的函數
        resolvers: [ElementPlusResolver()], // 自動引入 Element Plus 的函數 (例如 ElMessage)
        dts: 'src/auto-imports.d.ts', // 自動生成型別定義檔 (讓 TS 知道這些函數存在)
        eslintrc: {
          enabled: true, // 生成 .eslintrc-auto-import.json 讓你的 ESLint 不會報錯
        },
      }),

      // ★★★ 3. 設定 Components (自動引入元件) ★★★
      // 讓你不用寫 import { ElButton } from 'element-plus'
      Components({
        resolvers: [
          ElementPlusResolver({
            // importStyle: 'sass',
            importStyle: 'css', // 告訴它我們要用 SCSS 版本 (這樣才能改主題色)
          }),
        ],
        types: [
          {
            from: 'vue-router',
            names: ['RouterLink', 'RouterView'],
          },
        ],
        dts: 'src/components.d.ts', // 自動生成型別定義檔
      }),
    ],
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version)
    },

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    // ★★★ 4. CSS 預處理器設定 (進階) ★★★
    css: {
      preprocessorOptions: {
        scss: {
          // 這裡可以放全域變數，但因為你還沒有建立那些 SCSS 檔
          // 所以這裡先留空，或者只引入 Element Plus 的變數覆蓋檔 (如果有的話)
          // additionalData: `@use "@/assets/styles/element-variables.scss" as *;`,
        },
      },
    },

    server: {
      host: '0.0.0.0',
      port: 3000,
      // ★★★ 5. 後端代理 (解決 CORS 問題) ★★★
      proxy: {
        '/v1': {
          target: env.VITE_API_BASE_URL,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/v1/, ''),
        },
      },
    },
  }
})
