import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp, nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { useThemeStore } from './theme'

const THEME_STORAGE_KEY = 'theme'

describe('useThemeStore', () => {
  let pinia: Pinia

  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('預設 light 並同步 document root class', () => {
    const store = useThemeStore(pinia)

    expect(store.theme).toBe('light')
    expect(store.isDark).toBe(false)
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('toggle 在 light／dark 間切換並移除舊 class', async () => {
    const store = useThemeStore(pinia)

    store.toggleTheme()
    await nextTick()
    expect(store.theme).toBe('dark')
    expect(store.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.classList.contains('light')).toBe(false)

    store.toggleTheme()
    await nextTick()
    expect(store.theme).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('只 persistence theme 並可在新 Pinia hydrate', async () => {
    const store = useThemeStore(pinia)
    store.toggleTheme()
    await nextTick()
    store.$persist()

    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null') as unknown).toEqual({
      theme: 'dark',
    })

    const nextPinia = createPinia()
    nextPinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(nextPinia)
    const hydrated = useThemeStore(nextPinia)
    await nextTick()
    expect(hydrated.theme).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('無效舊 theme 值正規化為 light，不把任意 class 留在 DOM', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ theme: 'sepia' }))

    const store = useThemeStore(pinia)
    await nextTick()

    expect(store.theme).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('sepia')).toBe(false)
  })
})
