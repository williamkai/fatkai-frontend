/**
 * 僅載入一次 Cloudflare Turnstile api.js，供多個頁面共用。
 */
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

let loadPromise: Promise<void> | null = null

export function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve()
  }
  if (window.turnstile) {
    return Promise.resolve()
  }
  if (loadPromise) {
    return loadPromise
  }
  loadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SCRIPT_SRC}"]`)
    if (existing) {
      // script tag 已存在但 load 事件可能已觸發（例如 HMR 後模組重置）
      if (window.turnstile) {
        resolve()
        return
      }
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener(
        'error',
        () => {
          loadPromise = null
          reject(new Error('Turnstile 腳本載入失敗'))
        },
        { once: true },
      )
      return
    }
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      loadPromise = null
      reject(new Error('Turnstile 腳本載入失敗'))
    }
    document.head.appendChild(script)
  })
  return loadPromise
}
