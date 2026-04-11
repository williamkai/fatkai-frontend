/// <reference types="vite/client" />

/** unplugin-icons：`import X from '~icons/collection/name'` */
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
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
