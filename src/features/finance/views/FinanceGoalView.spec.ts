import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceAccount, createFinanceGoal } from '../test/fixtures'
import FinanceGoalView from './FinanceGoalView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn(),
  handleArchive: vi.fn(),
  handleDelete: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
}))

vi.mock('../composables/useFinanceGoalPageFlow', () => ({
  useFinanceGoalPageFlow: () => mocks.createState(),
}))

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

const GoalCardStub = defineComponent({
  name: 'GoalCard',
  props: {
    goal: { type: Object, required: true },
    archiving: Boolean,
  },
  emits: {
    edit: (item: object): boolean => Boolean(item),
    delete: (id: number): boolean => id > 0,
    archive: (item: object): boolean => Boolean(item),
  },
  setup(props, { emit }) {
    const goal = props.goal as ReturnType<typeof createFinanceGoal>
    return () =>
      h('article', { 'data-test': `goal-${goal.id}`, 'data-archiving': props.archiving }, [
        goal.name,
        h('button', { 'data-test': 'edit-goal', onClick: () => emit('edit', goal) }),
        h('button', { 'data-test': 'delete-goal', onClick: () => emit('delete', goal.id) }),
        h('button', { 'data-test': 'archive-goal', onClick: () => emit('archive', goal) }),
      ])
  },
})

function setState(hasData: boolean): ReturnType<typeof ref<string>> {
  const goal = createFinanceGoal()
  const selectedStatus = ref('active')
  mocks.createState.mockReturnValue({
    accounts: ref([createFinanceAccount()]),
    archivingGoalId: ref(hasData ? goal.id : null),
    editingItem: ref(null),
    goalsForBinding: ref(hasData ? [goal] : []),
    handleArchive: mocks.handleArchive,
    handleDelete: mocks.handleDelete,
    handleSubmit: vi.fn(),
    isLoading: ref(false),
    isSubmitting: ref(false),
    list: ref(hasData ? [goal] : []),
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    selectedStatus,
    showDialog: ref(false),
    statusFilterOptions: [
      { label: '進行中', value: 'active' },
      { label: '已完成', value: 'completed' },
      { label: '已封存', value: 'archived' },
    ],
    totalProgress: computed(() => 25),
  })
  return selectedStatus
}

function mountView(): ReturnType<typeof mount> {
  return mount(FinanceGoalView, {
    global: {
      stubs: {
        BaseCard: SlotStub,
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        ElIcon: true,
        GoalCard: GoalCardStub,
        GoalFormDialog: true,
      },
    },
  })
}

describe('FinanceGoalView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空狀態與 FAB 均開啟新增目標', async () => {
    setState(false)
    const wrapper = mountView()

    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增儲蓄目標"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(2)
  })

  it('呈現統計、封存中的目標，並轉送卡片操作', async () => {
    setState(true)
    const wrapper = mountView()

    expect(wrapper.text()).toContain('目標數量')
    expect(wrapper.text()).toContain('25%')
    expect(wrapper.get('[data-test="goal-8"]').attributes('data-archiving')).toBe('true')
    await wrapper.get('[data-test="edit-goal"]').trigger('click')
    await wrapper.get('[data-test="delete-goal"]').trigger('click')
    await wrapper.get('[data-test="archive-goal"]').trigger('click')
    expect(mocks.openEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }))
    expect(mocks.handleDelete).toHaveBeenCalledWith(8)
    expect(mocks.handleArchive).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }))
  })

  it('狀態篩選按鈕更新選取狀態並顯示完成提示', async () => {
    const selectedStatus = setState(true)
    const wrapper = mountView()
    const completedButton = wrapper.findAll('button').find((button) => button.text() === '已完成')

    expect(completedButton).toBeDefined()
    await completedButton?.trigger('click')
    await nextTick()
    expect(selectedStatus.value).toBe('completed')
    expect(wrapper.text()).toContain('已達標目標可選擇繼續累積')
  })
})
