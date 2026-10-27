import { enableAutoUnmount, flushPromises, mount, type DOMWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, reactive, ref, type Ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElCollapse,
  ElCollapseItem,
  ElInputNumber,
  ElRadioButton,
  ElRadioGroup,
} from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDietDashboard } from '@/features/diet-log/test/fixtures'
import type { BatchCreateDietLogData } from '@/features/diet-log/types'
import type {
  UseFoodRecommendationOptions,
  UseFoodRecommendationReturn,
} from '../composables/useFoodRecommendation'
import type { UseRecommendationBlockMarksReturn } from '../composables/useRecommendationBlockMarks'
import type { UseBlocklistNavigationReturn } from '../composables/useBlocklistNavigation'
import { DEFAULT_RECOMMENDATION_REQUEST } from '../constants'
import type { RangeNutrient } from '../types'
import { makeCard, makePool, makeResult } from '../test/fixtures'
import { summarizeSelection } from '../utils/selection'
import FoodRecommendationPanel from './FoodRecommendationPanel.vue'
import RecommendationBundleCard from './RecommendationBundleCard.vue'
import RecommendationFilters from './RecommendationFilters.vue'
import RecommendationFoodCardItem from './RecommendationFoodCardItem.vue'
import RecommendationNutrients from './RecommendationNutrients.vue'
import RecommendationRangeEditor from './RecommendationRangeEditor.vue'
import RecommendationSelection from './RecommendationSelection.vue'
import RecommendationSummaryBar from './RecommendationSummaryBar.vue'
import RecommendationTemplatePicker from './RecommendationTemplatePicker.vue'

const mocks = vi.hoisted(() => ({
  useFoodRecommendation:
    vi.fn<(options: UseFoodRecommendationOptions) => UseFoodRecommendationReturn>(),
  useRecommendationBlockMarks: vi.fn<() => UseRecommendationBlockMarksReturn>(),
  useBlocklistNavigation: vi.fn<(pending: () => boolean) => UseBlocklistNavigationReturn>(),
  goToBlocklist: vi.fn<() => Promise<boolean>>(),
}))

vi.mock('../composables/useFoodRecommendation', () => ({
  useFoodRecommendation: mocks.useFoodRecommendation,
}))
vi.mock('../composables/useRecommendationBlockMarks', () => ({
  useRecommendationBlockMarks: mocks.useRecommendationBlockMarks,
}))
vi.mock('../composables/useBlocklistNavigation', () => ({
  useBlocklistNavigation: mocks.useBlocklistNavigation,
}))

enableAutoUnmount(afterEach)
afterEach(() => document.body.replaceChildren())

