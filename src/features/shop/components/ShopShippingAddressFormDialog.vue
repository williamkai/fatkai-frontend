<script setup lang="ts">
import type {
  SelectedStoreRead,
  ShippingAddressCreate,
  ShippingAddressRead,
  ShippingKind,
} from '../types'
import { shopStoreBrandLabels } from '../utils/shopOrderLabels'

const props = defineProps<{
  modelValue: boolean
  kind: ShippingKind
  address: ShippingAddressRead | null
  store: SelectedStoreRead | null
  saving: boolean
  notice: string
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'save', data: ShippingAddressCreate): void
}>()
const fields = reactive({
  recipient_name: '',
  recipient_phone: '',
  postal_code: '',
  city: '',
  district: '',
  address_line: '',
  is_default: false,
})
watch(
  (): [boolean, ShippingAddressRead | null, SelectedStoreRead | null] => [
    props.modelValue,
    props.address,
    props.store,
  ],
  (): void => {
    if (!props.modelValue) return
    Object.assign(fields, {
      recipient_name: props.address?.recipient_name ?? '',
      recipient_phone: props.address?.recipient_phone ?? '',
      postal_code: props.address?.postal_code ?? '',
      city: props.address?.city ?? '',
      district: props.address?.district ?? '',
      address_line: props.address?.address_line ?? '',
      is_default: props.address?.is_default ?? false,
    })
  },
  { immediate: true },
)
function submit(): void {
  if (props.saving || (props.kind === 'store_pickup' && !props.store)) return
  emit('save', {
    kind: props.kind,
    recipient_name: fields.recipient_name.trim(),
    recipient_phone: fields.recipient_phone,
    postal_code: props.kind === 'home_delivery' ? fields.postal_code : null,
    city: props.kind === 'home_delivery' ? fields.city.trim() : null,
    district: props.kind === 'home_delivery' ? fields.district.trim() : null,
    address_line: props.kind === 'home_delivery' ? fields.address_line.trim() : null,
    store_brand: props.store?.store_brand ?? null,
    store_id: props.store?.store_id ?? null,
    store_name: props.store?.store_name ?? null,
    store_address: props.store?.store_address ?? null,
    is_default: fields.is_default,
  })
}
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    :title="address ? '編輯收件資料' : '新增收件資料'"
    width="min(92vw, 32rem)"
    class="app-custom-dialog"
    :close-on-click-modal="!saving"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <form class="space-y-4" @submit.prevent="submit">
      <p v-if="notice" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ notice }}</p>
      <div
        v-if="store"
        class="space-y-1 rounded-lg bg-(--bg-hover) p-3 text-(--text-primary)"
        aria-label="已選門市"
      >
        <p class="font-semibold">
          {{ shopStoreBrandLabels[store.store_brand] }} {{ store.store_name }}
        </p>
        <p>{{ store.store_address }}</p>
        <p class="text-xs">門市代號：{{ store.store_id }}</p>
        <p v-if="address" class="text-xs text-(--text-secondary)">
          如需更換門市，請關閉後重新選擇門市。
        </p>
      </div>
      <fieldset :disabled="saving" class="space-y-4">
        <label class="block"
          >收件人姓名<input
            v-model="fields.recipient_name"
            aria-label="收件人姓名"
            name="recipient_name"
            required
            maxlength="100"
            pattern=".*\S.*"
            autocomplete="name"
            class="mt-1 w-full rounded-lg border border-(--border-overlay) bg-(--bg-input) px-3 py-2 text-(--text-primary) placeholder:text-(--text-hint)"
        /></label>
        <label class="block"
          >手機號碼<input
            v-model="fields.recipient_phone"
            aria-label="手機號碼"
            name="recipient_phone"
            type="tel"
            required
            maxlength="10"
            pattern="09[0-9]{8}"
            autocomplete="tel"
            placeholder="09xxxxxxxx"
            class="mt-1 w-full rounded-lg border border-(--border-overlay) bg-(--bg-input) px-3 py-2 text-(--text-primary) placeholder:text-(--text-hint)"
        /></label>
        <template v-if="kind === 'home_delivery'">
          <label class="block"
            >郵遞區號<input
              v-model="fields.postal_code"
              aria-label="郵遞區號"
              name="postal_code"
              required
              minlength="3"
              maxlength="6"
              pattern="[0-9]{3,6}"
              inputmode="numeric"
              autocomplete="postal-code"
              class="mt-1 w-full rounded-lg border border-(--border-overlay) bg-(--bg-input) px-3 py-2 text-(--text-primary) placeholder:text-(--text-hint)"
          /></label>
          <label class="block"
            >縣市<input
              v-model="fields.city"
              aria-label="縣市"
              name="city"
              required
              maxlength="50"
              pattern=".*\S.*"
              autocomplete="address-level1"
              class="mt-1 w-full rounded-lg border border-(--border-overlay) bg-(--bg-input) px-3 py-2 text-(--text-primary) placeholder:text-(--text-hint)"
          /></label>
          <label class="block"
            >鄉鎮市區<input
              v-model="fields.district"
              aria-label="鄉鎮市區"
              name="district"
              required
              maxlength="50"
              pattern=".*\S.*"
              autocomplete="address-level2"
              class="mt-1 w-full rounded-lg border border-(--border-overlay) bg-(--bg-input) px-3 py-2 text-(--text-primary) placeholder:text-(--text-hint)"
          /></label>
          <label class="block"
            >詳細地址<input
              v-model="fields.address_line"
              aria-label="詳細地址"
              name="address_line"
              required
              maxlength="255"
              pattern=".*\S.*"
              autocomplete="street-address"
              class="mt-1 w-full rounded-lg border border-(--border-overlay) bg-(--bg-input) px-3 py-2 text-(--text-primary) placeholder:text-(--text-hint)"
          /></label>
          <label class="flex items-center gap-2"
            ><input v-model="fields.is_default" type="checkbox" />設為預設</label
          >
        </template>
        <div class="flex justify-end gap-3">
          <button type="button" class="px-4 py-2" @click="$emit('update:modelValue', false)">
            取消</button
          ><button
            type="submit"
            :disabled="saving"
            class="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            {{ saving ? '儲存中...' : '儲存收件資料' }}
          </button>
        </div>
      </fieldset>
    </form>
  </ElDialog>
</template>
