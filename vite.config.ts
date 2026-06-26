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
 *
 * 維護：若調整 AutoImport.dirs、Components.dirs 或 resolvers，請同步更新 README.md（含「變更對照表」）
 * 與 `.cursor/rules/general-instructions.mdc`「參考索引」；並執行 npx vue-tsc --noEmit 確認型別無迴歸。
 *
 * 官方文件：https://vitejs.dev/config/
 */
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

export default defineConfig(({ command }) => ({
  plugins: [
    vue(),
    // 僅開發伺服器載入，production build 不帶入 devtools
    ...(command === 'serve' ? [vueDevTools()] : []),
    tailwindcss(),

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
        enabled: true,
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
