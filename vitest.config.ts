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
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts', 'src/**/test/**'],
      thresholds: {
        statements: 88,
        branches: 81,
        functions: 79,
        lines: 90,
      },
    },
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
  },
})
