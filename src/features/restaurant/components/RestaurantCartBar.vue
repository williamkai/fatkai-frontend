<script setup lang="ts">
import type { CartRead } from '../types'
import { formatCartCountdown, isCartUrgent } from '../utils/cart'

defineProps<{ cart: CartRead; now: number }>()
const emit = defineEmits<{ (e: 'open'): void }>()
</script>

<template>
  <aside
    class="fixed inset-x-0 bottom-[calc(var(--site-bottom-nav-height)+env(safe-area-inset-bottom))] z-30 border-t border-orange-200 bg-white px-4 py-3 shadow-lg lg:bottom-0 dark:border-zinc-700 dark:bg-zinc-900"
    aria-label="購物車摘要"
  >
    <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
      <p class="font-bold">
        已選 {{ cart.total_quantity }} 份．${{ cart.total_amount }}．<span
          :class="{ 'text-red-600': isCartUrgent(cart.expires_at, now) }"
          >保留剩 {{ formatCartCountdown(cart.expires_at, now) }}</span
        >
      </p>
      <el-button type="primary" @click="emit('open')">查看購物車</el-button>
    </div>
  </aside>
</template>
