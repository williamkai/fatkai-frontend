<script setup lang="ts">
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import ShopCheckoutSummary from '../components/ShopCheckoutSummary.vue'
import ShopShippingMethodPicker from '../components/ShopShippingMethodPicker.vue'
import ShopShippingAddressPicker from '../components/ShopShippingAddressPicker.vue'
import ShopShippingAddressFormDialog from '../components/ShopShippingAddressFormDialog.vue'
import ShopStoreMapForm from '../components/ShopStoreMapForm.vue'
import { useShopCheckout } from '../composables/useShopCheckout'
import { formatShopPrice } from '../utils/formatShopPrice'

const {
  methods,
  selectedMethodId,
  selectedMethod,
  buyerNote,
  preview,
  unavailableVariants,
  notice,
  methodsError,
  previewError,
  isLoadingMethods,
  isLoadingPreview,
  isSubmitting,
  isEmpty,
  canSubmit,
  addresses,
  storeMap,
  reloadMethods,
  refreshPreview,
  openStoreMap,
  submit,
} = useShopCheckout()
const {
  addresses: addressList,
  selectedAddressId,
  isLoading: isLoadingAddresses,
  isSaving: isSavingAddress,
  notice: addressNotice,
  editorVisible,
  editingAddress,
  pickedStore,
  reload: reloadAddresses,
  openCreate,
  openEdit,
  save: saveAddress,
  remove: removeAddress,
  setDefault,
} = addresses
const { session: mapSession, notice: mapNotice, isLoading: isLoadingMap } = storeMap
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6 pb-32 text-gray-900 xl:pb-10 dark:text-gray-100">
    <header class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-bold">結帳</h1>
      <RouterLink to="/shop/cart" class="font-semibold text-indigo-600 dark:text-indigo-400"
        >返回購物車</RouterLink
      >
    </header>
    <p
      v-if="notice"
      role="alert"
      class="rounded-lg bg-amber-50 p-4 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      {{ notice }}
    </p>
    <div v-if="isEmpty" class="space-y-4 rounded-xl bg-white py-16 text-center dark:bg-zinc-900">
      <p>購物車還是空的</p>
      <RouterLink to="/shop" class="font-semibold text-indigo-600 dark:text-indigo-400"
        >前往商品目錄</RouterLink
      >
    </div>
    <div v-else class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div class="space-y-6">
        <section class="rounded-xl bg-white p-5 dark:bg-zinc-900">
          <p v-if="isLoadingMethods" role="status">正在載入貨運方式...</p>
          <BaseLoadError
            v-else-if="methodsError"
            message="貨運方式載入失敗"
            @retry="reloadMethods"
          />
          <ShopShippingMethodPicker
            v-else
            v-model="selectedMethodId"
            :methods="methods"
            :disabled="isSubmitting || isSavingAddress || isLoadingMap"
          />
        </section>
        <section class="rounded-xl bg-white p-5 dark:bg-zinc-900">
          <template v-if="selectedMethod">
            <p v-if="addressNotice" role="alert" class="mb-3 text-red-600 dark:text-red-400">
              {{ addressNotice }}
              <button
                type="button"
                class="underline"
                :disabled="isLoadingAddresses || isSubmitting"
                @click="reloadAddresses()"
              >
                重新載入
              </button>
            </p>
            <p v-if="mapNotice" role="alert" class="mb-3 text-amber-700 dark:text-amber-300">
              {{ mapNotice }}
            </p>
            <ShopShippingAddressPicker
              v-model="selectedAddressId"
              :method="selectedMethod"
              :addresses="addressList"
              :disabled="isSubmitting || isSavingAddress || isLoadingMap"
              :loading="isLoadingAddresses"
              @create="openCreate"
              @edit="openEdit"
              @remove="removeAddress"
              @set-default="setDefault"
              @pick-store="openStoreMap"
            />
          </template>
          <template v-else
            ><h2 class="mb-3 text-lg font-bold">收件資料</h2>
            <p class="text-sm text-gray-500 dark:text-gray-400">請先選擇貨運方式</p>
            <p v-if="mapNotice" role="alert">{{ mapNotice }}</p></template
          >
        </section>
        <section class="rounded-xl bg-white p-5 dark:bg-zinc-900">
          <label for="shop-buyer-note" class="mb-3 block text-lg font-bold">備註（選填）</label
          ><textarea
            id="shop-buyer-note"
            v-model="buyerNote"
            maxlength="1000"
            rows="4"
            :disabled="isSubmitting || isLoadingMap"
            aria-describedby="shop-buyer-note-count"
            class="w-full rounded-lg border border-gray-300 bg-transparent p-3 dark:border-zinc-600"
          />
          <p id="shop-buyer-note-count" class="text-right text-xs text-gray-500 dark:text-gray-400">
            {{ buyerNote.length }} / 1000
          </p>
        </section>
      </div>
      <ShopCheckoutSummary
        :preview="preview"
        :loading="isLoadingPreview"
        :has-method="!!selectedMethod"
        :unavailable-variants="unavailableVariants"
      >
        <button
          v-if="previewError && !unavailableVariants.length"
          type="button"
          class="text-sm text-indigo-600 underline dark:text-indigo-400"
          :disabled="isLoadingPreview || isSubmitting"
          @click="refreshPreview"
        >
          重新計算金額
        </button>
        <div
          class="fixed inset-x-0 bottom-[calc(var(--site-bottom-nav-height)+env(safe-area-inset-bottom))] z-30 flex items-center gap-4 border-t border-gray-200 bg-white p-4 lg:bottom-0 lg:pb-[max(1rem,env(safe-area-inset-bottom))] xl:static xl:block xl:border-0 xl:bg-transparent xl:p-0 dark:border-zinc-700 dark:bg-zinc-900 xl:dark:bg-transparent"
        >
          <p v-if="preview?.total != null" class="whitespace-nowrap font-bold xl:hidden">
            總計 {{ formatShopPrice(preview.total) }}
          </p>
          <button
            type="button"
            :disabled="!canSubmit"
            class="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            @click="submit"
          >
            {{ isSubmitting ? '送出中...' : '送出訂單' }}
          </button>
        </div>
      </ShopCheckoutSummary>
    </div>
    <ShopShippingAddressFormDialog
      v-if="selectedMethod"
      v-model="editorVisible"
      :kind="selectedMethod.kind"
      :address="editingAddress"
      :store="pickedStore"
      :saving="isSavingAddress"
      :notice="addressNotice"
      @save="saveAddress"
    />
    <ShopStoreMapForm :session="mapSession" @error="mapNotice = $event" />
  </div>
</template>
