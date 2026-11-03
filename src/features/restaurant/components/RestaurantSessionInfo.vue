<script setup lang="ts">
import type { CustomerMealSessionRead } from '../types'
import { formatCustomerSession, type CustomerSessionDisplay } from '../utils/customerMenu'

const props = defineProps<{ session: CustomerMealSessionRead }>()
const display = computed<CustomerSessionDisplay>(
  (): CustomerSessionDisplay => formatCustomerSession(props.session),
)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="text-lg font-bold text-gray-900 dark:text-white">
        {{ display.serviceDate }} {{ display.mealType }}
      </h2>
      <span
        v-if="display.dayLabel"
        class="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700 dark:bg-orange-900/40 dark:text-orange-300"
        >{{ display.dayLabel }}</span
      >
    </div>
    <div class="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600 dark:text-gray-300">
      <p>取餐區間：{{ display.pickupWindow }}</p>
      <p>收單截止：{{ display.orderCutoff }}</p>
    </div>
  </div>
</template>
