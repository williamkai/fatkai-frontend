import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { addDaysToYmd, todayTpeYmd } from '@/core/utils/date'
import { myTrainingAPI } from '../api'
import type { MyTrainingDay, MyTrainingEntry, WorkoutDraft } from '../types'

export interface UseCoachTrainingSelectorReturn {
  isLoading: Ref<boolean>
  isPickingDraft: Ref<boolean>
  loadFailed: Ref<boolean>
  days: Ref<MyTrainingDay[]>
  selectedDate: Ref<string>
  selectedDay: Ref<MyTrainingDay | null>
  /** 選中那天有內容可匯入的條目（休息與無安排的條目不列） */
  importableEntries: Ref<MyTrainingEntry[]>
  fetchWeek: () => Promise<void>
  selectDate: (date: string) => void
  shiftWeek: (weeks: number) => void
  pickEntry: (entry: MyTrainingEntry) => Promise<WorkoutDraft | null>
}

/**
 * 訓練頁「教練課表」選擇器：開啟時預設查今天所在的週，可切換同週其他天或前後週。
 * 後端解析「指定日期安排優先、否則每週課表」，前端只負責呈現與選擇；選定後再取預填內容。
 */
export function useCoachTrainingSelector(isVisible: Ref<boolean>): UseCoachTrainingSelectorReturn {
  const isLoading = ref(false)
  const isPickingDraft = ref(false)
  const loadFailed = ref(false)
  const days = ref<MyTrainingDay[]>([])
  const selectedDate = ref(todayTpeYmd())

  // latest-wins：快速切週時丟棄過期回應
  let fetchGeneration = 0

  const fetchWeek = async (): Promise<void> => {
    const generation = ++fetchGeneration
    isLoading.value = true
    loadFailed.value = false
    try {
      const res = await myTrainingAPI.get({ week_of: selectedDate.value })
      if (generation !== fetchGeneration) return
      if (res.result) days.value = res.data.days
      else loadFailed.value = true
    } catch (error) {
      if (generation !== fetchGeneration) return
      days.value = []
      loadFailed.value = true
      showComposableApiErrorToast(error, '載入教練課表失敗')
    } finally {
      if (generation === fetchGeneration) isLoading.value = false
    }
  }

  const selectedDay = computed<MyTrainingDay | null>(
    () => days.value.find((day) => day.training_date === selectedDate.value) ?? null,
  )

  const importableEntries = computed<MyTrainingEntry[]>(
    () => selectedDay.value?.entries.filter((entry) => entry.sets.length > 0) ?? [],
  )

  const selectDate = (date: string): void => {
    selectedDate.value = date
  }

  const shiftWeek = (weeks: number): void => {
    selectedDate.value = addDaysToYmd(selectedDate.value, weeks * 7)
    void fetchWeek()
  }

  const pickEntry = async (entry: MyTrainingEntry): Promise<WorkoutDraft | null> => {
    if (isPickingDraft.value) return null
    isPickingDraft.value = true
    try {
      const res = await myTrainingAPI.getDraft({
        relationship_id: entry.relationship_id,
        date: selectedDate.value,
      })
      if (!res.result) {
        ElMessage.error(res.message || '取得課表內容失敗')
        return null
      }
      return res.data
    } catch (error) {
      // 關係在選單開啟期間被解除：課表已失效，重新整理清單讓畫面與後端一致
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') void fetchWeek()
      showComposableApiErrorToast(error, '取得課表內容失敗')
      return null
    } finally {
      isPickingDraft.value = false
    }
  }

  watch(isVisible, (visible) => {
    if (!visible) return
    selectedDate.value = todayTpeYmd()
    void fetchWeek()
  })

  return {
    isLoading,
    isPickingDraft,
    loadFailed,
    days,
    selectedDate,
    selectedDay,
    importableEntries,
    fetchWeek,
    selectDate,
    shiftWeek,
    pickEntry,
  }
}
