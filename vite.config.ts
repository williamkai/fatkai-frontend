import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import Icons from 'unplugin-icons/vite'
import IconsResolver from 'unplugin-icons/resolver'
import tailwindcss from '@tailwindcss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import packageJson from './package.json'

// https://vitejs.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [
    vue(),
    // 僅開發伺服器載入，避免 production build 帶入 devtools
    ...(command === 'serve' ? [vueDevTools()] : []),
    tailwindcss(),

    // ★★★ 2. 設定 AutoImport (自動引入函數) ★★★
    // 讓你不用寫 import { ref, onMounted } from 'vue'
    AutoImport({
      imports: [
        'vue',
        'vue-router',
        'pinia',
        {
          'element-plus': ['ElMessage', 'ElMessageBox'], // 強制讓這兩個全域可用
        },
      ], // 自動引入這三個庫的函數
      dirs: ['src/composables/**', 'src/features/**/composables', 'src/stores/**'],
      resolvers: [ElementPlusResolver()], // 自動引入 Element Plus 的函數 (例如 ElMessage)
      dts: 'src/auto-imports.d.ts', // 自動生成型別定義檔 (讓 TS 知道這些函數存在)
      eslintrc: {
        enabled: true, // 生成 .eslintrc-auto-import.json 讓你的 ESLint 不會報錯
      },
    }),
    Icons({
      // 已於 package.json 安裝 @iconify-json/ep，關閉自動下載以利離線 CI
      autoInstall: false,
    }),

    // ★★★ 3. 設定 Components (自動引入元件) ★★★
    // 讓你不用寫 import { ElButton } from 'element-plus'
    Components({
      dirs: [
        'src/components', // 原本的通用元件庫
        'src/features/**/components', // 掃描所有 feature 下的 components 資料夾
        'src/layouts', // 如果你有 Layout 元件也可以加進來
      ],
      resolvers: [
        ElementPlusResolver({
          importStyle: 'css',
        }),
        IconsResolver({
          prefix: 'i', // 這樣你在 template 用 <i-ep-plus /> 就代表 Plus 圖標
          // ep：Element Plus（需 devDependency @iconify-json/ep；autoInstall 已關閉）
          enabledCollections: ['ep'],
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
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version),
  },

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    host: '0.0.0.0',
    port: 3000,
  },
}))
