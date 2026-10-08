import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FoodReferenceSnapshot } from '../offline/referenceData'
import { useFoodReferenceData } from './useFoodReferenceData'

const mocks = vi.hoisted(() => ({
  fetchReferenceFromServer: vi.fn(),
  readReferenceMirror: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../offline/referenceData', () => ({
  fetchReferenceFromServer: mocks.fetchReferenceFromServer,
  readReferenceMirror: mocks.readReferenceMirror,
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

const snapshot: FoodReferenceSnapshot = {
  vendors: [
    {
      id: 1,
      code: 'fm',
      name: '全家',
      channel: 'convenience_store',
      channel_label: '超商',
      sort_order: 1,
      is_active: true,
    },
  ],
  categories: [{ id: 2, code: 'drink', name: '飲料', sort_order: 1, is_active: true }],
  options: {
    allergens: [{ value: 'milk', label: '牛奶' }],
    vendor_channels: [{ value: 'convenience_store', label: '超商' }],
  },
}

describe('useFoodReferenceData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('線上模式直接向伺服器取，不讀本機鏡像', async () => {
    mocks.fetchReferenceFromServer.mockResolvedValueOnce(snapshot)
    const state = useFoodReferenceData(() => false)

    await state.load()

    expect(mocks.readReferenceMirror).not.toHaveBeenCalled()
    expect(state.vendors.value).toEqual(snapshot.vendors)
    expect(state.allergenLabels.value).toEqual({ milk: '牛奶' })
    expect(state.vendorChannelMap.value.get(1)).toBe('convenience_store')
  })

  it('本機優先模式讀 Dexie 鏡像，不打 API', async () => {
    mocks.readReferenceMirror.mockResolvedValueOnce(snapshot)
    const state = useFoodReferenceData(() => true)

    await state.load()

    expect(mocks.fetchReferenceFromServer).not.toHaveBeenCalled()
    expect(state.categories.value).toEqual(snapshot.categories)
    expect(state.channelOptions.value).toEqual(snapshot.options.vendor_channels)
  })

  it('載入失敗交給共用錯誤提示，保留既有清單', async () => {
    mocks.fetchReferenceFromServer.mockResolvedValueOnce(snapshot)
    const state = useFoodReferenceData(() => false)
    await state.load()
    const error = new Error('boom')
    mocks.fetchReferenceFromServer.mockRejectedValueOnce(error)

    await state.load()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '廠商與分類載入失敗')
    expect(state.vendors.value).toEqual(snapshot.vendors)
  })
})
