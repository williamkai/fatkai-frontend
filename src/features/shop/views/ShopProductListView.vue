<script setup lang="ts">
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import ShopProductCard from '../components/ShopProductCard.vue'
import ShopCartShell from '../components/ShopCartShell.vue'
import ShopVariantDialog from '../components/ShopVariantDialog.vue'
import { useShopProductList } from '../composables/useShopProductList'
import { useShopCartAdd } from '../composables/useShopCartAdd'

const {
  products,
  total,
  queryParams,
  isLoading,
  loadError,
  fetchProducts,
  changePage,
  categories,
  isCategoryLoading,
  categoryLoadError,
  fetchCategories,
  handleCategoryFilter,
  viewMode,
  setViewMode,
} = useShopProductList()
const {
  quantity,
  dialogVisible,
  selectionProduct,
  selectedVariantId,
  handleAddProduct,
  confirmSelection,
} = useShopCartAdd()
</script>

<template>
  <ShopCartShell>
    <div class="mx-auto max-w-7xl space-y-5 pb-10">
      <header class="flex items-center justify-between gap-3">
        <h1
          class="flex items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl dark:text-gray-100"
        >
          <img src="/images/shop/supermarket.png" alt="" class="h-8 w-8" />商品目錄
        </h1>
        <div
          role="group"
          aria-label="商品檢視模式"
          class="flex rounded-lg border border-gray-200 p-1 dark:border-zinc-700"
        >
          <button
            v-for="mode in ['card', 'list'] as const"
            :key="mode"
            type="button"
            :aria-pressed="viewMode === mode"
            class="rounded-md px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-indigo-500"
            :class="
              viewMode === mode ? 'bg-indigo-600 text-white' : 'text-gray-600 dark:text-gray-300'
            "
            @click="setViewMode(mode)"
          >
            {{ mode === 'card' ? '卡片' : '列表' }}
          </button>
        </div>
      </header>
      <div class="gap-6 lg:grid lg:grid-cols-[10rem_minmax(0,1fr)]">
        <section aria-label="商品分類" class="mb-5 space-y-3 lg:mb-0">
          <p
            v-if="isCategoryLoading"
            role="status"
            class="text-sm text-gray-500 dark:text-gray-400"
          >
            分類載入中...
          </p>
          <BaseLoadError
            v-else-if="categoryLoadError"
            message="商品分類暫時無法載入"
            @retry="fetchCategories"
          />
          <div class="flex gap-2 overflow-x-auto pb-2 lg:sticky lg:top-24 lg:flex-col">
            <button
              type="button"
              :aria-pressed="queryParams.category_id === undefined"
              class="shrink-0 rounded-lg border px-4 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-indigo-500"
              :class="
                queryParams.category_id === undefined
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-gray-200 bg-white text-gray-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-300'
              "
              @click="handleCategoryFilter('')"
            >
              全部
            </button>
            <button
              v-for="category in categories"
              :key="category.id"
              type="button"
              :aria-pressed="queryParams.category_id === category.id"
              class="shrink-0 rounded-lg border px-4 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-indigo-500"
              :class="
                queryParams.category_id === category.id
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-gray-200 bg-white text-gray-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-300'
              "
              @click="handleCategoryFilter(String(category.id))"
            >
              {{ category.name }}
            </button>
          </div>
        </section>
        <div class="min-w-0 space-y-5">
          <div class="relative min-h-100" :aria-busy="isLoading">
            <BaseLoading :active="isLoading" />
            <BaseLoadError v-if="!isLoading && loadError" @retry="fetchProducts" />
            <BaseEmptyState
              v-else-if="!isLoading && products.length === 0"
              title="目前沒有商品"
              description="可以切換分類，稍後再來看看"
            />
            <ul
              v-else-if="!isLoading"
              :class="
                viewMode === 'card'
                  ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
                  : 'space-y-3'
              "
            >
              <li v-for="product in products" :key="product.id" class="min-w-0">
                <ShopProductCard :product="product" :mode="viewMode" @add="handleAddProduct" />
              </li>
            </ul>
          </div>
          <BasePagination
            v-if="!isLoading && !loadError && total > 0"
            :total="total"
            :page-size="queryParams.per_page"
            :current-page="queryParams.page"
            @change="changePage"
          />
        </div>
      </div>
    </div>
    <ShopVariantDialog
      v-model:visible="dialogVisible"
      v-model:selected-variant-id="selectedVariantId"
      v-model:quantity="quantity"
      :product="selectionProduct"
      @confirm="confirmSelection"
    />
  </ShopCartShell>
</template>
