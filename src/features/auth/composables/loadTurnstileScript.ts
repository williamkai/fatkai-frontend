/**
 * 僅載入一次 Cloudflare Turnstile api.js，供多個頁面共用。
 * 載入失敗時移除 DOM 中的 script，讓下次呼叫能真正重試（M-R2-02）。
 */
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
const LOAD_STATE_ATTR = 'data-turnstile-load-state'

let loadPromise: Promise<void> | null = null

function rejectLoadFailure(reject: (reason?: unknown) => void): void {
  document.querySelector(`script[src="${SCRIPT_SRC}"]`)?.remove()
  loadPromise = null
  reject(new Error('Turnstile 腳本載入失敗'))
}

function appendNewScript(resolve: () => void, reject: (reason?: unknown) => void): void {
  const script = document.createElement('script')
  script.src = SCRIPT_SRC
  script.async = true
  script.defer = true
  script.setAttribute(LOAD_STATE_ATTR, 'loading')
  script.onload = () => resolve()
  script.onerror = () => rejectLoadFailure(reject)
  document.head.appendChild(script)
}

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
      const state = existing.getAttribute(LOAD_STATE_ATTR)
      if (state === 'loading') {
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener('error', () => rejectLoadFailure(reject), { once: true })
        return
      }
      // 失敗殘留或舊版無標記 zombie → 移除後重建
      existing.remove()
    }
    appendNewScript(resolve, reject)
  })
  return loadPromise
}
