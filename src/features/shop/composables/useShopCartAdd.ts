import type { Ref } from 'vue'
import { useShopCartStore } from '../stores/shopCart'
import type { ProductPublicListRead } from '../types'

export interface UseShopCartAddReturn {
  quantity: Ref<number>
  dialogVisible: Ref<boolean>
  selectionProduct: Ref<ProductPublicListRead | null>
  selectedVariantId: Ref<number | null>
  handleAddProduct: (product: ProductPublicListRead) => void
  addVariant: (variantId: number, quantity: number) => void
  confirmSelection: () => void
}

export function useShopCartAdd(): UseShopCartAddReturn {
  const cart = useShopCartStore()
  const quantity = ref(1)
  const dialogVisible = ref(false)
  const selectionProduct = ref<ProductPublicListRead | null>(null)
  const selectedVariantId = ref<number | null>(null)

  const addVariant = (variantId: number, amount: number): void => {
    if (cart.add(variantId, amount)) {
      ElMessage.success({ message: '已加入購物車', duration: 1500 })
    }
  }
  const handleAddProduct = (product: ProductPublicListRead): void => {
    const first = product.variants[0]
    if (!first) return
    if (product.variants.length === 1) {
      addVariant(first.id, 1)
      return
    }
    selectionProduct.value = product
    selectedVariantId.value = first.id
    quantity.value = 1
    dialogVisible.value = true
  }
  const confirmSelection = (): void => {
    const variant = selectionProduct.value?.variants.find(
      (item): boolean => item.id === selectedVariantId.value,
    )
    if (!variant) return
    addVariant(variant.id, quantity.value)
    dialogVisible.value = false
  }

  return {
    quantity,
    dialogVisible,
    selectionProduct,
    selectedVariantId,
    handleAddProduct,
    addVariant,
    confirmSelection,
  }
}
