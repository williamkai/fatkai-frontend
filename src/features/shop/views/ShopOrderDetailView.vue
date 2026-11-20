<script setup lang="ts">
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'
import { useShopOrderDetail } from '../composables/useShopOrderDetail'
import ShopPaymentForm from '../components/ShopPaymentForm.vue'
import { formatShopPrice } from '../utils/formatShopPrice'
import {
  shopFulfilmentLabels,
  shopOrderStatusLabels,
  shopStoreBrandLabels,
} from '../utils/shopOrderLabels'

const {
  order,
  isLoading,
  isCancelling,
  isStartingPayment,
  isConfirming,
  paymentForm,
  isNotFound,
  loadError,
  notice,
  isPaymentSucceeded,
  reload,
  cancel,
  startPayment,
  paymentFormError,
} = useShopOrderDetail()
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6 pb-10 text-gray-900 dark:text-gray-100">
    <ShopPaymentForm :payment="paymentForm" @error="paymentFormError" />
    <header class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-bold">訂單詳情</h1>
      <RouterLink to="/shop/orders" class="font-semibold text-indigo-600 dark:text-indigo-400"
        >返回我的訂單</RouterLink
      >
    </header>
    <p
      v-if="isPaymentSucceeded"
      role="status"
      class="rounded-lg bg-green-50 p-4 text-green-900 dark:bg-green-950 dark:text-green-200"
    >
      付款成功
    </p>
    <p
      v-if="notice"
      role="alert"
      class="rounded-lg bg-amber-50 p-4 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      {{ notice }}
    </p>
    <p v-if="isLoading" role="status">正在載入訂單...</p>
    <div v-else-if="isNotFound" class="rounded-xl bg-white p-10 text-center dark:bg-zinc-900">
      <p>找不到此訂單</p>
      <RouterLink to="/shop" class="mt-4 inline-block text-indigo-600 dark:text-indigo-400"
        >返回商品目錄</RouterLink
      >
    </div>
    <BaseLoadError v-else-if="loadError" message="訂單載入失敗，請重試" @retry="reload" />
    <template v-else-if="order">
      <section class="space-y-4 rounded-xl bg-white p-5 dark:bg-zinc-900">
        <h2 class="break-all text-lg font-bold">訂單 {{ order.order_number }}</h2>
        <div class="flex gap-2">
          <span
            class="rounded-full bg-indigo-100 px-3 py-1 text-sm text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
            >{{ shopOrderStatusLabels[order.status] }}</span
          ><span
            v-if="order.status !== 'cancelled' && order.status !== 'expired'"
            class="rounded-full bg-gray-100 px-3 py-1 text-sm dark:bg-zinc-800"
            >{{ shopFulfilmentLabels[order.fulfilment_status] }}</span
          >
        </div>
        <p>建立時間：{{ formatUtcIsoToTpeDateTime(order.created_at) }}</p>
        <template v-if="order.status === 'pending_payment'">
          <p>付款期限：{{ formatUtcIsoToTpeDateTime(order.payment_deadline) }}</p>
          <p
            v-if="isConfirming"
            role="status"
            class="flex items-center gap-2 rounded-lg bg-indigo-50 p-3 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"
          >
            <span
              class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            ></span
            >付款結果確認中…
          </p>
          <template v-else>
            <p
              v-if="!order.can_start_payment"
              role="note"
              class="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              已超過可付款時間，請重新下單
            </p>
            <p
              v-if="order.can_start_payment && order.latest_payment_status === 'failed'"
              role="note"
              class="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              上次付款未成功，請重新付款
            </p>
            <div class="flex flex-wrap gap-3">
              <button
                v-if="order.can_start_payment"
                type="button"
                :disabled="isStartingPayment || isCancelling"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-white disabled:opacity-50 dark:bg-indigo-500"
                @click="startPayment"
              >
                {{ isStartingPayment ? '正在前往付款...' : '前往付款' }}
              </button>
              <button
                type="button"
                :disabled="isCancelling || isStartingPayment"
                class="rounded-lg border border-red-500 px-4 py-2 text-red-600 disabled:opacity-50 dark:text-red-400"
                @click="cancel"
              >
                {{ isCancelling ? '取消中...' : '取消訂單' }}
              </button>
            </div>
          </template>
        </template>
      </section>
      <section
        class="space-y-4 rounded-xl bg-white p-5 dark:bg-zinc-900"
        aria-label="訂單商品與金額"
      >
        <h2 class="text-lg font-bold">訂單摘要</h2>
        <ul class="divide-y divide-gray-200 dark:divide-zinc-700">
          <li v-for="line in order.lines" :key="line.id" class="flex justify-between gap-3 py-3">
            <span
              >{{ line.product_name }}／{{ line.variant_name
              }}<span class="block text-sm text-gray-500 dark:text-gray-400"
                >{{ formatShopPrice(line.unit_price) }} × {{ line.quantity }}</span
              ></span
            ><span class="whitespace-nowrap">{{ formatShopPrice(line.line_total) }}</span>
          </li>
        </ul>
        <dl class="space-y-2">
          <div class="flex justify-between">
            <dt>商品小計</dt>
            <dd>{{ formatShopPrice(order.subtotal) }}</dd>
          </div>
          <div class="flex justify-between">
            <dt>運費</dt>
            <dd>{{ formatShopPrice(order.shipping_fee) }}</dd>
          </div>
          <div class="flex justify-between text-lg font-bold">
            <dt>總計</dt>
            <dd>{{ formatShopPrice(order.total) }}</dd>
          </div>
        </dl>
      </section>
      <section class="space-y-3 rounded-xl bg-white p-5 dark:bg-zinc-900">
        <h2 class="text-lg font-bold">收件資料</h2>
        <p>貨運方式：{{ order.shipping_method_name }}</p>
        <p>{{ order.recipient_name }} {{ order.recipient_phone }}</p>
        <p v-if="order.shipping_kind === 'home_delivery'" class="break-words">
          {{ order.postal_code }} {{ order.city }}{{ order.district }}{{ order.address_line }}
        </p>
        <template v-else
          ><p>
            {{ order.store_brand ? shopStoreBrandLabels[order.store_brand] : '' }}
            {{ order.store_name }}
          </p>
          <p class="break-words">{{ order.store_address }}</p></template
        >
        <p v-if="order.tracking_number" class="break-all">
          物流追蹤號碼：{{ order.tracking_number }}
        </p>
        <p v-if="order.shipped_at">出貨時間：{{ formatUtcIsoToTpeDateTime(order.shipped_at) }}</p>
      </section>
      <section v-if="order.buyer_note" class="space-y-3 rounded-xl bg-white p-5 dark:bg-zinc-900">
        <h2 class="text-lg font-bold">備註</h2>
        <p class="whitespace-pre-wrap break-words">{{ order.buyer_note }}</p>
      </section>
    </template>
  </div>
</template>
