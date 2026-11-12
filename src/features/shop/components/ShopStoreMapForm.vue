<script setup lang="ts">
import type { StoreMapSessionRead } from '../types'

const props = defineProps<{ session: StoreMapSessionRead | null }>()
const emit = defineEmits<{ (e: 'error', message: string): void }>()
const form = ref<HTMLFormElement | null>(null)
watch(
  (): StoreMapSessionRead | null => props.session,
  async (session: StoreMapSessionRead | null): Promise<void> => {
    if (!session) return
    await nextTick()
    try {
      if (!form.value) throw new Error('Missing store map form')
      form.value.submit()
    } catch (error: unknown) {
      console.error('門市地圖表單提交失敗', error)
      emit('error', '門市地圖無法開啟，請重新選擇門市。')
    }
  },
  { immediate: true },
)
</script>

<template>
  <form
    v-if="session"
    ref="form"
    hidden
    method="POST"
    :action="session.action_url"
    target="_self"
    aria-hidden="true"
  >
    <input
      v-for="(value, key) in session.fields"
      :key="key"
      type="hidden"
      :name="key"
      :value="value"
    />
  </form>
</template>