function makeRecommendationState(): {
  state: UseFoodRecommendationReturn
  flags: {
    offline: boolean
    canSave: boolean
    canShuffle: boolean
    previous: boolean
    next: boolean
    errors: Partial<Record<RangeNutrient, string>>
    templates: string[]
  }
} {
  const flags = reactive({
    offline: false,
    canSave: true,
    canShuffle: false,
    previous: false,
    next: false,
    errors: {} as Partial<Record<RangeNutrient, string>>,
    templates: ['single', 'double'],
  })
  const selection: UseFoodRecommendationReturn['selection'] = ref([])
  const rateLimitRemaining = ref(0)
  const state: UseFoodRecommendationReturn = {
    result: ref(null),
    request: ref({ ...DEFAULT_RECOMMENDATION_REQUEST }),
    isLoading: ref(false),
    isSlowSearch: ref(false),
    isRateLimited: computed(() => rateLimitRemaining.value > 0),
    rateLimitRemaining,
    isModuleDisabled: ref(false),
    isOffline: computed(() => flags.offline),
    rangeInputs: ref({
      calories: { mode: 'target', min: null, max: null },
      protein: { mode: 'target', min: null, max: null },
      fat: { mode: 'cap', min: null, max: null },
      carbohydrates: { mode: 'none', min: null, max: null },
    }),
    rangeErrors: computed(() => flags.errors),
    depletedNutrients: computed(() => ({
      calories: false,
      protein: true,
      fat: false,
      carbohydrates: false,
    })),
    setRangeMode: vi.fn(),
    setRangeBound: vi.fn(),
    templatePresets: computed(() => [
      { key: 'single', label: '只買 1 樣', template: { slots: [{}] } },
      { key: 'double', label: '主食＋飲料', template: { slots: [{}, {}] } },
    ]),
    selectedTemplateKeys: computed(() => flags.templates),
    isTemplateLimitReached: computed(() => false),
    toggleTemplate: vi.fn(),
    savePreference: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    isSavingPreference: ref(false),
    canSavePreference: computed(() => flags.canSave),
    filterSelection: ref({
      excludeAllergens: [],
      vendorIds: [],
      channels: [],
      excludeCategoryIds: [],
    }),
    allergenOptions: ref([{ value: 'milk', label: '牛奶' }]),
    channelOptions: ref([{ value: 'convenience_store', label: '超商' }]),
    categoryOptions: computed(() => [{ id: 3, name: '飲料' }]),
    vendorGroups: computed(() => [
      { channel: 'convenience_store', label: '超商', vendors: [{ id: 1, name: '全家' }] },
    ]),
    isVendorLimitReached: computed(() => false),
    isChannelLimitReached: computed(() => false),
    isCategoryLimitReached: computed(() => false),
    toggleAllergen: vi.fn(),
    toggleVendor: vi.fn(),
    toggleChannel: vi.fn(),
    toggleExcludedCategory: vi.fn(),
    search: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    shuffle: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    goPrevious: vi.fn(),
    goNext: vi.fn(),
    canShuffle: computed(() => flags.canShuffle),
    canGoPrevious: computed(() => flags.previous),
    canGoNext: computed(() => flags.next),
    historyPosition: computed(() => ({ current: 1, total: 2 })),
    selection,
    selectionSummary: computed(() =>
      summarizeSelection(selection.value, {
        calories: { min: 200, max: 400 },
      }),
    ),
    toggleSelected: vi.fn(),
    addBundleToSelection: vi.fn(),
    removeSelected: vi.fn(),
    setQuantity: vi.fn(),
    commitSelection: vi.fn<() => Promise<boolean>>().mockResolvedValue(false),
    isCommitting: ref(false),
  }
  return { state, flags }
}

let state: UseFoodRecommendationReturn
let flags: ReturnType<typeof makeRecommendationState>['flags']
let marks: UseRecommendationBlockMarksReturn
let blockOffline: Ref<boolean>

const BaseEmptyStateStub = defineComponent({
  props: { title: String, description: String },
  setup(props) {
    return () => h('div', [props.title, props.description])
  },
})

function mountPanel(): ReturnType<typeof mount<typeof FoodRecommendationPanel>> {
  return mount(FoodRecommendationPanel, {
    attachTo: document.body,
    props: {
      mealType: 'lunch',
      mealLabel: '午餐',
      recordDate: '2026-07-25',
      dashboard: createDietDashboard(),
      createBatchLog: vi.fn<(data: BatchCreateDietLogData) => Promise<boolean>>(),
    },
    global: {
      components: {
        ElAlert,
        ElButton,
        ElCheckbox,
        ElCollapse,
        ElCollapseItem,
        ElInputNumber,
        ElRadioButton,
        ElRadioGroup,
        RecommendationBundleCard,
        RecommendationFilters,
        RecommendationFoodCardItem,
        RecommendationNutrients,
        RecommendationRangeEditor,
        RecommendationSelection,
        RecommendationSummaryBar,
        RecommendationTemplatePicker,
      },
      stubs: {
        BaseEmptyState: BaseEmptyStateStub,
        ElIcon: true,
        ElSkeleton: true,
        'i-ep-close': true,
        'i-ep-hide': true,
        'i-ep-arrow-down': true,
      },
    },
  })
}

function button(
  wrapper: ReturnType<typeof mountPanel>,
  text: string,
): DOMWrapper<HTMLButtonElement> {
  const found = wrapper.findAll<HTMLButtonElement>('button').find((item) => item.text() === text)
  if (!found) throw new Error(`Missing button: ${text}`)
  return found
}

