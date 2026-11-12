<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'

import { useAdminShopCategory } from '../composables/useAdminShopCategory'
import { useAdminShopImageUpload } from '../composables/useAdminShopImageUpload'
import { useAdminShopProduct } from '../composables/useAdminShopProduct'
import { useAdminShopShippingMethod } from '../composables/useAdminShopShippingMethod'
import type {
  AdminProduct,
  AdminProductCategory,
  AdminProductCreate,
  ProductCategoryFormValue,
  AdminShippingMethod,
  AdminStoreBrand,
  ShippingMethodFormValue,
} from '../types'

const {
  isLoading: isCategoryLoading,
  isSubmitting: isCategorySubmitting,
  categories,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = useAdminShopCategory()

const {
  isLoading: isProductLoading,
  loadError: productLoadError,
  isSubmitting: isProductSubmitting,
  products,
  total: productTotal,
  queryParams: productQuery,
  fetchData: fetchProducts,
  handleSearch: searchProducts,
  changePage: changeProductPage,
  createProduct,
  updateProduct,
  deleteProduct,
  confirmDiscardChanges,
} = useAdminShopProduct()

const { isUploading, uploadImages } = useAdminShopImageUpload()

const {
  isLoading: isShippingLoading,
  loadError: shippingLoadError,
  isSubmitting: isShippingSubmitting,
  shippingMethods,
  fetchShippingMethods,
  createShippingMethod,
  updateShippingMethod,
  deleteShippingMethod,
} = useAdminShopShippingMethod()

const activeTab = ref<'product' | 'category' | 'shipping'>('product')
const createLabel = computed<string>(
  () => ({ product: '商品', category: '分類', shipping: '貨運方式' })[activeTab.value],
)

// ── 商品 ──
const showProductDialog = ref(false)
const editingProduct = ref<AdminProduct | null>(null)

const openCreateProduct = (): void => {
  editingProduct.value = null
  showProductDialog.value = true
}
const openEditProduct = (product: AdminProduct): void => {
  editingProduct.value = product
  showProductDialog.value = true
}

const handleProductSubmit = async (data: AdminProductCreate): Promise<void> => {
  const ok = editingProduct.value
    ? await updateProduct(editingProduct.value.id, data)
    : await createProduct(data)
  if (ok) showProductDialog.value = false
}

const handleProductDiscardRequest = async (): Promise<void> => {
  if (await confirmDiscardChanges()) showProductDialog.value = false
}

const toggleProductListed = (product: AdminProduct, value: boolean): Promise<boolean> =>
  updateProduct(product.id, { is_listed: value })

/** 清單價格欄：所有未刪除規格的價格範圍 */
const priceLabel = (product: AdminProduct): string => {
  const prices = product.variants.map((variant) => variant.price)
  if (prices.length === 0) return '—'
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  return min === max ? `$${min}` : `$${min} – $${max}`
}

// ── 分類 ──
const showCategoryDialog = ref(false)
const editingCategory = ref<AdminProductCategory | null>(null)

const categoryEditData = computed<ProductCategoryFormValue | null>(() => {
  if (!editingCategory.value) return null
  const { name, sort_order, is_active } = editingCategory.value
  return { name, sort_order, is_active }
})

const openCreateCategory = (): void => {
  editingCategory.value = null
  showCategoryDialog.value = true
}
const openEditCategory = (category: AdminProductCategory): void => {
  editingCategory.value = category
  showCategoryDialog.value = true
}

const handleCategorySubmit = async (data: ProductCategoryFormValue): Promise<void> => {
  const ok = editingCategory.value
    ? await updateCategory(editingCategory.value.id, data)
    : await createCategory(data)
  // 分類改名或停用會影響商品清單顯示的分類名稱
  if (ok) {
    showCategoryDialog.value = false
    void fetchProducts()
  }
}

/** 直接在列表切換啟用狀態（停用是仍有商品使用時唯一的下架方式） */
const toggleCategoryActive = (category: AdminProductCategory, value: boolean): Promise<boolean> =>
  updateCategory(category.id, { is_active: value })

// ── 貨運方式 ──
const showShippingDialog = ref(false)
const editingShippingMethod = ref<AdminShippingMethod | null>(null)
const shippingEditData = computed<ShippingMethodFormValue | null>(() => {
  if (!editingShippingMethod.value) return null
  const { name, kind, store_brand, fee, free_shipping_threshold, sort_order, is_active } =
    editingShippingMethod.value
  return { name, kind, store_brand, fee, free_shipping_threshold, sort_order, is_active }
})
const openCreateShippingMethod = (): void => {
  editingShippingMethod.value = null
  showShippingDialog.value = true
}
const openEditShippingMethod = (method: AdminShippingMethod): void => {
  editingShippingMethod.value = method
  showShippingDialog.value = true
}
const handleShippingSubmit = async (data: ShippingMethodFormValue): Promise<void> => {
  const ok = editingShippingMethod.value
    ? await updateShippingMethod(editingShippingMethod.value.id, data)
    : await createShippingMethod(data)
  if (ok) showShippingDialog.value = false
}
const toggleShippingActive = (method: AdminShippingMethod, value: boolean): Promise<boolean> =>
  updateShippingMethod(method.id, { is_active: value })
const storeBrandLabels: Record<AdminStoreBrand, string> = {
  seven_eleven: '7-ELEVEN',
  family_mart: '全家',
  hi_life: '萊爾富',
  ok_mart: 'OK',
}
const moneyLabel = (value: number): string => `NT$ ${value.toLocaleString('en-US')}`

const openCreate = (): void => {
  if (activeTab.value === 'product') openCreateProduct()
  else if (activeTab.value === 'category') openCreateCategory()
  else openCreateShippingMethod()
}

onMounted(() => {
  void fetchCategories()
})
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="商品管理"
      subtitle="維護 Shop 的商品、規格、分類與貨運方式"
      icon="🛍️"
      theme="indigo"
      layout="center"
    />

    <div class="flex items-center justify-between gap-3">
      <el-radio-group v-model="activeTab">
        <el-radio-button label="商品" value="product" />
        <el-radio-button label="分類" value="category" />
        <el-radio-button label="貨運方式" value="shipping" />
      </el-radio-group>
      <el-button type="primary" @click="openCreate"> 新增{{ createLabel }} </el-button>
    </div>

    <template v-if="activeTab === 'product'">
      <div class="flex flex-wrap items-center gap-3">
        <el-select
          v-model="productQuery.category_id"
          placeholder="全部分類"
          clearable
          class="w-44!"
          aria-label="依分類篩選商品"
          @change="searchProducts"
        >
          <el-option
            v-for="category in categories"
            :key="category.id"
            :label="category.name"
            :value="category.id"
          />
        </el-select>
        <el-select
          v-model="productQuery.is_listed"
          placeholder="全部狀態"
          clearable
          class="w-36!"
          aria-label="依上架狀態篩選商品"
          @change="searchProducts"
        >
          <el-option label="已上架" :value="true" />
          <el-option label="未上架" :value="false" />
        </el-select>
      </div>

      <div
        class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <BaseLoading
          :active="isProductLoading || isProductSubmitting"
          text="處理中..."
          theme="indigo"
        />

        <el-table :data="products" row-key="id" style="width: 100%">
          <el-table-column label="封面" width="80">
            <template #default="{ row }">
              <img
                v-if="row.images.length > 0"
                :src="resolveApiUrl(row.images[0].url)"
                :alt="`${row.name} 的封面`"
                class="h-12 w-12 rounded object-cover"
              />
              <span v-else class="text-xs text-gray-400">無圖</span>
            </template>
          </el-table-column>
          <el-table-column label="名稱" prop="name" min-width="160" />
          <el-table-column label="分類" prop="category_name" min-width="110" />
          <el-table-column label="價格" min-width="120">
            <template #default="{ row }">{{ priceLabel(row) }}</template>
          </el-table-column>
          <el-table-column label="規格數" width="80" align="center">
            <template #default="{ row }">{{ row.variants.length }}</template>
          </el-table-column>
          <el-table-column label="上架" width="90" align="center">
            <template #default="{ row }">
              <el-switch
                :model-value="row.is_listed"
                :aria-label="`切換商品 ${row.name} 的上架狀態`"
                @change="
                  (value: string | number | boolean) => toggleProductListed(row, value === true)
                "
              />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" align="right">
            <template #default="{ row }">
              <el-button size="small" @click="openEditProduct(row)">編輯</el-button>
              <el-button size="small" type="danger" plain @click="deleteProduct(row)">
                刪除
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <BaseLoadError v-if="!isProductLoading && productLoadError" @retry="fetchProducts" />
        <BaseEmptyState
          v-else-if="!isProductLoading && products.length === 0"
          title="還沒有商品"
          description="可以按右上角新增；需先建立至少一個商品分類"
        />
      </div>

      <BasePagination
        v-if="productTotal > 0"
        :total="productTotal"
        :page-size="productQuery.per_page"
        :current-page="productQuery.page"
        theme="indigo"
        @change="changeProductPage"
      />
    </template>

    <div
      v-else-if="activeTab === 'category'"
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading
        :active="isCategoryLoading || isCategorySubmitting"
        text="處理中..."
        theme="indigo"
      />

      <el-table :data="categories" row-key="id" style="width: 100%">
        <el-table-column label="名稱" prop="name" min-width="160" />
        <el-table-column label="排序" prop="sort_order" width="80" />
        <el-table-column label="啟用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.is_active"
              :aria-label="`切換分類 ${row.name} 的啟用狀態`"
              @change="
                (value: string | number | boolean) => toggleCategoryActive(row, value === true)
              "
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEditCategory(row)">編輯</el-button>
            <el-button size="small" type="danger" plain @click="deleteCategory(row)">
              刪除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <BaseEmptyState
        v-if="!isCategoryLoading && categories.length === 0"
        title="還沒有商品分類"
        description="可以按右上角新增"
      />
    </div>

    <div
      v-else
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading
        :active="isShippingLoading || isShippingSubmitting"
        text="處理中..."
        theme="indigo"
      />
      <el-table :data="shippingMethods" row-key="id" style="width: 100%">
        <el-table-column label="名稱" prop="name" min-width="150" />
        <el-table-column label="種類" min-width="100">
          <template #default="{ row }">{{
            row.kind === 'home_delivery' ? '宅配' : '超商取貨'
          }}</template>
        </el-table-column>
        <el-table-column label="超商品牌" min-width="110">
          <template #default="{ row }: { row: AdminShippingMethod }">{{
            row.store_brand ? storeBrandLabels[row.store_brand] : '—'
          }}</template>
        </el-table-column>
        <el-table-column label="運費" min-width="120">
          <template #default="{ row }">{{ moneyLabel(row.fee) }}</template>
        </el-table-column>
        <el-table-column label="免運門檻" min-width="180">
          <template #default="{ row }">{{
            row.free_shipping_threshold === null
              ? '—'
              : `滿 ${moneyLabel(row.free_shipping_threshold)} 免運`
          }}</template>
        </el-table-column>
        <el-table-column label="排序" prop="sort_order" width="80" />
        <el-table-column label="啟用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.is_active"
              :disabled="isShippingSubmitting"
              :aria-label="`切換貨運方式 ${row.name} 的啟用狀態`"
              @change="
                (value: string | number | boolean) => toggleShippingActive(row, value === true)
              "
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEditShippingMethod(row)">編輯</el-button>
            <el-button size="small" type="danger" plain @click="deleteShippingMethod(row)"
              >刪除</el-button
            >
          </template>
        </el-table-column>
      </el-table>
      <BaseLoadError v-if="!isShippingLoading && shippingLoadError" @retry="fetchShippingMethods" />
      <BaseEmptyState
        v-else-if="!isShippingLoading && shippingMethods.length === 0"
        title="還沒有貨運方式"
        description="可以按右上角新增"
      />
    </div>

    <AdminShopProductFormDialog
      v-model="showProductDialog"
      :product="editingProduct"
      :categories="categories"
      :upload-images="uploadImages"
      :uploading="isUploading"
      :loading="isProductSubmitting"
      @submit="handleProductSubmit"
      @discard-request="handleProductDiscardRequest"
    />
    <AdminShopCategoryFormDialog
      v-model="showCategoryDialog"
      :edit-data="categoryEditData"
      :loading="isCategorySubmitting"
      @submit="handleCategorySubmit"
    />
    <AdminShopShippingMethodFormDialog
      v-model="showShippingDialog"
      :edit-data="shippingEditData"
      :loading="isShippingSubmitting"
      @submit="handleShippingSubmit"
    />
  </div>
</template>
