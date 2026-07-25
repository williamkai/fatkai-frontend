import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import BodyMetricView from './BodyMetricView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn(),
  handleChartRangeChange: vi.fn(),
  handleDelete: vi.fn(),
  handleSubmit: vi.fn(),
  openDialog: vi.fn(),
}))

vi.mock('../composables/useBodyMetricPage', () => ({
  useBodyMetricPage: () => mocks.createState(),
}))

const SummaryStub = defineComponent({
  name: 'BodyMetricSummary',
  props: { modelValue: { type: String, required: true } },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(props, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'summary',
          'data-value': props.modelValue,
          onClick: () => emit('update:modelValue', '2026-07-24'),
        },
        props.modelValue,
      )
  },
})

const HistoryBoardStub = defineComponent({
  name: 'BodyMetricHistoryBoard',
  props: { items: { type: Array, required: true } },
  emits: {
    create: (): boolean => true,
    delete: (id: number): boolean => id > 0,
    edit: (item: object): boolean => Boolean(item),
    rangeChange: (range: object): boolean => Boolean(range),
  },
  setup(props, { emit }) {
    const item = props.items[0] as ReturnType<typeof createBodyMetric>
    return () =>
      h(
        'div',
        { 'data-items': props.items.map((entry) => (entry as { id: number }).id).join(',') },
        [
          h('button', { 'data-test': 'create', onClick: () => emit('create') }),
          h('button', { 'data-test': 'edit', onClick: () => emit('edit', item) }),
          h('button', { 'data-test': 'delete', onClick: () => emit('delete', item.id) }),
          h('button', {
            'data-test': 'range',
            onClick: () => emit('rangeChange', { end: '2026-07-31', start: '2026-07-01' }),
          }),
        ],
      )
  },
})

const FormDialogStub = defineComponent({
  name: 'BodyMetricFormDialog',
  emits: {
    submit: (payload: object): boolean => Boolean(payload),
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'submit',
        onClick: () => emit('submit', { record_date: '2026-07-25', weight: 70 }),
      })
  },
})

function mountView(): ReturnType<typeof mount> {
  return mount(BodyMetricView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BodyMetricFormDialog: FormDialogStub,
        BodyMetricHistoryBoard: HistoryBoardStub,
        BodyMetricSummary: SummaryStub,
        ElIcon: true,
      },
    },
  })
}

describe('BodyMetricView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const older = createBodyMetric({ id: 1, record_date: '2026-07-20' })
    const newer = createBodyMetric({ id: 2, record_date: '2026-07-25' })
    mocks.createState.mockReturnValue({
      currentChartRange: ref({ end: '2026-07-31', start: '2026-07-01' }),
      editingItem: ref(null),
      handleChartRangeChange: mocks.handleChartRangeChange,
      handleDelete: mocks.handleDelete,
      handleSubmit: mocks.handleSubmit,
      historyLoading: ref(false),
      isDialogVisible: ref(false),
      isFormSubmitting: ref(false),
      isLatestLoading: ref(false),
      isRangeIncomplete: ref(false),
      latestItem: ref(newer),
      openDialog: mocks.openDialog,
      selectedDate: ref('2026-07-25'),
      sortedChartItems: ref([older, newer]),
    })
  })

  it('摘要日期使用 v-model，歷史資料以新到舊傳入 Board', async () => {
    const wrapper = mountView()

    expect(wrapper.get('[data-test="summary"]').attributes('data-value')).toBe('2026-07-25')
    expect(wrapper.get('[data-items]').attributes('data-items')).toBe('2,1')
    await wrapper.get('[data-test="summary"]').trigger('click')
    expect(wrapper.get('[data-test="summary"]').attributes('data-value')).toBe('2026-07-24')
  })

  it('Board 與 Form 全部事件轉送 page flow', async () => {
    const wrapper = mountView()

    await wrapper.get('[data-test="create"]').trigger('click')
    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    await wrapper.get('[data-test="range"]').trigger('click')
    await wrapper.get('[data-test="submit"]').trigger('click')
    await wrapper.get('button[aria-label="新增身體數據"]').trigger('click')

    expect(mocks.openDialog).toHaveBeenNthCalledWith(1)
    expect(mocks.openDialog).toHaveBeenNthCalledWith(2, expect.objectContaining({ id: 2 }))
    expect(mocks.openDialog).toHaveBeenNthCalledWith(3)
    expect(mocks.handleDelete).toHaveBeenCalledWith(2)
    expect(mocks.handleChartRangeChange).toHaveBeenCalledWith({
      end: '2026-07-31',
      start: '2026-07-01',
    })
    expect(mocks.handleSubmit).toHaveBeenCalledWith({
      record_date: '2026-07-25',
      weight: 70,
    })
  })
})
