<script setup lang="ts">
import type { ProductPublicListRead } from '../types'
import { formatShopPrice } from '../utils/formatShopPrice'

defineProps<{
  visible: boolean
  product: ProductPublicListRead | null
  selectedVariantId: number | null
  quantity: number
}>()
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:selectedVariantId', value: number): void
  (e: 'update:quantity', value: number): void
  (e: 'confirm'): void
}>()
</script>

<template>
  <ElDialog
    :model-value="visible"
    title="選擇商品規格"
    width="min(28rem, 94vw)"
    class="app-custom-dialog"
    :close-on-click-modal="false"
    @update:model-value="emit('update:visible', $event)"
  >
    <div v-if="product" class="space-y-5">
      <p class="font-bold text-(--text-primary)">{{ product.name }}</p>
      <fieldset class="space-y-2">
        <legend class="mb-2 font-semibold">商品規格</legend>
        <label
          v-for="variant in product.variants"
          :key="variant.id"
          class="flex cursor-pointer items-center gap-3 rounded-lg border border-(--border-overlay) p-3"
        >
          <input
            type="radio"
            name="catalog-variant"
            :value="variant.id"
            :checked="selectedVariantId === variant.id"
            class="accent-indigo-600"
            @change="emit('update:selectedVariantId', variant.id)"
          />
          <span class="min-w-0 flex-1 break-words">{{ variant.name }}</span>
          <span>{{ formatShopPrice(variant.price) }}</span>
        </label>
      </fieldset>
      <div class="flex items-center justify-between gap-3">
        <label for="shop-dialog-quantity">數量</label>
        <ElInputNumber
          id="shop-dialog-quantity"
          :model-value="quantity"
          :min="1"
          :max="99"
          :precision="0"
          @update:model-value="emit('update:quantity', $event ?? 1)"
        />
      </div>
    </div>
    <template #footer>
      <button
        type="button"
        class="rounded-lg border border-(--border-overlay) px-4 py-2 text-(--text-primary) hover:bg-(--bg-hover)"
        @click="emit('update:visible', false)"
      >
        取消
      </button>
      <button
        type="button"
        :disabled="selectedVariantId === null"
        class="ml-3 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
        @click="emit('confirm')"
      >
        加入購物車
      </button>
    </template>
  </ElDialog>
</template>
