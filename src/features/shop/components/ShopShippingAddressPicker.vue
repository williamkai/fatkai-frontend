<script setup lang="ts">
import type { ShippingAddressRead, ShippingMethodPublicRead } from '../types'
import { shopStoreBrandLabels } from '../utils/shopOrderLabels'

defineProps<{
  method: ShippingMethodPublicRead
  addresses: ShippingAddressRead[]
  modelValue: number | null
  disabled: boolean
  loading: boolean
}>()
defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'create'): void
  (e: 'pickStore'): void
  (e: 'edit', address: ShippingAddressRead): void
  (e: 'remove', address: ShippingAddressRead): void
  (e: 'setDefault', address: ShippingAddressRead): void
}>()
</script>

<template>
  <fieldset :disabled="disabled || loading" class="space-y-3" :aria-busy="loading">
    <legend class="mb-3 text-lg font-bold">收件資料</legend>
    <p v-if="loading" role="status">正在載入收件資料...</p>
    <p v-else-if="!addresses.length" class="text-sm text-gray-500 dark:text-gray-400">
      尚無符合此貨運方式的收件資料。
    </p>
    <article
      v-for="address in addresses"
      :key="address.id"
      class="space-y-3 rounded-lg border border-gray-200 p-4 dark:border-zinc-700"
    >
      <label class="flex cursor-pointer items-start gap-3">
        <input
          type="radio"
          name="shipping-address"
          :value="address.id"
          :checked="modelValue === address.id"
          class="mt-1"
          @change="$emit('update:modelValue', address.id)"
        />
        <span class="min-w-0 space-y-1">
          <span class="block font-semibold"
            >{{ address.recipient_name }}
            <span v-if="address.is_default" class="text-xs text-indigo-600 dark:text-indigo-400"
              >預設</span
            ></span
          >
          <span class="block">{{ address.recipient_phone }}</span>
          <span v-if="address.kind === 'home_delivery'" class="block break-words"
            >{{ address.postal_code }} {{ address.city }}{{ address.district
            }}{{ address.address_line }}</span
          >
          <template v-else
            ><span class="block"
              >{{ address.store_brand ? shopStoreBrandLabels[address.store_brand] : '' }}
              {{ address.store_name }}</span
            ><span class="block break-words">{{ address.store_address }}</span></template
          >
        </span>
      </label>
      <div class="flex flex-wrap gap-4 text-sm">
        <button
          type="button"
          class="text-indigo-600 hover:underline dark:text-indigo-400"
          @click="$emit('edit', address)"
        >
          編輯
        </button>
        <button
          v-if="!address.is_default"
          type="button"
          class="text-indigo-600 hover:underline dark:text-indigo-400"
          @click="$emit('setDefault', address)"
        >
          設為預設
        </button>
        <button
          type="button"
          class="text-red-600 hover:underline dark:text-red-400"
          @click="$emit('remove', address)"
        >
          刪除
        </button>
      </div>
    </article>
    <button
      v-if="method.kind === 'home_delivery'"
      type="button"
      class="rounded-lg border border-indigo-500 px-4 py-2 text-indigo-600 dark:text-indigo-400"
      @click="$emit('create')"
    >
      新增地址
    </button>
    <p
      v-else-if="method.store_brand === 'ok_mart'"
      role="note"
      class="text-sm text-gray-600 dark:text-gray-300"
    >
      OK 超商目前無法透過地圖選擇門市，可使用已儲存的門市收件資料。
    </p>
    <button
      v-else
      type="button"
      class="rounded-lg border border-indigo-500 px-4 py-2 text-indigo-600 dark:text-indigo-400"
      @click="$emit('pickStore')"
    >
      選擇門市
    </button>
  </fieldset>
</template>
