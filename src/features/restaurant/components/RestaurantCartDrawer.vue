<script setup lang="ts">
import { useMediaQuery } from '@/core/device/useMediaQuery'
import type {
  CartItemRead,
  CartRead,
  CustomerMealSessionMenuRead,
  CustomerMenuEntryRead,
  MyCartsRead,
} from '../types'
import {
  cartAdditionBlock,
  formatCartCountdown,
  isCartUrgent,
  maxCartItemQuantity,
} from '../utils/cart'

const props = defineProps<{
  visible: boolean
  cart: CartRead
  carts: MyCartsRead
  menu: CustomerMealSessionMenuRead
  now: number
  disabled: boolean
  resetKey?: number
}>()
const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void
  (e: 'update:quantity', entryId: number, quantity: number): void
}>()
const mobile = useMediaQuery('(max-width: 767px)')
function entryFor(item: CartItemRead): CustomerMenuEntryRead | undefined {
  return props.menu.items.find((entry) => entry.id === item.meal_session_item_id)
}
function maxFor(item: CartItemRead): number {
  const entry = entryFor(item)
  if (!entry || cartAdditionBlock(props.menu, entry, props.carts, props.now).blocked)
    return item.quantity
  return maxCartItemQuantity(entry, item.quantity, props.carts)
}
function updateQuantity(id: number, quantity: number | undefined): void {
  if (quantity !== undefined) emit('update:quantity', id, quantity)
}
</script>

<template>
  <el-drawer
    :model-value="visible"
    title="購物車"
    :direction="mobile ? 'btt' : 'rtl'"
    :size="mobile ? '90%' : '480px'"
    @update:model-value="emit('update:visible', $event)"
  >
    <div class="flex min-w-0 flex-col gap-4">
      <div
        v-for="item in cart.items"
        :key="item.meal_session_item_id"
        class="flex min-w-0 flex-col gap-2 border-b border-gray-200 pb-4 dark:border-zinc-700"
      >
        <div class="flex flex-wrap justify-between gap-2">
          <strong class="break-all">{{ item.name }}</strong
          ><span>單價 ${{ item.price }}．小計 ${{ item.subtotal }}</span>
        </div>
        <p
          v-if="!item.is_open_for_new || entryFor(item)?.is_open_for_new === false"
          class="text-sm text-orange-700"
        >
          已停止供應，只能減少
        </p>
        <div class="flex flex-wrap items-center gap-2">
          <el-input-number
            :key="`${item.quantity}:${disabled}:${resetKey}`"
            :model-value="item.quantity"
            :min="0"
            :max="maxFor(item)"
            :step="1"
            :precision="0"
            :disabled="disabled"
            :aria-label="`${item.name}份數`"
            @change="updateQuantity(item.meal_session_item_id, $event)"
          />
          <el-button
            :disabled="disabled"
            @click="emit('update:quantity', item.meal_session_item_id, 0)"
            >移除</el-button
          >
        </div>
      </div>
      <p>份數合計 {{ cart.total_quantity }} 份．金額合計 ${{ cart.total_amount }}</p>
      <div aria-label="營養加總" class="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        <span>熱量 {{ cart.nutrition_total.calories.toFixed(1) }} kcal</span
        ><span>蛋白質 {{ cart.nutrition_total.protein.toFixed(2) }} g</span
        ><span>脂肪 {{ cart.nutrition_total.fat.toFixed(2) }} g</span
        ><span>碳水 {{ cart.nutrition_total.carbohydrates.toFixed(2) }} g</span
        ><span>鈉 {{ cart.nutrition_total.sodium }} mg</span>
      </div>
      <p>
        所有購物車合計 {{ carts.total_quantity }}／{{ carts.max_total_quantity }} 份，還能加
        {{ Math.max(0, carts.max_total_quantity - carts.total_quantity) }} 份
      </p>
      <p :class="{ 'text-red-600': isCartUrgent(cart.expires_at, now) }">
        保留剩 {{ formatCartCountdown(cart.expires_at, now) }}
      </p>
    </div>
  </el-drawer>
</template>
