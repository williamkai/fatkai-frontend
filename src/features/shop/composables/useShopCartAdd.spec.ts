import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useShopCartStore } from '../stores/shopCart'
import { createProductListItem } from '../test/fixtures'
import { useShopCartAdd } from './useShopCartAdd'

const mocks = vi.hoisted(() => ({ success: vi.fn() }))
vi.mock('element-plus', () => ({ ElMessage: { success: mocks.success } }))
let pinia: Pinia
beforeEach((): void => {
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
})
afterEach((): void => {
  disposePinia(pinia)
})

describe('useShopCartAdd', (): void => {
  it('單規格一鍵加入 1 件並只給一則短成功回饋', (): void => {
    const state = useShopCartAdd()
    const product = createProductListItem()
    product.variants = product.variants.slice(0, 1)
    state.handleAddProduct(product)
    expect(useShopCartStore().items).toEqual([{ variantId: 10, quantity: 1 }])
    expect(state.dialogVisible.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith({
      message: '已加入購物車',
      duration: 1500,
    })
  })

  it('多規格先選擇，確認才加入所選規格與數量；下次打開重設', (): void => {
    const state = useShopCartAdd()
    state.handleAddProduct(createProductListItem())
    expect(state.dialogVisible.value).toBe(true)
    expect(useShopCartStore().items).toEqual([])
    state.selectedVariantId.value = 11
    state.quantity.value = 3
    state.confirmSelection()
    expect(useShopCartStore().items).toEqual([{ variantId: 11, quantity: 3 }])
    expect(state.dialogVisible.value).toBe(false)
    expect(useShopCartStore().addRevision).toBe(1)
    state.handleAddProduct(createProductListItem())
    expect(state.quantity.value).toBe(1)
    expect(state.selectedVariantId.value).toBe(10)
  })

  it('取消、不存在的規格與沒有規格的商品不加入；詳情可直接加入指定數量', (): void => {
    const state = useShopCartAdd()
    state.handleAddProduct(createProductListItem({ variants: [] }))
    expect(state.dialogVisible.value).toBe(false)
    state.handleAddProduct(createProductListItem())
    state.dialogVisible.value = false
    expect(useShopCartStore().items).toEqual([])
    state.selectedVariantId.value = 999
    state.confirmSelection()
    expect(mocks.success).not.toHaveBeenCalled()
    state.addVariant(10, 5)
    state.addVariant(10, 99)
    state.addVariant(0, 1)
    expect(useShopCartStore().items).toEqual([{ variantId: 10, quantity: 99 }])
    expect(mocks.success).toHaveBeenCalledTimes(2)
  })
})
