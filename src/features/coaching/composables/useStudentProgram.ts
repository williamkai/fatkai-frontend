import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { trainingProgramAPI } from '../api'
import type { EditableContent, ProgramDayInput, ProgramRead } from '../types'
import {
  emptyEditableContent,
  hasUnavailableExercise,
  isEmptyContent,
  toContentInput,
  toEditableContent,
} from '../utils/trainingContent'

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const

type ProgramDays = Record<(typeof WEEKDAYS)[number], EditableContent> &
  Record<number, EditableContent>

export interface UseStudentProgramReturn {
  program: Ref<ProgramRead | null>
  /** 每個星期（ISO，週一=1）的編輯內容；空內容代表休息 */
  days: Ref<ProgramDays>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  loadFailed: Ref<boolean>
  isDirty: Ref<boolean>
  fetchProgram: () => Promise<void>
  setDayContent: (weekday: number, content: EditableContent) => void
  save: () => Promise<boolean>
  removeProgram: () => Promise<boolean>
}

function emptyDays(): ProgramDays {
  return {
    1: emptyEditableContent(),
    2: emptyEditableContent(),
    3: emptyEditableContent(),
    4: emptyEditableContent(),
    5: emptyEditableContent(),
    6: emptyEditableContent(),
    7: emptyEditableContent(),
  }
}

function daysFromProgram(program: ProgramRead | null): ProgramDays {
  const days = emptyDays()
  for (const day of program?.days ?? []) days[day.weekday] = toEditableContent(day)
  return days
}

function snapshotOf(days: ProgramDays): string {
  return JSON.stringify(WEEKDAYS.map((weekday) => toContentInput(days[weekday])))
}

/**
 * 某段關係的每週課表（週一到週日七格）。一段關係同時最多一個啟用中的計畫：
 * 尚未建立時用 PUT 建立；已存在則以 PATCH + expected_version 逐格調整，其他裝置已改過時後端回 409。
 */
export function useStudentProgram(relationshipId: number): UseStudentProgramReturn {
  const program = ref<ProgramRead | null>(null)
  const days = ref<ProgramDays>(emptyDays())
  const isLoading = ref(false)
  const isSaving = ref(false)
  const loadFailed = ref(false)
  const savedSnapshot = ref(snapshotOf(days.value))

  const isDirty = computed(() => snapshotOf(days.value) !== savedSnapshot.value)

  const applyProgram = (next: ProgramRead | null): void => {
    program.value = next
    days.value = daysFromProgram(next)
    savedSnapshot.value = snapshotOf(days.value)
  }

  const fetchProgram = async (): Promise<void> => {
    isLoading.value = true
    loadFailed.value = false
    try {
      const res = await trainingProgramAPI.get(relationshipId)
      if (res.result) applyProgram(res.data)
      else loadFailed.value = true
    } catch (error) {
      // 404：這段關係還沒有每週課表（關係本身的有效性已由學員頁確認），不是錯誤
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') {
        applyProgram(null)
      } else {
        loadFailed.value = true
        showComposableApiErrorToast(error, '載入每週課表失敗')
      }
    } finally {
      isLoading.value = false
    }
  }

  const setDayContent = (weekday: number, content: EditableContent): void => {
    days.value[weekday] = content
  }

  const validate = (): boolean => {
    if (WEEKDAYS.some((weekday) => hasUnavailableExercise(days.value[weekday]))) {
      ElMessage.warning('有動作已無法使用，請先移除再儲存')
      return false
    }
    if (
      program.value === null &&
      WEEKDAYS.every((weekday) => isEmptyContent(days.value[weekday]))
    ) {
      ElMessage.warning('請至少為一天安排內容')
      return false
    }
    return true
  }

  const buildDays = (includeRestDays: boolean): ProgramDayInput[] =>
    WEEKDAYS.filter((weekday) => includeRestDays || !isEmptyContent(days.value[weekday])).map(
      (weekday) => ({ weekday, content: toContentInput(days.value[weekday]) }),
    )

  const save = async (): Promise<boolean> => {
    if (isSaving.value || !validate()) return false
    isSaving.value = true
    try {
      const current = program.value
      const res = current
        ? // 空內容的星期代表「改為休息」，所以逐格調整要帶上七天
          await trainingProgramAPI.patch(relationshipId, {
            expected_version: current.version,
            days: buildDays(true),
          })
        : await trainingProgramAPI.replace(relationshipId, { days: buildDays(false) })
      if (!res.result) {
        ElMessage.error(res.message || '儲存每週課表失敗')
        return false
      }
      applyProgram(res.data)
      ElMessage.success('已儲存每週課表')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '儲存每週課表失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const removeProgram = (): Promise<boolean> =>
    confirmAndDelete(
      async () => {
        await trainingProgramAPI.delete(relationshipId)
      },
      {
        message: '刪除後學員將不再看到這份每週課表（已匯入的訓練紀錄不受影響）。確定要刪除嗎？',
        successMessage: '已刪除每週課表',
        errorFallback: '刪除每週課表失敗',
        afterSuccess: () => applyProgram(null),
      },
    )

  onMounted(() => void fetchProgram())

  return {
    program,
    days,
    isLoading,
    isSaving,
    loadFailed,
    isDirty,
    fetchProgram,
    setDayContent,
    save,
    removeProgram,
  }
}
