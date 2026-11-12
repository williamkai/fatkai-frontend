<script setup lang="ts">
import type { ShippingMethodPublicRead } from '../types'
import { formatShopPrice } from '../utils/formatShopPrice'

defineProps<{ methods: ShippingMethodPublicRead[]; modelValue: number | null; disabled: boolean }>()
defineEmits<{ (e: 'update:modelValue', value: number): void }>()
</script>

<template>
  <fieldset :disabled="disabled" class="space-y-3">
    <legend class="mb-3 text-lg font-bold">貨運方式</legend>
    <label
      v-for="method in methods"
      :key="method.id"
      class="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4 dark:border-zinc-700"
    >
      <input
        type="radio"
        name="shipping-method"
        :value="method.id"
        :checked="modelValue === method.id"
        class="mt-1"
        @change="$emit('update:modelValue', method.id)"
      />
      <span class="flex-1"
        ><span class="font-semibold">{{ method.name }}</span
        ><span
          v-if="method.free_shipping_threshold !== null"
          class="mt-1 block text-sm text-gray-500 dark:text-gray-400"
          >滿 {{ formatShopPrice(method.free_shipping_threshold) }} 免運</span
        ></span
      >
      <span>{{ formatShopPrice(method.fee) }}</span>
    </label>
    <p v-if="!methods.length" class="text-sm text-gray-500 dark:text-gray-400">
      目前沒有可用的貨運方式。
    </p>
  </fieldset>
</template>
