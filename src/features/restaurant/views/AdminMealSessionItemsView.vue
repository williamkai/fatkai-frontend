<script setup lang="ts">
import { formatUtcIsoToTpeDateTime, formatUtcIsoToTpeHm } from '@/core/utils/date'
import { resolveApiUrl } from '@/core/utils/url'

import AdminMealSessionAddItemDialog from '../components/AdminMealSessionAddItemDialog.vue'
import { useAdminMealSessionItems } from '../composables/useAdminMealSessionItems'
import { MEAL_TYPE_LABELS } from '../constants/mealSession'
import { canRemove, capacityMin } from '../utils/mealSessionItems'

const {
  session,
  items,
  capacityDrafts,
  isLoading,
  loadError,
  isSubmitting,
  isReadOnly,
  atLimit,
  addedIds,
  actions,
  showAddDialog,
  fetchData,
  openAdd,
  addItem,
  updateCapacity,
  toggleOpen,
  removeItem,
  publishSession,
  closeSession,
  cancelSession,
} = useAdminMealSessionItems()

const weekday = (ymd: string): string =>
  new Intl.DateTimeFormat('zh-TW', { weekday: 'short', timeZone: 'Asia/Taipei' }).format(
    new Date(`${ymd}T00:00:00+08:00`),
  )
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="餐次菜色"
      subtitle="設定此餐次的菜色與備料量"
      icon="🍱"
      theme="orange"
      layout="center"
    />
    <RouterLink :to="{ name: 'admin-restaurant-sessions' }" class="text-orange-600"
      >← 返回訂購餐次</RouterLink
    >
    <section
      v-if="session && actions"
      class="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div class="flex flex-wrap items-center gap-3">
        <h2 class="text-lg font-semibold">
          {{ session.service_date }}（{{ weekday(session.service_date) }}）
          {{ MEAL_TYPE_LABELS[session.meal_type] }}
        </h2>
        <el-tag :type="actions.badgeType">{{ actions.badge }}</el-tag>
      </div>
      <p>收單截止：{{ formatUtcIsoToTpeDateTime(session.order_cutoff_at) }}</p>
      <p>
        取餐區間：{{ formatUtcIsoToTpeHm(session.pickup_start_at) }}～{{
          formatUtcIsoToTpeHm(session.pickup_end_at)
        }}
      </p>
      <div class="flex flex-wrap gap-2">
        <el-tooltip
          v-if="actions.publish"
          :content="actions.publishHint"
          :disabled="!actions.publishDisabled"
        >
          <span class="inline-block">
            <el-button
              type="primary"
              :disabled="actions.publishDisabled || isSubmitting || isLoading || loadError"
              @click="publishSession"
              >{{ actions.publishLabel }}</el-button
            >
          </span>
        </el-tooltip>
        <el-button
          v-if="actions.close"
          :disabled="isSubmitting || isLoading || loadError"
          @click="closeSession"
          >收單</el-button
        >
        <el-button
          v-if="actions.cancel"
          type="danger"
          plain
          :disabled="isSubmitting || isLoading || loadError"
          @click="cancelSession"
          >取消</el-button
        >
      </div>
    </section>
    <div v-if="!isReadOnly" class="flex justify-end">
      <el-tooltip content="每個訂購餐次最多 50 道菜色" :disabled="!atLimit">
        <span class="inline-block">
          <el-button
            type="primary"
            :disabled="atLimit || isSubmitting || isLoading || loadError"
            @click="openAdd"
            >加入菜色</el-button
          >
        </span>
      </el-tooltip>
    </div>
    <div
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading :active="isLoading || isSubmitting" text="處理中..." theme="orange" />
      <el-table v-if="items.length > 0" :data="items" row-key="id" style="width: 100%">
        <el-table-column label="圖片" width="90" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.menu_item.image_url"
              :src="resolveApiUrl(row.menu_item.image_url)"
              :preview-src-list="[resolveApiUrl(row.menu_item.image_url)]"
              :alt="`${row.menu_item.name} 的代表圖片`"
              preview-teleported
              fit="cover"
              class="h-11 w-11 rounded-xl"
            />
            <span v-else aria-hidden="true">🍱</span>
          </template>
        </el-table-column>
        <el-table-column label="名稱" min-width="160">
          <template #default="{ row }">
            {{ row.menu_item.name }}
            <el-tag v-if="!row.menu_item.is_active" type="info" size="small">已停用</el-tag>
            <el-tag v-if="row.menu_item.is_deleted" type="info" size="small">已刪除</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="價格" width="100" align="right">
          <template #default="{ row }">{{ row.menu_item.price }} 元</template>
        </el-table-column>
        <el-table-column label="份數" min-width="180">
          <template #default="{ row }">
            <span v-if="isReadOnly">{{ row.capacity }}</span>
            <!-- 只綁 change：它涵蓋打字後失焦／Enter，以及＋／－按鈕（按鈕改值時輸入框不會失焦）。
                 不要再綁 blur 或 Enter，否則同一次改值會送兩次，第二次會被擋下並把份數改回舊值。 -->
            <el-input-number
              v-else
              v-model="capacityDrafts[row.id]"
              :min="capacityMin(row)"
              :max="9999"
              :step="1"
              :precision="0"
              :disabled="isSubmitting || isLoading || loadError"
              :aria-label="`${row.menu_item.name} 的備料份數`"
              @change="updateCapacity(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="已售／保留" width="150">
          <template #default="{ row }"
            >已售 {{ row.sold_qty }}／保留 {{ row.reserved_qty }} 份</template
          >
        </el-table-column>
        <el-table-column label="開放新增" min-width="120" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="!isReadOnly"
              :model-value="row.is_open_for_new"
              :disabled="isSubmitting || isLoading || loadError"
              :aria-label="`切換 ${row.menu_item.name} 的開放新增`"
              @change="(value: string | number | boolean) => toggleOpen(row, value === true)"
            />
            <span v-else-if="row.is_open_for_new">開放新增</span>
            <el-tag v-if="!row.is_open_for_new" type="info" size="small">停止新增</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="!isReadOnly" label="操作" min-width="220" align="right">
          <template #default="{ row }">
            <el-button
              v-if="canRemove(row)"
              size="small"
              type="danger"
              plain
              :disabled="isSubmitting || isLoading || loadError"
              @click="removeItem(row)"
              >移除</el-button
            >
            <span v-else class="text-sm text-gray-500">已有人購買或保留，請改為停止新增</span>
          </template>
        </el-table-column>
      </el-table>
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState v-else-if="!isLoading && items.length === 0" title="此訂購餐次尚未加入菜色" />
    </div>
    <AdminMealSessionAddItemDialog
      v-if="!isReadOnly"
      v-model="showAddDialog"
      :added-ids="addedIds"
      :loading="isSubmitting"
      @submit="addItem"
    />
  </div>
</template>
