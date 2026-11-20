<script setup lang="ts">
import type { PaymentStartRead } from '../types'

const props = defineProps<{ payment: PaymentStartRead | null }>()
const emit = defineEmits<{ (e: 'error', message: string): void }>()
const form = ref<HTMLFormElement | null>(null)
let active = true
onUnmounted((): void => {
  active = false
})
watch(
  (): PaymentStartRead | null => props.payment,
  async (payment: PaymentStartRead | null): Promise<void> => {
    if (!payment) return
    await nextTick()
    if (!active || props.payment !== payment) return
    try {
      if (!form.value) throw new Error('Missing payment form')
      form.value.submit()
    } catch (error: unknown) {
      console.error('付款表單提交失敗', error)
      emit('error', '付款頁面無法開啟，請重新付款。')
    }
  },
  { immediate: true },
)
</script>

<template>
  <form
    v-if="payment"
    ref="form"
    hidden
    method="POST"
    :action="payment.action_url"
    target="_self"
    aria-hidden="true"
  >
    <input
      v-for="(value, key) in payment.fields"
      :key="key"
      type="hidden"
      :name="key"
      :value="value"
    />
  </form>
</template>
