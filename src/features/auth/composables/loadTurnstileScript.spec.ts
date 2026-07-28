import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
const SCRIPT_SELECTOR = `script[src="${SCRIPT_SRC}"]`

async function importLoader(): Promise<typeof import('./loadTurnstileScript')> {
  return import('./loadTurnstileScript')
}

describe('loadTurnstileScript', () => {
  beforeEach(() => {
    vi.resetModules()
    document.querySelector(SCRIPT_SELECTOR)?.remove()
    delete window.turnstile
  })

  afterEach(() => {
    document.querySelector(SCRIPT_SELECTOR)?.remove()
    delete window.turnstile
  })

  it('Turnstile 已存在時直接完成，不重複插入 script', async () => {
    window.turnstile = {
      remove: vi.fn(),
      render: vi.fn(() => 'widget-id'),
      reset: vi.fn(),
    }
    const { loadTurnstileScript } = await importLoader()

    await expect(loadTurnstileScript()).resolves.toBeUndefined()

    expect(document.querySelector(SCRIPT_SELECTOR)).toBeNull()
  })

  it('並行呼叫共用同一 Promise 與同一個 loading script', async () => {
    const { loadTurnstileScript } = await importLoader()

    const first = loadTurnstileScript()
    const second = loadTurnstileScript()
    const script = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR)

    expect(second).toBe(first)
    expect(document.querySelectorAll(SCRIPT_SELECTOR)).toHaveLength(1)
    expect(script?.getAttribute('data-turnstile-load-state')).toBe('loading')
    expect(script?.async).toBe(true)
    expect(script?.defer).toBe(true)

    script?.dispatchEvent(new Event('load'))
    await expect(Promise.all([first, second])).resolves.toEqual([undefined, undefined])
  })

  it('載入失敗時移除 script、清除 singleton Promise，下一次可建立新 script 重試', async () => {
    const { loadTurnstileScript } = await importLoader()
    const first = loadTurnstileScript()
    const firstScript = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR)
    const firstRejection = expect(first).rejects.toThrow('Turnstile 腳本載入失敗')

    firstScript?.dispatchEvent(new Event('error'))
    await firstRejection
    expect(document.querySelector(SCRIPT_SELECTOR)).toBeNull()

    const retry = loadTurnstileScript()
    const retryScript = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR)
    expect(retry).not.toBe(first)
    expect(retryScript).not.toBe(firstScript)

    retryScript?.dispatchEvent(new Event('load'))
    await expect(retry).resolves.toBeUndefined()
  })

  it('遇到沒有 loading marker 的 zombie script 時先移除再重建', async () => {
    const zombie = document.createElement('script')
    zombie.src = SCRIPT_SRC
    document.head.appendChild(zombie)
    const { loadTurnstileScript } = await importLoader()

    const pending = loadTurnstileScript()
    const replacement = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR)

    expect(replacement).not.toBe(zombie)
    expect(zombie.isConnected).toBe(false)
    expect(replacement?.getAttribute('data-turnstile-load-state')).toBe('loading')

    replacement?.dispatchEvent(new Event('load'))
    await expect(pending).resolves.toBeUndefined()
  })
})
