<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'
import { formatShopPrice } from '@/features/shop/utils/formatShopPrice'
import { shopFulfilmentLabels, shopOrderStatusLabels } from '@/features/shop/utils/shopOrderLabels'
import AdminShopOrderDetailDialog from '../components/AdminShopOrderDetailDialog.vue'
import AdminShopOrderShipDialog from '../components/AdminShopOrderShipDialog.vue'
import AdminShopOrderTags from '../components/AdminShopOrderTags.vue'
import { useAdminShopOrders } from '../composables/useAdminShopOrders'
import type { AdminShopOrderListItem } from '../types'

const {
  orders,
  total,
  queryParams,
  isLoading,
  loadError,
  orderNumberSearch,
  updateOrderNumberSearch,
  handleSearch,
  fetchData,
  changePage,
  detail,
  isDetailVisible,
  isLoadingDetail,
  detailLoadError,
  notice,
  isSubmitting,
  isShipFormVisible,
  openDetail,
  closeDetail,
  reloadDetail,
  openShipForm,
  shipOrder,
  completeOrder,
} = useAdminShopOrders()
</script>

<template>
  <div class="min-w-0 space-y-6">
    <BasePageHeader
      title="訂單管理"
      subtitle="查詢訂單、安排出貨與完成履約"
      icon="🧾"
      theme="indigo"
      layout="center"
    />
    <form class="flex flex-wrap items-center gap-3" @submit.prevent="handleSearch">
      <el-select
        v-model="queryParams.status"
        placeholder="全部付款狀態"
        clearable
        class="w-40!"
        aria-label="依付款狀態篩選訂單"
        @change="handleSearch"
      >
        <el-option
          v-for="(label, value) in shopOrderStatusLabels"
          :key="value"
          :label="label"
          :value="value"
        />
      </el-select>
      <el-select
        v-model="queryParams.fulfilment_status"
        placeholder="全部履約狀態"
        clearable
        class="w-40!"
        aria-label="依履約狀態篩選訂單"
        @change="handleSearch"
      >
        <el-option
          v-for="(label, value) in shopFulfilmentLabels"
          :key="value"
          :label="label"
          :value="value"
        />
      </el-select>
      <el-input
        :model-value="orderNumberSearch"
        :maxlength="32"
        clearable
        class="w-full! sm:w-72!"
        placeholder="訂單編號（前綴搜尋）"
        aria-label="搜尋訂單編號"
        @update:model-value="updateOrderNumberSearch"
      />
      <el-button native-type="submit" type="primary">搜尋</el-button>
    </form>
    <div
      class="relative min-w-0 min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading :active="isLoading" text="正在載入訂單..." theme="indigo" />
      <el-table :data="orders" row-key="order_number" style="width: 100%" @row-click="openDetail">
        <el-table-column label="訂單編號" min-width="220">
          <template #default="{ row }: { row: AdminShopOrderListItem }">
            <el-button
              link
              type="primary"
              :disabled="isSubmitting"
              :aria-label="`查看訂單 ${row.order_number}`"
              @click.stop="openDetail(row)"
              >{{ row.order_number }}</el-button
            >
          </template>
        </el-table-column>
        <el-table-column label="建立時間（台北）" min-width="180">
          <template #default="{ row }: { row: AdminShopOrderListItem }">{{
            formatUtcIsoToTpeDateTime(row.created_at)
          }}</template>
        </el-table-column>
        <el-table-column label="使用者 ID" prop="user_id" width="110" />
        <el-table-column label="摘要" min-width="180">
          <template #default="{ row }: { row: AdminShopOrderListItem }"
            >{{ row.summary }}（共 {{ row.item_count }} 件）</template
          >
        </el-table-column>
        <el-table-column label="總額" min-width="130">
          <template #default="{ row }: { row: AdminShopOrderListItem }">{{
            formatShopPrice(row.total)
          }}</template>
        </el-table-column>
        <el-table-column label="付款／履約狀態" min-width="170">
          <template #default="{ row }: { row: AdminShopOrderListItem }"
            ><AdminShopOrderTags :status="row.status" :fulfilment-status="row.fulfilment_status"
          /></template>
        </el-table-column>
        <el-table-column label="付款期限（台北）" min-width="180">
          <template #default="{ row }: { row: AdminShopOrderListItem }">{{
            row.status === 'pending_payment' ? formatUtcIsoToTpeDateTime(row.payment_deadline) : '—'
          }}</template>
        </el-table-column>
        <template #empty><span /></template>
      </el-table>
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && orders.length === 0"
        title="沒有符合條件的訂單"
        description="可以調整篩選條件再試一次"
      />
    </div>
    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page"
      :current-page="queryParams.page"
      theme="indigo"
      @change="changePage"
    />
    <AdminShopOrderDetailDialog
      :model-value="isDetailVisible"
      :detail="detail"
      :loading="isLoadingDetail"
      :load-error="detailLoadError"
      :submitting="isSubmitting"
      :notice="notice"
      @close="closeDetail"
      @retry="reloadDetail"
      @ship="openShipForm"
      @complete="completeOrder"
    />
    <AdminShopOrderShipDialog
      v-model="isShipFormVisible"
      :loading="isSubmitting"
      @submit="shipOrder"
    />
  </div>
</template>
