import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseDateLocationListReturn } from '../composables/useDateLocationList'
import type { Location } from '../types'
import DateLocationListView from './DateLocationListView.vue'

const mocks = vi.hoisted(() => ({
  useDateLocationList: vi.fn(),
}))

vi.mock('../composables/useDateLocationList', () => ({
  useDateLocationList: mocks.useDateLocationList,
}))

const BaseListItemStub = defineComponent({
  name: 'BaseListItem',
  setup(_, { slots }) {
    return () => h('div', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const BaseListActionsStub = defineComponent({
  name: 'BaseListActions',
  emits: { edit: (): boolean => true, delete: (): boolean => true },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete'),
      ])
  },
})

const LocationFormDialogStub = defineComponent({
  name: 'LocationFormDialog',
  props: {
    modelValue: { type: Boolean, required: true },
    editItem: { type: Object as () => Location | null, default: null },
    loading: Boolean,
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-test': 'dialog', 'data-visible': String(props.modelValue) }, [
        h(
          'button',
          {
            'data-test': 'submit-create',
            onClick: () => emit('submit', { name: '新地點' }),
          },
          'submit-create',
        ),
        h(
          'button',
          {
            'data-test': 'submit-edit',
            onClick: () => emit('submit', { name: '改名' }, props.editItem?.id),
          },
          'submit-edit',
        ),
      ])
  },
})

const PaginationStub = defineComponent({
  name: 'BasePagination',
  props: { total: { type: Number, required: true } },
  emits: ['change'],
  setup(props, { emit }) {
    return () =>
      props.total > 0
        ? h('button', { 'data-test': 'page', onClick: () => emit('change') }, 'page')
        : null
  },
})

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: null,
    note: null,
    image_url: null,
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

function createState(): UseDateLocationListReturn {
  return {
    list: ref([]),
    total: ref(0),
    queryParams: { page: 1, per_page: 20 },
    isLoading: ref(false),
    loadError: ref(false),
    isSaving: ref(false),
    fetchData: vi.fn(async (): Promise<void> => undefined),
    handleSearch: vi.fn(),
    changePage: vi.fn(),
    handleDelete: vi.fn(async (): Promise<boolean> => true),
    createLocation: vi.fn(),
    updateLocation: vi.fn(),
  }
}

function mountView(state: UseDateLocationListReturn): VueWrapper {
  mocks.useDateLocationList.mockReturnValue(state)
  return mount(DateLocationListView, {
    global: {
      stubs: {
        BaseEmptyState: defineComponent({ template: '<div data-test="empty">empty</div>' }),
        BaseListActions: BaseListActionsStub,
        BaseListItem: BaseListItemStub,
        BaseLoading: true,
        BasePagination: PaginationStub,
        ElIcon: true,
        LocationFormDialog: LocationFormDialogStub,
        'i-ep-plus': true,
      },
    },
  })
}

describe('DateLocationListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('沒有資料時顯示空狀態，觸發 action 開啟新增對話框', async () => {
    const state = createState()
    const wrapper = mountView(state)

    expect(wrapper.find('[data-test="empty"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="dialog"]').attributes('data-visible')).toBe('false')

    await wrapper.get('[aria-label="新增地點"]').trigger('click')

    expect(wrapper.get('[data-test="dialog"]').attributes('data-visible')).toBe('true')
  })

  it('有資料時顯示地點清單，點編輯開啟對話框並帶入該地點', async () => {
    const state = createState()
    state.list.value = [createLocation({ id: 5, name: '海邊' })]
    state.total.value = 1
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('海邊')

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="submit-edit"]').trigger('click')

    expect(state.updateLocation).toHaveBeenCalledWith(5, { name: '改名' })
  })

  it('點刪除呼叫 handleDelete', async () => {
    const state = createState()
    state.list.value = [createLocation({ id: 5 })]
    state.total.value = 1
    const wrapper = mountView(state)

    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(state.handleDelete).toHaveBeenCalledWith(5)
  })

  it('新增地點成功後關閉對話框', async () => {
    const state = createState()
    state.createLocation = vi.fn().mockResolvedValue(createLocation())
    const wrapper = mountView(state)

    await wrapper.get('[aria-label="新增地點"]').trigger('click')
    await wrapper.get('[data-test="submit-create"]').trigger('click')
    await wrapper.vm.$nextTick()

    expect(state.createLocation).toHaveBeenCalledWith({ name: '新地點' })
    expect(wrapper.get('[data-test="dialog"]').attributes('data-visible')).toBe('false')
  })

  it('新增地點失敗時對話框保持開啟', async () => {
    const state = createState()
    state.createLocation = vi.fn().mockResolvedValue(null)
    const wrapper = mountView(state)

    await wrapper.get('[aria-label="新增地點"]').trigger('click')
    await wrapper.get('[data-test="submit-create"]').trigger('click')
    await wrapper.vm.$nextTick()

    expect(wrapper.get('[data-test="dialog"]').attributes('data-visible')).toBe('true')
  })

  it('分頁 change 時呼叫 fetchData', async () => {
    const state = createState()
    state.list.value = [createLocation()]
    state.total.value = 30
    const wrapper = mountView(state)

    await wrapper.get('[data-test="page"]').trigger('click')

    expect(state.fetchData).toHaveBeenCalledTimes(1)
  })
})
