import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Icons from 'unplugin-icons/vite'

export default defineConfig({
  plugins: [
    vue(),
    // 讓測試環境能解析 ~icons/* 虛擬模組（元件內用 unplugin-icons 明確 import 圖示時需要）。
    Icons({ autoInstall: false }),
    // 元件原始碼沿用正式 Vite 的 Vue auto-import 慣例。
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
      dts: false,
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // 專案日期以台北為準；固定測試時區，避免部分測試依賴開發機本地時區而在其他機器失敗
    env: { TZ: 'Asia/Taipei' },
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts', 'src/**/test/**'],
      thresholds: {
        statements: 91,
        branches: 85,
        functions: 85,
        lines: 92,
      },
    },
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
    // 全量平行跑測試時 CPU 競爭會拉長真實 macrotask 耗時（見 useBodyMetricPage.spec.ts 等檔案
    // 依賴 Dexie liveQuery 真實排程的 waitUntil helper），預設 5000ms 在滿載時偶爾不夠用。
    testTimeout: 15000,
  },
})
