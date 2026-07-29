<script setup lang="ts">
import type { AnalyticsSegmentedControlOption } from '../AnalyticsSegmentedControl.vue'
import type { AnalyticsDataTab } from '../../types'

const props = defineProps<{
  modelValue: AnalyticsDataTab
  tabs: Array<{ key: AnalyticsDataTab; label: string; enabled: boolean }>
}>()

const emit = defineEmits<{
  'update:modelValue': [value: AnalyticsDataTab]
}>()

const tabOptions = computed<AnalyticsSegmentedControlOption[]>(() =>
  props.tabs.map((tab) => ({ label: tab.label, value: tab.key, disabled: !tab.enabled })),
)

const handleUpdate = (value: string): void => {
  emit('update:modelValue', value as AnalyticsDataTab)
}
</script>

<template>
  <BaseCard>
    <AnalyticsSegmentedControl
      :options="tabOptions"
      :model-value="modelValue"
      size="md"
      @update:model-value="handleUpdate"
    />
  </BaseCard>
</template>
