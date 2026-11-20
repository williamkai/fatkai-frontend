/// <reference types="vite/client" />

/**
 * Vite 編譯期環境變數（`ImportMetaEnv`）與 unplugin-icons（`~icons/*`）模組型別擴充。
 */
declare module '~icons/*' {
  import type { FunctionalComponent, SVGAttributes } from 'vue'
  const component: FunctionalComponent<SVGAttributes>
  export default component
}

/**
 * Vite 注入之環境變數（以 VITE_ 為前綴者會暴露至前端）
 * @see https://vitejs.dev/guide/env-and-mode.html
 */
interface ImportMetaEnv {
  /** 後端 API 基底 URL（例：https://api.example.com） */
  readonly VITE_API_BASE_URL: string
  /** 由 vite define 注入之應用程式版本 */
  readonly VITE_APP_VERSION: string
  /** Cloudflare Turnstile 公開 Site Key（與後端 TURNSTILE_SECRET_KEY 成對） */
  readonly VITE_TURNSTILE_SITE_KEY: string
  /** Shop 開關：true／false；未設定時僅開發環境啟用。 */
  readonly VITE_SHOP_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
