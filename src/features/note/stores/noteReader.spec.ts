import { createPinia, setActivePinia, type Pinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  NOTE_FONT_SIZE_REM_DEFAULT,
  NOTE_FONT_SIZE_REM_MAX,
  NOTE_FONT_SIZE_REM_MIN,
} from '@/features/note/constants/noteReaderFont'
import { useNoteReaderStore } from './noteReader'

const STORAGE_KEY = 'noteReader'

describe('useNoteReaderStore', () => {
  let pinia: Pinia

  beforeEach(() => {
    localStorage.clear()
    pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('預設字級與 CSS rem 格式一致', () => {
    const store = useNoteReaderStore(pinia)

    expect(store.fontSizeRem).toBe(NOTE_FONT_SIZE_REM_DEFAULT)
    expect(store.contentFontSize).toBe('1.15rem')
  })

  it('setFontSizeRem 依步進與上下界正規化', () => {
    const store = useNoteReaderStore(pinia)

    store.setFontSizeRem(0.1)
    expect(store.fontSizeRem).toBe(NOTE_FONT_SIZE_REM_MIN)

    store.setFontSizeRem(3)
    expect(store.fontSizeRem).toBe(NOTE_FONT_SIZE_REM_MAX)

    store.setFontSizeRem(1.139)
    expect(store.fontSizeRem).toBe(1.15)
  })

  it('persistence 寫回並 hydrate fontSizeRem', () => {
    const store = useNoteReaderStore(pinia)
    store.setFontSizeRem(1.3)
    store.$persist()

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown).toEqual({
      fontSizeRem: 1.3,
    })

    const nextPinia = createPinia()
    nextPinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(nextPinia)
    const hydrated = useNoteReaderStore(nextPinia)
    expect(hydrated.fontSizeRem).toBe(1.3)
  })

  it('舊 fontSizeKey 遷移為 rem 並移除 legacy 欄位', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ fontSizeKey: 'lg' }))

    const store = useNoteReaderStore(pinia)
    store.$persist()

    expect(store.fontSizeRem).toBe(1.3)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown).toEqual({
      fontSizeRem: 1.3,
    })
  })

  it('無效 persisted 值回到預設', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ fontSizeRem: 'large', fontSizeKey: 'invalid' }),
    )

    const store = useNoteReaderStore(pinia)

    expect(store.fontSizeRem).toBe(NOTE_FONT_SIZE_REM_DEFAULT)
  })
})
