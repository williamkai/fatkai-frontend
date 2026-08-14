import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UserRole } from '@/core/types'
import {
  BasePaginationStub,
  ElButtonStub,
  createTableColumnStub,
  SlotStub,
} from '../test/componentStubs'
import { createAdminUser } from '../test/fixtures'
import AdminUserView from './AdminUserView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  grantModuleBulk: vi.fn(),
  handleSearch: vi.fn(),
  handleToggleActive: vi.fn(),
  openEdit: vi.fn(),
  submitAndClose: vi.fn(),
}))

let user: ReturnType<typeof createAdminUser>

vi.mock('../composables/useAdminUser', () => ({
  useAdminUser: () => ({
    changePage: mocks.changePage,
    editForm: ref({ id: 7, is_active: true, role_id: 2 }),
    handleSearch: mocks.handleSearch,
    handleToggleActive: mocks.handleToggleActive,
    isLoading: ref(false),
    isLoadingRoles: ref(false),
    isSaving: ref(false),
    isSelfUser: (item: ReturnType<typeof createAdminUser>): boolean => item.id === 1,
    openEdit: mocks.openEdit,
    queryParams: reactive({ keyword: '', page: 1, per_page: 10 }),
    roleOptions: ref([{ label: '一般使用者', value: 2 }]),
    selfActionDisabledTitle: '不可對自己執行；請由其他管理員操作',
    showDialog: ref(true),
    submitAndClose: mocks.submitAndClose,
    totalItems: ref(1),
    userList: ref([user]),
  }),
}))

vi.mock('../composables/useAdminModule', () => ({
  useAdminModule: () => ({
    modules: ref([
      { id: 1, code: 'FINANCE', name: '記帳理財', description: null, is_active: true },
    ]),
    isSavingBulkGrant: ref(false),
    grantModuleBulk: mocks.grantModuleBulk,
  }),
}))

const BaseListToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  emits: {
    search: (): boolean => true,
    'update:keyword': (value: string): boolean => value.length > 0,
  },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'search', onClick: () => emit('search') })
  },
})

const BaseFormDialogStub = defineComponent({
  name: 'BaseFormDialog',
  emits: { confirm: (): boolean => true },
  setup(_, { emit, slots }) {
    return () =>
      h('section', [
        slots.default?.(),
        h('button', { 'data-test': 'confirm', onClick: () => emit('confirm') }),
      ])
  },
})

const ElTableSelectionStub = defineComponent({
  name: 'ElTable',
  emits: ['selection-change'],
  setup(_, { emit, slots }) {
    return () =>
      h('section', [
        slots.default?.(),
        h('button', {
          'data-test': 'select-user',
          onClick: () => emit('selection-change', [user]),
        }),
      ])
  },
})

const GrantModuleBulkDialogStub = defineComponent({
  name: 'GrantModuleBulkDialog',
  props: {
    modelValue: Boolean,
    modules: { type: Array, required: true },
    userCount: Number,
    isSubmitting: Boolean,
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    return () =>
      h('section', [
        h('span', { 'data-test': 'grant-bulk-count' }, String(props.userCount)),
        h('button', {
          'data-test': 'grant-bulk-submit',
          onClick: () => emit('submit', 'FINANCE'),
        }),
      ])
  },
})

describe('AdminUserView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    user = createAdminUser()
  })

  it('顯示使用者並轉送具名稱的停權與角色編輯操作', async () => {
    const wrapper = mount(AdminUserView, {
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseListToolbar: BaseListToolbarStub,
          BaseLoading: true,
          BasePageHeader: true,
          BasePagination: BasePaginationStub,
          ElIcon: true,
          ElOption: true,
          ElSelect: SlotStub,
          ElSwitch: true,
          ElTable: SlotStub,
          ElTableColumn: createTableColumnStub(user),
          ElTag: SlotStub,
        },
      },
    })

    expect(wrapper.text()).toContain('member@example.com')
    await wrapper.get('button[aria-label="停權使用者 member"]').trigger('click')
    await wrapper.get('button[aria-label="編輯使用者 member 的角色"]').trigger('click')
    expect(mocks.handleToggleActive).toHaveBeenCalledWith(user)
    expect(mocks.openEdit).toHaveBeenCalledWith(user)
  })

  it('搜尋、分頁與 Dialog confirm 都轉送 composable', async () => {
    const wrapper = mount(AdminUserView, {
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseListToolbar: BaseListToolbarStub,
          BaseLoading: true,
          BasePageHeader: true,
          BasePagination: BasePaginationStub,
          ElIcon: true,
          ElOption: true,
          ElSelect: SlotStub,
          ElSwitch: true,
          ElTable: SlotStub,
          ElTableColumn: createTableColumnStub(user),
          ElTag: SlotStub,
        },
      },
    })

    await wrapper.get('[data-test="search"]').trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
    expect(mocks.changePage).toHaveBeenCalledWith(2)
    expect(mocks.submitAndClose).toHaveBeenCalledTimes(1)
  })

  it('管理員角色使用醒目狀態樣式', () => {
    user = createAdminUser({ role_name: UserRole.ADMIN })
    const wrapper = mount(AdminUserView, {
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseListToolbar: BaseListToolbarStub,
          BaseLoading: true,
          BasePageHeader: true,
          BasePagination: BasePaginationStub,
          ElIcon: true,
          ElOption: true,
          ElSelect: SlotStub,
          ElSwitch: true,
          ElTable: SlotStub,
          ElTableColumn: createTableColumnStub(user),
          ElTag: SlotStub,
        },
      },
    })

    expect(wrapper.text()).toContain('admin')
    expect(wrapper.find('.bg-orange-100').exists()).toBe(true)
  })

  it('勾選使用者後可批量授權模組', async () => {
    const wrapper = mount(AdminUserView, {
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseListToolbar: BaseListToolbarStub,
          BaseLoading: true,
          BasePageHeader: true,
          BasePagination: BasePaginationStub,
          ElButton: ElButtonStub,
          ElIcon: true,
          ElOption: true,
          ElSelect: SlotStub,
          ElSwitch: true,
          ElTable: ElTableSelectionStub,
          ElTableColumn: createTableColumnStub(user),
          ElTag: SlotStub,
          GrantModuleBulkDialog: GrantModuleBulkDialogStub,
        },
      },
    })

    expect(wrapper.text()).not.toContain('批量授權模組')

    await wrapper.get('[data-test="select-user"]').trigger('click')
    expect(wrapper.text()).toContain('已選取 1 位使用者')

    const grantButton = wrapper.findAll('button').find((b) => b.text() === '批量授權模組')
    expect(grantButton).toBeDefined()
    await grantButton!.trigger('click')

    expect(wrapper.find('[data-test="grant-bulk-count"]').text()).toBe('1')
    await wrapper.get('[data-test="grant-bulk-submit"]').trigger('click')
    expect(mocks.grantModuleBulk).toHaveBeenCalledWith('FINANCE', [user.id])
  })
})