describe('FoodRecommendationPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;({ state, flags } = makeRecommendationState())
    blockOffline = ref(false)
    marks = {
      markedIds: ref([]),
      blockedIds: ref(new Set<number>()),
      isSubmitting: ref(false),
      isOffline: computed(() => blockOffline.value),
      isLimitReached: computed(() => false),
      toggleMark: vi.fn(),
      clearMarks: vi.fn(),
      submitMarks: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
    }
    mocks.useFoodRecommendation.mockReturnValue(state)
    mocks.useRecommendationBlockMarks.mockReturnValue(marks)
    mocks.useBlocklistNavigation.mockReturnValue({ goToBlocklist: mocks.goToBlocklist })
    mocks.goToBlocklist.mockResolvedValue(false)
  })

  it('顯示餐別、條件摘要與免責文案；props 更新傳入 composable，saved 與關閉事件向外送出', async () => {
    const wrapper = mountPanel()
    const options = mocks.useFoodRecommendation.mock.calls[0]![0]
    expect(wrapper.text()).toContain('幫我推薦 · 午餐')
    expect(wrapper.text()).toContain('尚未設定範圍')
    expect(wrapper.text()).toContain('實際販售情況以門市為準')
    expect(wrapper.text()).toContain('不構成醫療或營養建議')
    expect(options.dashboard.value).toEqual(wrapper.props('dashboard'))
    expect(options.createBatchLog).toBe(wrapper.props('createBatchLog'))

    await wrapper.setProps({ mealType: 'dinner', recordDate: '2026-07-26', dashboard: null })
    expect(options.mealType.value).toBe('dinner')
    expect(options.recordDate.value).toBe('2026-07-26')
    expect(options.dashboard.value).toBeNull()
    await options.onSaved()
    await wrapper.get('[aria-label="關閉食物推薦"]').trigger('click')
    expect(wrapper.emitted('saved')).toEqual([[]])
    expect(wrapper.emitted('close')).toEqual([[]])

    state.rangeInputs.value.calories = { mode: 'target', min: 300, max: 500 }
    await nextTick()
    expect(wrapper.text()).toContain('熱量 300–500')
  })

  it('搜尋成功才收合條件；失敗留在條件區，按鈕可重新展開', async () => {
    const wrapper = mountPanel()
    const toggle = wrapper.get('[aria-controls="food-rec-settings"]')
    await button(wrapper, '搜尋搭配').trigger('click')
    await flushPromises()
    expect(toggle.attributes('aria-expanded')).toBe('true')

    vi.mocked(state.search).mockImplementation(async (): Promise<void> => {
      state.result.value = makeResult()
    })
    await button(wrapper, '搜尋搭配').trigger('click')
    await flushPromises()
    expect(state.search).toHaveBeenCalledTimes(2)
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('#food-rec-settings').isVisible()).toBe(false)
    await wrapper.get('[aria-controls="food-rec-settings"]').trigger('click')
    expect(wrapper.get('[aria-controls="food-rec-settings"]').attributes('aria-expanded')).toBe(
      'true',
    )
    expect(wrapper.get('#food-rec-settings').isVisible()).toBe(true)
  })

  it.each(['loading', 'offline', 'rateLimit', 'rangeError', 'noTemplate'] as const)(
    '%s 時停用搜尋，狀態恢復後可搜尋',
    async (reason) => {
      const wrapper = mountPanel()
      if (reason === 'loading') state.isLoading.value = true
      if (reason === 'offline') flags.offline = true
      if (reason === 'rateLimit') state.rateLimitRemaining.value = 5
      if (reason === 'rangeError') flags.errors = { calories: '下限不能大於上限' }
      if (reason === 'noTemplate') flags.templates = []
      await nextTick()
      const searchButton = button(wrapper, reason === 'rateLimit' ? '請稍候 5 秒' : '搜尋搭配')
      expect(searchButton.element.disabled).toBe(true)
      await searchButton.trigger('click')
      expect(state.search).not.toHaveBeenCalled()
      if (reason === 'offline') expect(wrapper.text()).toContain('目前離線，連線後才能搜尋推薦')
      if (reason === 'rateLimit') expect(wrapper.text()).toContain('請求太頻繁')
      if (reason === 'rangeError')
        expect(wrapper.get('[role="alert"]').text()).toBe('下限不能大於上限')
      if (reason === 'noTemplate') expect(wrapper.text()).toContain('請至少勾選一個搭配方式')

      state.isLoading.value = false
      flags.offline = false
      state.rateLimitRemaining.value = 0
      flags.errors = {}
      flags.templates = ['single']
      await nextTick()
      expect(button(wrapper, '搜尋搭配').element.disabled).toBe(false)
    },
  )

  it('模組停用時顯示說明並隱藏條件和記錄操作；慢速搜尋顯示載入提示', async () => {
    const wrapper = mountPanel()
    state.isLoading.value = true
    await nextTick()
    expect(wrapper.get('[aria-label="搜尋中"]').attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).not.toContain('搜尋條件較多，請稍候')
    state.isSlowSearch.value = true
    await nextTick()
    expect(wrapper.text()).toContain('搜尋條件較多，請稍候')

    state.isModuleDisabled.value = true
    await nextTick()
    expect(wrapper.text()).toContain('推薦功能暫時停用')
    expect(wrapper.find('[aria-label="推薦條件"]').exists()).toBe(false)
    expect(wrapper.findComponent(RecommendationSelection).exists()).toBe(false)
  })

  it('結果優先選有搭配的分頁，切頁對應候選位置；黑名單隱藏整組與候選並移除已選項目', async () => {
    const wrapper = mountPanel()
    const card = makeCard(2, { quantity: 2 })
    const bundle = { template_index: 1, items: [card, makeCard(3)], totals: card.package_nutrition }
    state.result.value = makeResult({
      bundles: [bundle],
      pools: [makePool(0, 0), { ...makePool(1, 0), items: [card] }, makePool(1, 1)],
    })
    await nextTick()
    expect(wrapper.get('[data-test="template-tab-1"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.text()).toContain('目前為固定範例資料')
    expect(wrapper.get('[aria-label="候選池"]').text()).toContain('位置 2')
    expect(wrapper.getComponent(RecommendationBundleCard).props('bundle')).toEqual(bundle)
    expect(wrapper.text()).toContain('建議買 2 包')
    expect(wrapper.text()).toContain('整組加總')
    await button(wrapper, '整組加入').trigger('click')
    expect(state.addBundleToSelection).toHaveBeenCalledWith(bundle.items)

    await wrapper.get('[data-test="template-tab-0"]').trigger('click')
    expect(wrapper.text()).toContain('找不到完全符合的搭配')
    expect(wrapper.get('[aria-label="候選池"]').text()).toContain('測試食物 0')
    expect(wrapper.get('[aria-label="候選池"]').text()).not.toContain('位置 1')
    await wrapper.get('[data-test="template-tab-1"]').trigger('click')

    state.selection.value = [
      { card, quantity: 1 },
      { card: makeCard(11), quantity: 1 },
    ]
    marks.blockedIds.value = new Set([2])
    await nextTick()
    expect(state.removeSelected).toHaveBeenCalledExactlyOnceWith(2)
    expect(wrapper.findComponent(RecommendationBundleCard).exists()).toBe(false)
    expect(wrapper.get('[aria-label="候選池"]').text()).not.toContain(card.name)
    expect(wrapper.get('[aria-label="候選池"]').text()).toContain('測試食物 11')

    state.result.value = makeResult({ bundles: [], pools: [], warnings: [] })
    await nextTick()
    expect(wrapper.get('[data-test="template-tab-0"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[aria-label="提示"]').exists()).toBe(false)
    state.result.value = null
    await nextTick()
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
  })

  it('候選支援點擊、Enter 與 Space；黑名單按鈕不觸發選取，已選及標記顯示同步', async () => {
    const wrapper = mountPanel()
    const card = makeCard(1)
    state.request.value = { ...DEFAULT_RECOMMENDATION_REQUEST, templates: [{ slots: [{}] }] }
    state.result.value = makeResult({ pools: [{ ...makePool(0, 0), items: [card] }] })
    await nextTick()
    const candidate = wrapper.get('[aria-label="候選池"] [role="button"]')
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    expect(candidate.attributes('aria-pressed')).toBe('false')
    await candidate.trigger('click')
    await candidate.trigger('keydown', { key: 'Enter' })
    await candidate.trigger('keydown', { key: ' ' })
    expect(state.toggleSelected).toHaveBeenCalledTimes(3)
    expect(state.toggleSelected).toHaveBeenCalledWith(card)

    const markButton = candidate.get('[data-test="block-mark-1"]')
    await markButton.trigger('click')
    await markButton.trigger('keydown', { key: 'Enter' })
    await markButton.trigger('keydown', { key: ' ' })
    expect(marks.toggleMark).toHaveBeenCalledExactlyOnceWith(card)
    expect(state.toggleSelected).toHaveBeenCalledTimes(3)
    await wrapper
      .getComponent(RecommendationBundleCard)
      .getComponent(RecommendationFoodCardItem)
      .trigger('click')
    expect(state.toggleSelected).toHaveBeenCalledTimes(3)

    state.selection.value = [{ card, quantity: 1 }]
    marks.markedIds.value = [1]
    await nextTick()
    expect(candidate.attributes('aria-pressed')).toBe('true')
    expect(candidate.text()).toContain('已加入')
    expect(markButton.attributes('aria-pressed')).toBe('true')
    expect(markButton.text()).toBe('已標記不再推薦')
  })

  it('範圍、搭配與四種篩選事件帶正確參數委派；預設儲存按鈕反映可用及載入狀態', async () => {
    const wrapper = mountPanel()
    const range = wrapper.getComponent(RecommendationRangeEditor)
    range.findAllComponents(ElRadioGroup)[0]!.vm.$emit('update:modelValue', 'cap')
    const bounds = range.findAllComponents(ElInputNumber)
    bounds[0]!.vm.$emit('update:modelValue', undefined)
    bounds[1]!.vm.$emit('update:modelValue', 500)
    expect(state.setRangeMode).toHaveBeenCalledWith('calories', 'cap')
    expect(state.setRangeBound).toHaveBeenCalledWith('calories', 'min', null)
    expect(state.setRangeBound).toHaveBeenCalledWith('calories', 'max', 500)

    const picker = wrapper.getComponent(RecommendationTemplatePicker)
    picker.getComponent(ElCheckbox).vm.$emit('update:modelValue', false)
    expect(state.toggleTemplate).toHaveBeenCalledWith('single', false)
    const filters = wrapper.getComponent(RecommendationFilters)
    filters.vm.$emit('toggle-allergen', 'milk', true)
    filters.vm.$emit('toggle-vendor', 1, true)
    filters.vm.$emit('toggle-channel', 'convenience_store', false)
    filters.vm.$emit('toggle-category', 3, true)
    expect(state.toggleAllergen).toHaveBeenCalledWith('milk', true)
    expect(state.toggleVendor).toHaveBeenCalledWith(1, true)
    expect(state.toggleChannel).toHaveBeenCalledWith('convenience_store', false)
    expect(state.toggleExcludedCategory).toHaveBeenCalledWith(3, true)

    await button(wrapper, '儲存為我的預設').trigger('click')
    expect(state.savePreference).toHaveBeenCalledTimes(1)
    flags.canSave = false
    flags.offline = true
    state.isSavingPreference.value = true
    await nextTick()
    expect(button(wrapper, '儲存為我的預設').element.disabled).toBe(true)
    expect(button(wrapper, '儲存為我的預設').classes()).toContain('is-loading')
    expect(wrapper.text()).toContain('離線時無法儲存，連線後再試')
  })

  it('歷史控制反映可前後切換與載入狀態；點擊委派對應操作', async () => {
    flags.canShuffle = true
    const wrapper = mountPanel()
    expect(wrapper.text()).toContain('1 / 2')
    expect(button(wrapper, '上一批').element.disabled).toBe(true)
    expect(button(wrapper, '下一批').element.disabled).toBe(true)
    flags.previous = true
    flags.next = true
    await nextTick()
    await button(wrapper, '上一批').trigger('click')
    await button(wrapper, '下一批').trigger('click')
    await button(wrapper, '換一批').trigger('click')
    expect(state.goPrevious).toHaveBeenCalledTimes(1)
    expect(state.goNext).toHaveBeenCalledTimes(1)
    expect(state.shuffle).toHaveBeenCalledTimes(1)
    state.isLoading.value = true
    await nextTick()
    for (const label of ['上一批', '下一批', '換一批']) {
      expect(button(wrapper, label).element.disabled).toBe(true)
    }
  })

  it('已選清單可展開、改包數與移除；空清單及記錄中不可送出，成功才關閉', async () => {
    const wrapper = mountPanel()
    expect(button(wrapper, '確認記錄到午餐').element.disabled).toBe(true)
    expect(wrapper.get('#food-rec-selection').isVisible()).toBe(false)
    const toggle = wrapper.get('[aria-controls="food-rec-selection"]')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#food-rec-selection').text()).toContain('還沒有選擇任何食物')
    state.selection.value = [{ card: makeCard(1), quantity: 1 }]
    await nextTick()
    expect(wrapper.get('#food-rec-selection').text()).toContain('小計：300 kcal')
    expect(wrapper.get('[aria-label="Selection 摘要"]').text()).toContain('在範圍內')
    const quantity = wrapper.getComponent(RecommendationSelection).getComponent(ElInputNumber)
    quantity.vm.$emit('update:modelValue', undefined)
    expect(state.setQuantity).not.toHaveBeenCalled()
    quantity.vm.$emit('update:modelValue', 1.5)
    expect(state.setQuantity).toHaveBeenCalledWith(1, 1.5)
    await button(wrapper, '移除').trigger('click')
    expect(state.removeSelected).toHaveBeenCalledWith(1)
    await button(wrapper, '確認記錄到午餐').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('close')).toBeUndefined()
    state.isCommitting.value = true
    await nextTick()
    expect(button(wrapper, '紀錄中...').element.disabled).toBe(true)
    state.isCommitting.value = false
    vi.mocked(state.commitSelection).mockResolvedValue(true)
    await nextTick()
    await button(wrapper, '確認記錄到午餐').trigger('click')
    await flushPromises()
    expect(state.commitSelection).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('close')).toEqual([[]])
  })

  it('黑名單狀態列顯示數量與送出狀態；導覽依未儲存內容確認，確認成功才關閉', async () => {
    const wrapper = mountPanel()
    const hasPending = mocks.useBlocklistNavigation.mock.calls[0]![0]
    expect(hasPending()).toBe(false)
    expect(wrapper.find('[data-test="block-bar"]').exists()).toBe(false)
    marks.markedIds.value = [1, 2]
    await nextTick()
    expect(hasPending()).toBe(true)
    expect(wrapper.get('[data-test="block-bar"]').text()).toContain('已標記 2 樣')
    await button(wrapper, '取消標記').trigger('click')
    await button(wrapper, '加入黑名單').trigger('click')
    expect(marks.clearMarks).toHaveBeenCalledTimes(1)
    expect(marks.submitMarks).toHaveBeenCalledTimes(1)
    marks.isSubmitting.value = true
    blockOffline.value = true
    await nextTick()
    expect(button(wrapper, '取消標記').element.disabled).toBe(true)
    expect(button(wrapper, '離線無法加入').element.disabled).toBe(true)

    marks.markedIds.value = []
    state.selection.value = [{ card: makeCard(1), quantity: 1 }]
    expect(hasPending()).toBe(true)
    await wrapper.get('[data-test="open-blocklist"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('close')).toBeUndefined()
    mocks.goToBlocklist.mockResolvedValue(true)
    await wrapper.get('[data-test="open-blocklist"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('close')).toEqual([[]])
  })
})
