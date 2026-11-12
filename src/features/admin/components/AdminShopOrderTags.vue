<script setup lang="ts">
import type { OrderFulfilmentStatus, OrderStatus } from '@/features/shop/types'
import {
  shopFulfilmentLabels,
  shopOrderStatusLabels,
  shouldShowShopFulfilment,
} from '@/features/shop/utils/shopOrderLabels'

defineProps<{
  status: OrderStatus
  fulfilmentStatus: OrderFulfilmentStatus
}>()
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <el-tag
      :type="status === 'paid' ? 'success' : status === 'pending_payment' ? 'warning' : 'info'"
    >
      {{ shopOrderStatusLabels[status] }}
    </el-tag>
    <el-tag v-if="shouldShowShopFulfilment(status)" type="info">
      {{ shopFulfilmentLabels[fulfilmentStatus] }}
    </el-tag>
  </div>
</template>
