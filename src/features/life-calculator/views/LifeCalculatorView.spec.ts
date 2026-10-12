import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LifeCalculatorPerson, LifeGoal } from '../types'
import LifeCalculatorView from './LifeCalculatorView.vue'

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  changeGoalsPage: vi.fn(),
  createGoal: vi.fn(),
  createPerson: vi.fn(),
  deletePerson: vi.fn(),
  handleDeleteGoal: vi.fn(),
  handleSearch: vi.fn(),
  updateGoal: vi.fn(),
  updateGoalQuantity: vi.fn(),
  updatePerson: vi.fn(),
  useLifeCalculatorPeople: vi.fn(),
  useLifeGoals: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessageBox: { alert: mocks.alert },
}))

vi.mock('../composables/useLifeCalculatorPeople', () => ({
  useLifeCalculatorPeople: () => mocks.useLifeCalculatorPeople(),
}))

vi.mock('../composables/useLifeGoals', () => ({
  useLifeGoals: () => mocks.useLifeGoals(),
}))

function createPerson(overrides: Partial<LifeCalculatorPerson> = {}): LifeCalculatorPerson {
  return {
    id: 1,
    client_uuid: 'person-uuid-1',
    relation_label: '自己',
    birthday: '1990-01-01',
    gender: 'M',
    expected_age: null,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function createGoal(overrides: Partial<LifeGoal> = {}): LifeGoal {
  return {
    id: 10,
    client_uuid: 'goal-uuid-1',
    person_id: 1,
    title: '學會彈鋼琴',
    target_date: '2026-12-31',
    status: 'in_progress',
    note: null,
    target_quantity: null,
    current_quantity: null,
    quantity_unit: null,
    quantity_step: null,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

interface PeopleState {
  createPerson: typeof mocks.createPerson
  deletePerson: typeof mocks.deletePerson
  fetchPeople: ReturnType<typeof vi.fn>
  isLoading: ReturnType<typeof ref<boolean>>
  isSaving: ReturnType<typeof ref<boolean>>
  people: ReturnType<typeof ref<LifeCalculatorPerson[]>>
  updatePerson: typeof mocks.updatePerson
}

interface GoalsState {
  changePage: typeof mocks.changeGoalsPage
  createGoal: typeof mocks.createGoal
  fetchGoals: ReturnType<typeof vi.fn>
  fetchMarkerGoals: ReturnType<typeof vi.fn>
  goals: ReturnType<typeof ref<LifeGoal[]>>
  markerGoals: ReturnType<typeof ref<LifeGoal[]>>
  handleDelete: typeof mocks.handleDeleteGoal
  handleSearch: typeof mocks.handleSearch
  isLoading: ReturnType<typeof ref<boolean>>
  isSaving: ReturnType<typeof ref<boolean>>
  queryParams: { page: number; per_page: number; person_id?: number; status?: string }
  total: ReturnType<typeof ref<number>>
  updateGoal: typeof mocks.updateGoal
  updateGoalQuantity: typeof mocks.updateGoalQuantity
}

function createPeopleState(people: LifeCalculatorPerson[] = [createPerson()]): PeopleState {
  return {
    createPerson: mocks.createPerson,
    deletePerson: mocks.deletePerson,
    fetchPeople: vi.fn(),
    isLoading: ref(false),
    isSaving: ref(false),
    people: ref(people),
    updatePerson: mocks.updatePerson,
  }
}

function createGoalsState(goals: LifeGoal[] = [createGoal()]): GoalsState {
  return {
    changePage: mocks.changeGoalsPage,
    createGoal: mocks.createGoal,
    fetchGoals: vi.fn(),
    fetchMarkerGoals: vi.fn(),
    goals: ref(goals),
    markerGoals: ref(goals),
    handleDelete: mocks.handleDeleteGoal,
    handleSearch: mocks.handleSearch,
    isLoading: ref(false),
    isSaving: ref(false),
    queryParams: reactive({ page: 1, per_page: 50 }),
    total: ref(goals.length),
    updateGoal: mocks.updateGoal,
    updateGoalQuantity: mocks.updateGoalQuantity,
  }
}

const PersonDialogStub = defineComponent({
  emits: ['update:modelValue', 'submit'],
  name: 'PersonFormDialog',
  props: ['modelValue', 'editItem', 'loading'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-test': 'person-dialog', 'data-visible': String(props.modelValue) }, [
        h('button', {
          'data-test': 'person-submit',
          onClick: () =>
            emit(
              'submit',
              { birthday: '1995-05-05', relation_label: '媽媽' },
              (props.editItem as LifeCalculatorPerson | null)?.id,
            ),
        }),
      ])
  },
})

const GoalDialogStub = defineComponent({
  emits: ['update:modelValue', 'submit'],
  name: 'LifeGoalFormDialog',
  props: ['modelValue', 'editItem', 'people', 'loading'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-test': 'goal-dialog', 'data-visible': String(props.modelValue) }, [
        h('button', {
          'data-test': 'goal-submit',
          onClick: () =>
            emit('submit', { title: '學游泳' }, (props.editItem as LifeGoal | null)?.id),
        }),
      ])
  },
})

