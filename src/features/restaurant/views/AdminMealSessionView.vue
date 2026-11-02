<script setup lang="ts">
import { formatUtcIsoToTpeDateTime, formatUtcIsoToTpeHm } from '@/core/utils/date'

import AdminMealSessionFormDialog from '../components/AdminMealSessionFormDialog.vue'
import AdminMealSessionToolbar from '../components/AdminMealSessionToolbar.vue'
import { useAdminMealSessionPage } from '../composables/useAdminMealSessionPage'
import { MEAL_SESSION_PAGE_SIZE, MEAL_TYPE_LABELS } from '../constants/mealSession'

const {
  rows,
  total,
  isLoading,
  loadError,
  isSubmitting,
  isOpening,
  queryParams,
  fetchData,
  handleSearch,
  changePage,
  publishSession,
  closeSession,
  cancelSession,
  deleteSession,
  showDialog,
  editingSession,
  openCreate,
  openEdit,
  handleSubmit,
} = useAdminMealSessionPage()
const router = useRouter()

const weekday = (ymd: string): string =>
  new Intl.DateTimeFormat('zh-TW', { weekday: 'short', timeZone: 'Asia/Taipei' }).format(
    new Date(`${ymd}T00:00:00+08:00`),
  )
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="訂購餐次"
      subtitle="設定供餐日期、收單截止與可取餐區間"
      icon="🗓️"
      theme="orange"
      layout="center"
    />
    <div class="flex flex-wrap items-center justify-between gap-3">
      <AdminMealSessionToolbar
        :start-date="queryParams.start_date"
        :end-date="queryParams.end_date"
        :status="queryParams.status ?? null"
        :meal-type="queryParams.meal_type ?? null"
        :order="queryParams.order ?? 'asc'"
        @update:start-date="queryParams.start_date = $event"
        @update:end-date="queryParams.end_date = $event"
        @update:status="queryParams.status = $event"
        @update:meal-type="queryParams.meal_type = $event"
        @update:order="queryParams.order = $event"
        @search="handleSearch"
      />
      <el-button type="primary" :disabled="isSubmitting || isOpening" @click="openCreate"
        >新增訂購餐次</el-button
      >
    </div>
    <div
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading
        :active="isLoading || isSubmitting || isOpening"
        text="處理中..."
        theme="orange"
      />
      <el-table v-if="rows.length > 0" :data="rows" row-key="id" style="width: 100%">
        <el-table-column label="供餐日" min-width="175">
          <template #default="{ row }">
            <span :class="{ 'text-gray-400': row.status === 'cancelled' }"
              >{{ row.service_date }}（{{ weekday(row.service_date) }}）</span
            >
          </template>
        </el-table-column>
        <el-table-column label="餐別" width="80">
          <template #default="{ row }"
            ><span :class="{ 'text-gray-400': row.status === 'cancelled' }">{{
              MEAL_TYPE_LABELS[row.meal_type as keyof typeof MEAL_TYPE_LABELS]
            }}</span></template
          >
        </el-table-column>
        <el-table-column label="狀態" min-width="145">
          <template #default="{ row }"
            ><el-tag :type="row.actions.badgeType">{{ row.actions.badge }}</el-tag></template
          >
        </el-table-column>
        <el-table-column label="收單截止" min-width="160">
          <template #default="{ row }"
            ><span :class="{ 'text-gray-400': row.status === 'cancelled' }">{{
              formatUtcIsoToTpeDateTime(row.order_cutoff_at)
            }}</span></template
          >
        </el-table-column>
        <el-table-column label="取餐區間" width="135">
          <template #default="{ row }"
            ><span :class="{ 'text-gray-400': row.status === 'cancelled' }"
              >{{ formatUtcIsoToTpeHm(row.pickup_start_at) }}～{{
                formatUtcIsoToTpeHm(row.pickup_end_at)
              }}</span
            ></template
          >
        </el-table-column>
        <el-table-column label="更新時間" min-width="160">
          <template #default="{ row }"
            ><span :class="{ 'text-gray-400': row.status === 'cancelled' }">{{
              formatUtcIsoToTpeDateTime(row.updated_at)
            }}</span></template
          >
        </el-table-column>
        <el-table-column label="操作" min-width="325" align="right">
          <template #default="{ row }">
            <el-button
              size="small"
              @click="
                router.push({ name: 'admin-restaurant-session-items', params: { id: row.id } })
              "
              >菜色</el-button
            >
            <el-button
              v-if="row.actions.edit"
              size="small"
              :disabled="isSubmitting || isOpening"
              @click="openEdit(row)"
              >編輯</el-button
            >
            <el-tooltip
              v-if="row.actions.publish"
              content="請先延後收單截止"
              :disabled="!row.actions.publishDisabled"
            >
              <span class="inline-block mx-1">
                <el-button
                  size="small"
                  type="primary"
                  :disabled="row.actions.publishDisabled || isSubmitting"
                  @click="publishSession(row)"
                  >{{ row.actions.publishLabel }}</el-button
                >
              </span>
            </el-tooltip>
            <el-button
              v-if="row.actions.close"
              size="small"
              :disabled="isSubmitting"
              @click="closeSession(row)"
              >收單</el-button
            >
            <el-button
              v-if="row.actions.cancel"
              size="small"
              type="danger"
              plain
              :disabled="isSubmitting"
              @click="cancelSession(row)"
              >取消</el-button
            >
            <el-button
              v-if="row.actions.delete"
              size="small"
              type="danger"
              plain
              :disabled="isSubmitting"
              @click="deleteSession(row)"
              >刪除</el-button
            >
          </template>
        </el-table-column>
      </el-table>
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && rows.length === 0"
        title="沒有符合條件的訂購餐次"
        description="可以調整篩選，或新增訂購餐次"
      />
    </div>
    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page ?? MEAL_SESSION_PAGE_SIZE"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />
    <AdminMealSessionFormDialog
      v-model="showDialog"
      :edit-session="editingSession"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />
  </div>
</template>
