import type { ComputedRef, Ref } from 'vue'

import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseQueryParams,
  ExerciseScope,
} from '@/features/exercise-library/types'

export interface UseExerciseSelectorReturn {
  exerciseList: Ref<ExerciseItem[]>
  queryParams: ExerciseQueryParams
  isLoading: Ref<boolean>
  totalItems: Ref<number>
  isFormSubmitting: Ref<boolean>
  showFormDialog: Ref<boolean>
  openCreate: () => void
  changePage: (page: number) => void
  /** 自訂新增的表單能不能一併附代表圖片（有 EXERCISE_LIB＋FILES 權限，且這次新增會先打 API） */
  canAttachImageOnCreate: ComputedRef<boolean>
  /** imageFile：自訂新增時一併選的代表圖片，建立成功後綁到公開根項目 */
  submitForm: (data: CreateExerciseData, imageFile?: File | null) => Promise<void>
  onKeywordInput: (val: string) => void
  handleChipClick: (part: string) => void
  triggerSearch: (immediate?: boolean) => void
}

export interface UseExerciseSelectorOptions {
  /** 只列公開動作（scope=public）；預設 false，使用 smart */
  publicOnly?: boolean
}

/**
 * 動作選擇 Drawer 的清單/搜尋/新增邏輯，比照 useDietLogManagerFlow.ts 的本地優先（local-first）架構：
 * 未同步模組強制走本地目錄快取，已同步模組沿用線上 useExerciseList 分頁。
 * visible 開關的重設/載入交由本 composable 內部 watch 擁有，比照同 feature 的
 * useWorkoutHistorySelector.ts／WorkoutHistorySelector.vue 慣例，元件不需自行處理開啟時序。
 * scope 固定（預設 smart，publicOnly 時 public）、不提供切換：這裡是「新增到訓練任務」的挑選流程，
 * 讓使用者選到自己已經 Fork 過的公開來源（mine/all）沒有意義、只會製造疑惑，比照
 * useDietLogManagerFlow.ts 同樣不對外暴露 scope 切換。
 */
export function useExerciseSelector(
  visible: Ref<boolean>,
  options: UseExerciseSelectorOptions = {},
): UseExerciseSelectorReturn {
  // publicOnly（教練課表／模板）：只列公開動作，使用者的 Private／Fork 不會出現，
  // 避免挑到無法寫入課表的動作；其餘情境維持 smart。
  const scope: ExerciseScope = options.publicOnly ? 'public' : 'smart'
  // 本機優先／線上分流、scope 篩選、排序（我的優先、關鍵字相關度）、分頁、本機優先新增都由
  // useExerciseLibraryPage 負責，與動作庫頁共用同一套邏輯；這裡只管抽屜的開啟重設與搜尋觸發。
  // autoFetch 關閉：抽屜開啟時才讀取。
  const {
    exerciseList,
    queryParams,
    isLoading,
    totalItems,
    isFormSubmitting,
    showFormDialog,
    openCreate,
    changePage,
    canAttachImageOnCreate,
    submitForm,
    fetchExercises,
    handleSearch,
  } = useExerciseLibraryPage({ autoFetch: false })

  const { schedule, flush } = useDebouncedCallback(() => {
    void handleSearch()
  })

  const triggerSearch = (immediate = false): void => {
    if (immediate) {
      flush()
    } else {
      schedule()
    }
  }

  const onKeywordInput = (val: string): void => {
    queryParams.keyword = val
    triggerSearch(val === '')
  }

  const handleChipClick = (part: string): void => {
    if (queryParams.keyword === part) return
    queryParams.keyword = part
    triggerSearch(true)
  }

  watch(visible, (val) => {
    if (!val) return
    queryParams.keyword = ''
    queryParams.page = 1
    queryParams.scope = scope
    void fetchExercises()
  })

  return {
    exerciseList,
    queryParams,
    isLoading,
    totalItems,
    isFormSubmitting,
    showFormDialog,
    openCreate,
    changePage,
    canAttachImageOnCreate,
    submitForm,
    onKeywordInput,
    handleChipClick,
    triggerSearch,
  }
}
