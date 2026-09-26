import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset,
  // 原始圖放在 public/ 之外，避免 1.3MB 的來源檔被部署出去。
  // 產生器會把圖示輸出到來源圖同一層，請用 `npm run generate:pwa-assets`（會自動搬進 public/）。
  images: ['pwa-assets/pwa-source.png'],
})
