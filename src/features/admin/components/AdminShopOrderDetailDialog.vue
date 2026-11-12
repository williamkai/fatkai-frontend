<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'
import { formatShopPrice } from '@/features/shop/utils/formatShopPrice'
import { shopStoreBrandLabels } from '@/features/shop/utils/shopOrderLabels'
import type { AdminShopOrderDetail } from '../types'
import AdminShopOrderTags from './AdminShopOrderTags.vue'

defineProps<{
  modelValue: boolean
  detail: AdminShopOrderDetail | null
  loading: boolean
  loadError: boolean
  submitting: boolean
  notice: string
}>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'retry'): void
  (e: 'ship'): void
  (e: 'complete'): void
}>()
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    title="訂單明細"
    width="min(92vw, 860px)"
    align-center
    destroy-on-close
    :show-close="!submitting"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    @update:model-value="
      (value: boolean) => {
        if (!value) emit('close')
      }
    "
  >
    <p
      v-if="notice"
      role="alert"
      class="mb-4 rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      {{ notice }}
    </p>
    <div class="relative min-h-24">
      <BaseLoading :active="loading" text="正在載入訂單..." theme="indigo" />
      <BaseLoadError
        v-if="!loading && loadError"
        message="訂單明細載入失敗"
        @retry="emit('retry')"
      />
      <div
        v-else-if="!loading && detail"
        class="max-h-[65vh] space-y-5 overflow-y-auto break-words custom-scrollbar"
      >
        <section class="space-y-2">
          <h2 class="break-all text-lg font-bold">訂單 {{ detail.order_number }}</h2>
          <AdminShopOrderTags
            :status="detail.status"
            :fulfilment-status="detail.fulfilment_status"
          />
          <p>使用者 ID：{{ detail.user_id }}</p>
          <p>建立時間：{{ formatUtcIsoToTpeDateTime(detail.created_at) }}</p>
          <template v-if="detail.status === 'pending_payment'">
            <p>付款期限：{{ formatUtcIsoToTpeDateTime(detail.payment_deadline) }}</p>
            <p role="note">此訂單等待付款，尚無法出貨。</p>
          </template>
        </section>
        <section class="space-y-3" aria-label="訂單商品與金額">
          <h3 class="font-bold">訂單摘要</h3>
          <ul class="divide-y divide-gray-200 dark:divide-zinc-700">
            <li v-for="line in detail.lines" :key="line.id" class="flex justify-between gap-3 py-3">
              <span class="min-w-0"
                >{{ line.product_name }}／{{ line.variant_name }}
                <span class="block text-sm text-gray-500 dark:text-gray-400"
                  >{{ formatShopPrice(line.unit_price) }} × {{ line.quantity }}</span
                >
              </span>
              <span class="shrink-0">{{ formatShopPrice(line.line_total) }}</span>
            </li>
          </ul>
          <dl class="space-y-2">
            <div class="flex justify-between">
              <dt>商品小計</dt>
              <dd>{{ formatShopPrice(detail.subtotal) }}</dd>
            </div>
            <div class="flex justify-between">
              <dt>運費</dt>
              <dd>{{ formatShopPrice(detail.shipping_fee) }}</dd>
            </div>
            <div class="flex justify-between font-bold">
              <dt>總計</dt>
              <dd>{{ formatShopPrice(detail.total) }}</dd>
            </div>
          </dl>
        </section>
        <section class="space-y-2">
          <h3 class="font-bold">收件資料</h3>
          <p>
            貨運方式：{{ detail.shipping_method_name }}（{{
              detail.shipping_kind === 'home_delivery' ? '宅配' : '超商取貨'
            }}）
          </p>
          <p>收件人：{{ detail.recipient_name }} {{ detail.recipient_phone }}</p>
          <p v-if="detail.shipping_kind === 'home_delivery'">
            {{ detail.postal_code }} {{ detail.city }}{{ detail.district }}{{ detail.address_line }}
          </p>
          <template v-else>
            <p>
              {{ detail.store_brand ? shopStoreBrandLabels[detail.store_brand] : '' }}
              {{ detail.store_name }}
            </p>
            <p>{{ detail.store_address }}</p>
            <p>門市代碼：{{ detail.store_id }}</p>
          </template>
          <p class="break-all">物流追蹤號碼：{{ detail.tracking_number || '—' }}</p>
          <p>
            出貨時間：{{ detail.shipped_at ? formatUtcIsoToTpeDateTime(detail.shipped_at) : '—' }}
          </p>
        </section>
        <section class="space-y-2">
          <h3 class="font-bold">買家備註</h3>
          <p class="whitespace-pre-wrap">{{ detail.buyer_note || '—' }}</p>
        </section>
      </div>
    </div>
    <template #footer>
      <div class="flex flex-wrap justify-end gap-3">
        <el-button :disabled="submitting" @click="emit('close')">關閉</el-button>
        <el-button
          v-if="
            !loading &&
            !loadError &&
            detail?.status === 'paid' &&
            detail.fulfilment_status === 'unfulfilled'
          "
          type="primary"
          :disabled="submitting"
          @click="emit('ship')"
          >出貨</el-button
        >
        <el-button
          v-if="!loading && !loadError && detail?.fulfilment_status === 'shipped'"
          type="primary"
          :loading="submitting"
          :disabled="submitting"
          @click="emit('complete')"
          >完成訂單</el-button
        >
      </div>
    </template>
  </el-dialog>
</template>