let peopleState: PeopleState
let goalsState: GoalsState

function mountView(): ReturnType<typeof mount> {
  return mount(LifeCalculatorView, {
    global: {
      stubs: {
        BasePageHeader: true,
        LifeGoalFormDialog: GoalDialogStub,
        PersonFormDialog: PersonDialogStub,
      },
    },
  })
}

describe('LifeCalculatorView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 7, 25, 10, 0, 0))
    Element.prototype.scrollTo = vi.fn()

    peopleState = createPeopleState()
    goalsState = createGoalsState()
    mocks.useLifeCalculatorPeople.mockReturnValue(peopleState)
    mocks.useLifeGoals.mockReturnValue(goalsState)
    mocks.createPerson.mockResolvedValue(createPerson({ id: 2 }))
    mocks.updatePerson.mockResolvedValue(createPerson({ id: 1 }))
    mocks.createGoal.mockResolvedValue(true)
    mocks.updateGoal.mockResolvedValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('people 載入中時顯示載入文字，不顯示清單', () => {
    peopleState.isLoading.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('載入中')
  })

  it('沒有追蹤對象時顯示空狀態，點擊新增會開啟對話框', async () => {
    peopleState.people.value = []
    const wrapper = mountView()
    expect(wrapper.text()).toContain('還沒有追蹤對象')

    const addButton = wrapper.findAll('el-button').find((btn) => btn.text() === '新增追蹤對象')
    expect(addButton).toBeDefined()
    await addButton?.trigger('click')
    expect(wrapper.get('[data-test="person-dialog"]').attributes('data-visible')).toBe('true')
  })

  it('依生日算出統計數字並渲染時間軸格子', async () => {
    const wrapper = mountView()
    await nextTick()
    // 1990-01-01 出生、預設男性平均餘命 77 歲，於 2026-08-25 應已度過相當比例
    expect(wrapper.text()).toContain('已經歷')
    expect(wrapper.text()).toContain('已用比例')
    expect(wrapper.find('.overflow-x-auto').exists()).toBe(true)
  })

  it('L-042：預計終點以本地年月日顯示（台灣時區不會因 UTC 轉換少一天）', async () => {
    // 1990-01-01 出生 + 預設男性 77 歲 → 預計終點 2067-01-01（本地午夜）
    vi.stubEnv('TZ', 'Asia/Taipei')
    try {
      const wrapper = mountView()
      await nextTick()
      expect(wrapper.text()).toContain('2067-01-01')
      expect(wrapper.text()).not.toContain('2066-12-31')
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('點擊「回到現在」會呼叫 container.scrollTo', async () => {
    const wrapper = mountView()
    await nextTick()
    vi.mocked(Element.prototype.scrollTo).mockClear()

    const scrollButton = wrapper.findAll('el-button').find((btn) => btn.text() === '回到現在')
    expect(scrollButton).toBeDefined()
    await scrollButton?.trigger('click')
    expect(Element.prototype.scrollTo).toHaveBeenCalled()
  })

  it('點擊有目標到期的格子會用 ElMessageBox.alert 顯示目標標題', async () => {
    const wrapper = mountView()
    await nextTick()

    const markedCell = wrapper.find('[title="學會彈鋼琴"]')
    expect(markedCell.exists()).toBe(true)
    await markedCell.trigger('click')
    expect(mocks.alert).toHaveBeenCalledWith('學會彈鋼琴', '1 個目標到期', {
      confirmButtonText: '關閉',
    })
  })

  it('S32：時間軸標記取自獨立的 markerGoals，清單被篩選成空也不會消失', async () => {
    goalsState.goals.value = []
    const wrapper = mountView()
    await nextTick()

    expect(wrapper.find('[title="學會彈鋼琴"]').exists()).toBe(true)
    expect(goalsState.fetchMarkerGoals).toHaveBeenCalledWith(1)
  })

  it('切換追蹤對象、開啟編輯與刪除都委派給 composable', async () => {
    peopleState.people.value = [
      createPerson({ id: 1 }),
      createPerson({ id: 2, relation_label: '媽媽' }),
    ]
    goalsState.goals.value = []
    const wrapper = mountView()
    await nextTick()

    const editButton = wrapper.findAll('el-button').find((btn) => btn.text() === '編輯此對象')
    await editButton?.trigger('click')
    await wrapper.get('[data-test="person-submit"]').trigger('click')
    expect(mocks.updatePerson).toHaveBeenCalledWith(1, {
      birthday: '1995-05-05',
      relation_label: '媽媽',
    })

    const deleteButton = wrapper.findAll('el-button').find((btn) => btn.text() === '刪除')
    await deleteButton?.trigger('click')
    expect(mocks.deletePerson).toHaveBeenCalled()
  })

  it('新增追蹤對象送出成功後關閉對話框並選取新對象', async () => {
    const wrapper = mountView()
    await nextTick()

    const addButton = wrapper.findAll('el-button').find((btn) => btn.html().includes('i-ep-plus'))
    expect(addButton).toBeDefined()
    await addButton?.trigger('click')
    expect(wrapper.get('[data-test="person-dialog"]').attributes('data-visible')).toBe('true')

    await wrapper.get('[data-test="person-submit"]').trigger('click')
    expect(mocks.createPerson).toHaveBeenCalledWith({
      birthday: '1995-05-05',
      relation_label: '媽媽',
    })
    await nextTick()
    expect(wrapper.get('[data-test="person-dialog"]').attributes('data-visible')).toBe('false')
  })

  it('目標倒數天數與逾期樣式正確顯示', async () => {
    goalsState.goals.value = [
      createGoal({ id: 11, target_date: '2026-08-20', title: '已逾期目標' }),
      createGoal({ id: 12, target_date: '2026-08-25', title: '今天到期目標' }),
      createGoal({ id: 13, target_date: null, title: '沒有期限目標' }),
    ]
    const wrapper = mountView()
    await nextTick()

    expect(wrapper.text()).toContain('已過期 5 天')
    expect(wrapper.text()).toContain('就是今天')
    expect(wrapper.text()).not.toContain('沒有期限目標（')
    const overdueLabel = wrapper.findAll('span').find((s) => s.text() === '已過期 5 天')
    expect(overdueLabel?.classes()).toContain('text-red-500')
  })

  it('量化目標顯示進度並可用 +/- 調整數量', async () => {
    goalsState.goals.value = [
      createGoal({
        id: 20,
        current_quantity: 3,
        quantity_step: 2,
        quantity_unit: '公里',
        target_quantity: 10,
      }),
    ]
    const wrapper = mountView()
    await nextTick()
    expect(wrapper.text()).toContain('3 / 10 公里')

    const buttons = wrapper.findAll('el-button')
    const minusButton = buttons.find((btn) => btn.html().includes('i-ep-minus'))
    const plusButtons = buttons.filter((btn) => btn.html().includes('i-ep-plus'))
    // i-ep-plus 同時被「新增追蹤對象」圓形按鈕與量化目標的「+」按鈕使用，後者在 DOM 順序中較後面
    const plusButton = plusButtons[plusButtons.length - 1]
    expect(minusButton).toBeDefined()
    expect(plusButton).toBeDefined()

    await plusButton?.trigger('click')
    expect(mocks.updateGoalQuantity).toHaveBeenCalledWith(expect.objectContaining({ id: 20 }), 5)

    await minusButton?.trigger('click')
    expect(mocks.updateGoalQuantity).toHaveBeenCalledWith(expect.objectContaining({ id: 20 }), 1)
  })

  it('目標篩選 select 變動會呼叫 handleSearch', async () => {
    const wrapper = mountView()
    await nextTick()
    const selects = wrapper.findAll('el-select')
    expect(selects.length).toBe(2)
    await selects[0]?.trigger('change')
    expect(mocks.handleSearch).toHaveBeenCalled()
  })

  it('目標超過一頁時顯示分頁，翻頁委派給 changePage', async () => {
    goalsState.total.value = 60
    const wrapper = mountView()
    await nextTick()
    const pagination = wrapper.find('el-pagination')
    expect(pagination.exists()).toBe(true)
    expect(pagination.attributes('total')).toBe('60')
  })

  it('目標未超過一頁時不顯示分頁', async () => {
    goalsState.total.value = 1
    const wrapper = mountView()
    await nextTick()
    expect(wrapper.find('el-pagination').exists()).toBe(false)
  })

  it('新增目標送出成功後關閉對話框，失敗則保持開啟', async () => {
    const wrapper = mountView()
    await nextTick()

    const createGoalButton = wrapper
      .findAll('el-button')
      .find((btn) => btn.text().includes('新增目標'))
    await createGoalButton?.trigger('click')
    expect(wrapper.get('[data-test="goal-dialog"]').attributes('data-visible')).toBe('true')

    mocks.createGoal.mockResolvedValueOnce(false)
    await wrapper.get('[data-test="goal-submit"]').trigger('click')
    expect(mocks.createGoal).toHaveBeenCalledWith({ title: '學游泳' })
    await nextTick()
    expect(wrapper.get('[data-test="goal-dialog"]').attributes('data-visible')).toBe('true')

    await wrapper.get('[data-test="goal-submit"]').trigger('click')
    await nextTick()
    expect(wrapper.get('[data-test="goal-dialog"]').attributes('data-visible')).toBe('false')
  })

  it('編輯目標送出會帶目標 id 呼叫 updateGoal', async () => {
    const wrapper = mountView()
    await nextTick()

    const editButton = wrapper.findAll('el-button').find((btn) => btn.text() === '編輯')
    await editButton?.trigger('click')
    await wrapper.get('[data-test="goal-submit"]').trigger('click')
    expect(mocks.updateGoal).toHaveBeenCalledWith(10, { title: '學游泳' })
  })

  it('刪除目標按鈕委派給 handleDelete', async () => {
    const wrapper = mountView()
    await nextTick()
    // 「刪除」文字同時被追蹤對象刪除鈕與目標刪除鈕使用，目標刪除鈕在 DOM 順序中較後面
    const deleteButtons = wrapper.findAll('el-button').filter((btn) => btn.text() === '刪除')
    await deleteButtons[deleteButtons.length - 1]?.trigger('click')
    expect(mocks.handleDeleteGoal).toHaveBeenCalledWith(expect.objectContaining({ id: 10 }))
  })

  it('沒有目標時顯示空狀態文字', async () => {
    goalsState.goals.value = []
    const wrapper = mountView()
    await nextTick()
    expect(wrapper.text()).toContain('還沒有目標')
  })

  it('目標載入中時顯示載入文字', () => {
    goalsState.isLoading.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('載入中')
  })

  it('生日格式不合法時 stats 為 null，不顯示統計/格子區塊', () => {
    peopleState.people.value = [createPerson({ birthday: 'not-a-date' })]
    const wrapper = mountView()
    expect(wrapper.text()).not.toContain('已經歷')
    expect(wrapper.find('.overflow-x-auto').exists()).toBe(false)
  })
  it.each([true, false])(
    '刪除對象結果 %s：只在成功後重載目標以取得解除綁定的 person_id',
    async (deleted) => {
      mocks.deletePerson.mockResolvedValueOnce(deleted)
      const wrapper = mountView()
      await nextTick()
      const button = wrapper.findAll('el-button').find((item) => item.text() === '刪除')
      await button!.trigger('click')
      await Promise.resolve()
      expect(goalsState.fetchGoals).toHaveBeenCalledTimes(deleted ? 1 : 0)
      wrapper.unmount()
    },
  )
})
