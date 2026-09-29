import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

import { useCatalogCanDelete } from './useCatalogCanDelete'

const authMock = vi.hoisted(() => ({
  store: {
    isAdmin: false,
    user: null as { id: number | undefined } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

describe('useCatalogCanDelete', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('localDeletable 有值時優先於線上規則（離線模式由外層決定）', () => {
    authMock.store.isAdmin = true
    authMock.store.user = { id: 7 }

    expect(
      useCatalogCanDelete(
        () => false,
        () => 7,
      ).value,
    ).toBe(false)

    authMock.store.isAdmin = false
    authMock.store.user = { id: 8 }
    expect(
      useCatalogCanDelete(
        () => true,
        () => 7,
      ).value,
    ).toBe(true)
  })

  it('線上規則：管理員可刪任何項目', () => {
    authMock.store.isAdmin = true

    expect(
      useCatalogCanDelete(
        () => undefined,
        () => null,
      ).value,
    ).toBe(true)
  })

  it('L-068：管理員只能刪公開 root；非公開 root（例如他人的 Fork）不顯示刪除，建立者本人不受影響', () => {
    authMock.store.isAdmin = true
    authMock.store.user = { id: 1 }

    expect(
      useCatalogCanDelete(
        () => undefined,
        () => 7,
        () => true,
      ).value,
    ).toBe(true)
    expect(
      useCatalogCanDelete(
        () => undefined,
        () => 7,
        () => false,
      ).value,
    ).toBe(false)
    expect(
      useCatalogCanDelete(
        () => undefined,
        () => 1,
        () => false,
      ).value,
    ).toBe(true)
  })

  it('線上規則：只有建立者本人可刪', () => {
    authMock.store.user = { id: 7 }

    expect(
      useCatalogCanDelete(
        () => undefined,
        () => 7,
      ).value,
    ).toBe(true)
    expect(
      useCatalogCanDelete(
        () => undefined,
        () => 8,
      ).value,
    ).toBe(false)
  })

  it('未登入、使用者缺 id 或項目沒有建立者時不可刪（避免 undefined === undefined 誤判）', () => {
    expect(
      useCatalogCanDelete(
        () => undefined,
        () => 7,
      ).value,
    ).toBe(false)

    authMock.store.user = { id: undefined }
    expect(
      useCatalogCanDelete(
        () => undefined,
        () => undefined,
      ).value,
    ).toBe(false)

    authMock.store.user = { id: 7 }
    expect(
      useCatalogCanDelete(
        () => undefined,
        () => null,
      ).value,
    ).toBe(false)
  })

  it('隨 props 變化重新計算', () => {
    authMock.store.user = { id: 7 }
    const localDeletable = ref<boolean | undefined>(undefined)
    const creatorId = ref<number | null>(8)
    const canDelete = useCatalogCanDelete(
      () => localDeletable.value,
      () => creatorId.value,
    )

    expect(canDelete.value).toBe(false)
    creatorId.value = 7
    expect(canDelete.value).toBe(true)
    localDeletable.value = false
    expect(canDelete.value).toBe(false)
  })
})
