import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useServerAvailabilityStore } from './serverAvailability'

describe('useServerAvailabilityStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('預設假設伺服器可連上', () => {
    const store = useServerAvailabilityStore()

    expect(store.isServerAvailable).toBe(true)
  })

  it('markServerUnavailable／markServerAvailable 切換共用旗標', () => {
    const store = useServerAvailabilityStore()

    store.markServerUnavailable()
    expect(store.isServerAvailable).toBe(false)

    store.markServerAvailable()
    expect(store.isServerAvailable).toBe(true)
  })

  it('跨元件共用同一份狀態：任一處呼叫另一處讀到的值也會跟著變', () => {
    const storeA = useServerAvailabilityStore()
    const storeB = useServerAvailabilityStore()

    storeA.markServerUnavailable()

    expect(storeB.isServerAvailable).toBe(false)
  })
})
