import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateExerciseData, ExerciseQueryParams } from '@/features/exercise-library/types'
import { createExerciseItem } from '../test/fixtures'
import { useExerciseSelector, type UseExerciseSelectorReturn } from './useExerciseSelector'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  fetchExercises: vi.fn(),
  flush: vi.fn(),
  handleSearch: vi.fn(),
  openCreate: vi.fn(),
  schedule: vi.fn(),
  submitForm: vi.fn(),
  useExerciseLibraryPage: vi.fn(),
}))

// 本機優先／線上分流、scope、排序、分頁、新增都屬於 useExerciseLibraryPage（與動作庫頁共用，
// 由 useExerciseLibraryPage.spec.ts／useCatalogLibraryPage.spec.ts 覆蓋）；
// 這裡只驗證抽屜開啟重設與搜尋觸發
vi.mock('@/features/exercise-library/composables/useExerciseLibraryPage', () => ({
  useExerciseLibraryPage: mocks.useExerciseLibraryPage,
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: () => ({
    cancel: vi.fn(),
    flush: mocks.flush,
    schedule: mocks.schedule,
  }),
}))

function createPageState(queryParams?: Partial<ExerciseQueryParams>) {
  return {
    canAttachImageOnCreate: computed(() => true),
    changePage: mocks.changePage,
    exerciseList: computed(() => [createExerciseItem()]),
    fetchExercises: mocks.fetchExercises,
    handleSearch: mocks.handleSearch,
    isFormSubmitting: computed(() => false),
    isLoading: computed(() => false),
    openCreate: mocks.openCreate,
    queryParams: reactive<ExerciseQueryParams>({
      keyword: '',
      page: 1,
      per_page: 12,
      scope: 'smart',
      ...queryParams,
    }),
    showFormDialog: ref(false),
    submitForm: mocks.submitForm,
    totalItems: computed(() => 1),
  }
}

interface MountedSelector {
  state: UseExerciseSelectorReturn
  visible: ReturnType<typeof ref<boolean>>
  unmount: () => void
}

function mountSelector(initialVisible = false, publicOnly = false): MountedSelector {
  const visible = ref(initialVisible)
  let captured: UseExerciseSelectorReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useExerciseSelector(visible, { publicOnly })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useExerciseSelector did not initialize')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
    visible,
  }
}

describe('useExerciseSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchExercises.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.useExerciseLibraryPage.mockReturnValue(createPageState())
  })

  it('以 autoFetch: false 建立動作庫頁狀態，掛載時不打 API', () => {
    const selector = mountSelector()

    expect(mocks.useExerciseLibraryPage).toHaveBeenCalledWith({ autoFetch: false })
    expect(mocks.fetchExercises).not.toHaveBeenCalled()
    selector.unmount()
  })

  it('開啟時重設搜尋、頁碼與 scope，並讀取一次', async () => {
    mocks.useExerciseLibraryPage.mockReturnValue(
      createPageState({ keyword: '舊搜尋', page: 3, scope: 'all' }),
    )
    const selector = mountSelector()

    selector.visible.value = true
    await flushPromises()

    expect(selector.state.queryParams).toMatchObject({ keyword: '', page: 1, scope: 'smart' })
    expect(mocks.fetchExercises).toHaveBeenCalledTimes(1)
    selector.unmount()
  })

  it('publicOnly 時開啟改用 public scope，只列公開動作', async () => {
    mocks.useExerciseLibraryPage.mockReturnValue(createPageState({ scope: 'smart' }))
    const selector = mountSelector(false, true)

    selector.visible.value = true
    await flushPromises()

    expect(selector.state.queryParams.scope).toBe('public')
    expect(mocks.fetchExercises).toHaveBeenCalledTimes(1)
    selector.unmount()
  })

  it('關閉狀態不會觸發載入', async () => {
    const selector = mountSelector(false)
    await flushPromises()

    expect(mocks.fetchExercises).not.toHaveBeenCalled()
    selector.unmount()
  })

  it('關鍵字輸入採 debounce，清空與部位 chip 立即搜尋（flush）', () => {
    const selector = mountSelector()

    selector.state.onKeywordInput('胸推')
    expect(selector.state.queryParams.keyword).toBe('胸推')
    expect(mocks.schedule).toHaveBeenCalledTimes(1)
    expect(mocks.flush).not.toHaveBeenCalled()

    selector.state.onKeywordInput('')
    expect(selector.state.queryParams.keyword).toBe('')
    expect(mocks.flush).toHaveBeenCalledTimes(1)

    selector.state.handleChipClick('腿')
    expect(selector.state.queryParams.keyword).toBe('腿')
    expect(mocks.flush).toHaveBeenCalledTimes(2)

    // 同一個部位再點一次不重複觸發搜尋
    selector.state.handleChipClick('腿')
    expect(mocks.flush).toHaveBeenCalledTimes(2)

    selector.state.triggerSearch(true)
    expect(mocks.flush).toHaveBeenCalledTimes(3)
    selector.unmount()
  })

  it('不對外提供 scope 切換：新增到訓練任務的挑選流程一律鎖定 smart', () => {
    const selector = mountSelector()
    expect(selector.state).not.toHaveProperty('handleToggleScope')
    selector.unmount()
  })

  it('分頁、開啟建立表單與送出表單（含圖片）皆委派動作庫頁', async () => {
    const selector = mountSelector()

    selector.state.changePage(2)
    expect(mocks.changePage).toHaveBeenCalledWith(2)

    selector.state.openCreate()
    expect(mocks.openCreate).toHaveBeenCalledTimes(1)

    const payload: CreateExerciseData = { name: '肩推', part: '肩' }
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    expect(selector.state.canAttachImageOnCreate.value).toBe(true)
    await selector.state.submitForm(payload, file)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload, file)
    selector.unmount()
  })
})
