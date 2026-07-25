import type { ComputedRef, Ref } from 'vue'

import { formatDateLocal } from '@/core/utils/date'
import type { BodyMetricItem, CreateBodyMetricData, UpdateBodyMetricData } from '../types'
import { useBodyMetric } from './useBodyMetric'

export interface UseBodyMetricPageReturn {
  selectedDate: Ref<string>
  currentChartRange: Ref<{ start: string; end: string }>
  sortedChartItems: ComputedRef<BodyMetricItem[]>
  latestItem: Ref<BodyMetricItem | null>
  isLatestLoading: Ref<boolean>
  historyLoading: Ref<boolean>
  isRangeIncomplete: Ref<boolean>
  isDialogVisible: Ref<boolean>
  editingItem: Ref<BodyMetricItem | null>
  isFormSubmitting: Ref<boolean>
  handleChartRangeChange: (range: { start: string; end: string }) => Promise<void>
  openDialog: (row?: BodyMetricItem) => void
  handleSubmit: (data: CreateBodyMetricData | UpdateBodyMetricData) => Promise<void>
  handleDelete: (id: number) => Promise<void>
}

export function useBodyMetricPage(): UseBodyMetricPageReturn {
  const summaryCtx = useBodyMetric({ fetchListOnMount: false })
  const historyCtx = useBodyMetric({ fetchListOnMount: false })

  const selectedDate = ref(formatDateLocal())

  watch(
    selectedDate,
    async (val) => {
      summaryCtx.queryLatestParams.as_of_date = val
      await summaryCtx.fetchLatestBodyMetric()
    },
    { immediate: true },
  )

  const currentChartRange = ref({ start: '', end: '' })

  const handleChartRangeChange = async (range: { start: string; end: string }): Promise<void> => {
    currentChartRange.value = range
    historyCtx.setDateRange(range.start, range.end)
    await historyCtx.fetchBodyMetrics()
  }

  const sortedChartItems = computed(() =>
    [...historyCtx.items.value].sort((a, b) => a.record_date.localeCompare(b.record_date)),
  )

  const isDialogVisible = ref(false)
  const editingItem = ref<BodyMetricItem | null>(null)
  const isFormSubmitting = ref(false)

  const openDialog = (row?: BodyMetricItem): void => {
    editingItem.value = row || null
    isDialogVisible.value = true
  }

  const handleSubmit = async (data: CreateBodyMetricData | UpdateBodyMetricData): Promise<void> => {
    if (isFormSubmitting.value) return
    isFormSubmitting.value = true
    try {
      const ok = editingItem.value
        ? await historyCtx.updateMetric(editingItem.value.id, data)
        : await historyCtx.createMetric(data as CreateBodyMetricData)

      if (ok) {
        isDialogVisible.value = false
        await summaryCtx.fetchLatestBodyMetric()
      }
    } finally {
      isFormSubmitting.value = false
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    const isDeleted = await historyCtx.deleteMetric(id)
    if (isDeleted) {
      await summaryCtx.fetchLatestBodyMetric()
    }
  }

  return {
    selectedDate,
    currentChartRange,
    sortedChartItems,
    latestItem: summaryCtx.latestItem,
    isLatestLoading: summaryCtx.isLatestLoading,
    historyLoading: historyCtx.loading,
    isRangeIncomplete: historyCtx.isRangeIncomplete,
    isDialogVisible,
    editingItem,
    isFormSubmitting,
    handleChartRangeChange,
    openDialog,
    handleSubmit,
    handleDelete,
  }
}
