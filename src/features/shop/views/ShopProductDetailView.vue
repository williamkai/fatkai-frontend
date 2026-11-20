<script setup lang="ts">
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import ShopProductGallery from '../components/ShopProductGallery.vue'
import ShopCartShell from '../components/ShopCartShell.vue'
import { useShopProductDetail } from '../composables/useShopProductDetail'
import { useShopCartAdd } from '../composables/useShopCartAdd'
import { formatShopPrice } from '../utils/formatShopPrice'

const {
  product,
  isLoading,
  loadError,
  isNotFound,
  selectedVariantId,
  selectedVariant,
  quantity,
  fetchProduct,
} = useShopProductDetail()
const { addVariant } = useShopCartAdd()
</script>

<template>
  <ShopCartShell>
    <div class="mx-auto max-w-6xl space-y-6 pb-10">
      <RouterLink
        :to="{ name: 'ShopProductList' }"
        class="inline-block text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
      >
        返回商品目錄
      </RouterLink>
      <div class="relative min-h-100" :aria-busy="isLoading">
        <BaseLoading :active="isLoading" />
        <BaseEmptyState
          v-if="!isLoading && isNotFound"
          title="找不到此商品"
          description="商品可能已下架，歡迎返回目錄瀏覽其他商品"
        />
        <BaseLoadError v-else-if="!isLoading && loadError" @retry="fetchProduct" />
        <article v-else-if="!isLoading && product" class="grid gap-8 lg:grid-cols-2">
          <ShopProductGallery
            :key="product.id"
            :images="product.images"
            :product-name="product.name"
          />
          <div
            class="space-y-6 rounded-2xl border border-gray-100 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900"
          >
            <header class="space-y-3">
              <p class="text-sm font-semibold text-gray-500 dark:text-gray-400">
                {{ product.category_name }}
              </p>
              <h1 class="break-words text-3xl font-extrabold text-gray-900 dark:text-white">
                {{ product.name }}
              </h1>
              <p
                v-if="selectedVariant"
                aria-live="polite"
                class="text-2xl font-bold text-indigo-600 dark:text-indigo-400"
              >
                {{ formatShopPrice(selectedVariant.price) }}
              </p>
            </header>
            <fieldset class="space-y-3">
              <legend class="font-bold text-gray-700 dark:text-gray-200">商品規格</legend>
              <label
                v-for="variant in product.variants"
                :key="variant.id"
                class="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-gray-700 dark:text-gray-200"
                :class="
                  selectedVariantId === variant.id
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50'
                    : 'border-gray-200 dark:border-zinc-700'
                "
              >
                <input
                  v-model="selectedVariantId"
                  type="radio"
                  name="shop-product-variant"
                  :value="variant.id"
                  class="accent-indigo-600"
                />
                <span class="flex-1 break-words">{{ variant.name }}</span>
                <span class="shrink-0 font-semibold">{{ formatShopPrice(variant.price) }}</span>
              </label>
            </fieldset>
            <div class="flex flex-wrap items-center gap-3">
              <label for="shop-detail-quantity">數量</label>
              <ElInputNumber
                id="shop-detail-quantity"
                :model-value="quantity"
                @update:model-value="quantity = $event ?? 1"
                :min="1"
                :max="99"
                :precision="0"
              />
              <button
                type="button"
                :disabled="!selectedVariant"
                class="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                @click="selectedVariant && addVariant(selectedVariant.id, quantity)"
              >
                加入購物車
              </button>
            </div>
            <section class="space-y-3">
              <h2 class="font-bold text-gray-700 dark:text-gray-200">商品介紹</h2>
              <p class="whitespace-pre-wrap break-words text-gray-600 dark:text-gray-300">
                {{ product.description || '尚無商品介紹' }}
              </p>
            </section>
          </div>
        </article>
      </div>
    </div>
  </ShopCartShell>
</template>
