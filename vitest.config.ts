import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'

export default defineConfig({
  plugins: [
    vue(),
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
