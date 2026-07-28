import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserModuleAccessItem } from '../types'
import { createModuleAccess } from '../test/fixtures'
import AdminModuleAudit from './AdminModuleAudit.vue'

const mocks = vi.hoisted(() => ({
  changeLogStatus: vi.fn(),
  fetchAccessLogs: vi.fn(),
  grantModule: vi.fn(),
  revokeModule: vi.fn(),
}))

vi.mock('../composables/useAdminModule', () => ({
  useAdminModule: () => ({
    accessLogs: ref([currentRow]),
    changeLogStatus: mocks.changeLogStatus,
    fetchAccessLogs: mocks.fetchAccessLogs,
    grantModule: mocks.grantModule,
    isLoadingLogs: ref(false),
    logParams: reactive({ page: 1, per_page: 10, status: '' }),
    revokeModule: mocks.revokeModule,
    totalLogs: ref(1),
  }),
}))

let currentRow: UserModuleAccessItem = createModuleAccess()

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const ElTableColumnStub = defineComponent({
  name: 'ElTableColumn',
  setup(_, { slots }) {
    return () => h('div', slots.default?.({ row: currentRow }))
  },
})

const ElRadioGroupStub = defineComponent({
  name: 'ElRadioGroup',
  inheritAttrs: false,
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(_, { attrs, emit, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-test': 'status-filter',
          onClick: () => emit('update:modelValue', 'pending'),
        },
        slots.default?.(),
      )
  },
})

const BasePaginationStub = defineComponent({
  name: 'BasePagination',
  emits: { change: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'pagination', onClick: () => emit('change') })
  },
})

function mountAudit(): ReturnType<typeof mount> {
  return mount(AdminModuleAudit, {
    global: {
      stubs: {
        BaseCard: SlotStub,
        BaseLoading: true,
        BasePagination: BasePaginationStub,
        ElIcon: true,
        ElRadioButton: SlotStub,
        ElRadioGroup: ElRadioGroupStub,
        ElTable: SlotStub,
        ElTableColumn: ElTableColumnStub,
        ElTag: SlotStub,
      },
    },
  })
}

describe('AdminModuleAudit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentRow = createModuleAccess()
  })

  it('待審核項目提供具名稱的核准與拒絕操作', async () => {
    const wrapper = mountAudit()

    await wrapper.get('button[aria-label="核准開通 member 的 記帳理財"]').trigger('click')
    await wrapper.get('button[aria-label="拒絕 member 的 記帳理財"]').trigger('click')

    expect(mocks.grantModule).toHaveBeenCalledWith(7, 'FINANCE')
    expect(mocks.revokeModule).toHaveBeenCalledWith(7, 'FINANCE', 'pending')
  })

  it('篩選與分頁轉送 composable，radio group 有用途名稱', async () => {
    const wrapper = mountAudit()

    await wrapper.get('[data-test="status-filter"]').trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(wrapper.find('[aria-label="模組權限狀態篩選"]').exists()).toBe(true)
    expect(mocks.changeLogStatus).toHaveBeenCalledWith('pending')
    expect(mocks.fetchAccessLogs).toHaveBeenCalledTimes(1)
  })

  it('已拒絕只提供重新核准，已開通只提供撤銷', async () => {
    currentRow = createModuleAccess({ status: 'rejected' })
    const rejected = mountAudit()
    expect(rejected.find('button[aria-label="重新核准 member 的 記帳理財"]').exists()).toBe(true)
    expect(rejected.find('button[aria-label^="撤銷"]').exists()).toBe(false)
    rejected.unmount()

    currentRow = createModuleAccess({ status: 'active' })
    const active = mountAudit()
    expect(active.find('button[aria-label^="核准"]').exists()).toBe(false)
    expect(active.find('button[aria-label="撤銷 member 的 記帳理財"]').exists()).toBe(true)
  })
})
