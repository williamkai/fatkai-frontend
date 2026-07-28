import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTableColumnStub, SlotStub } from '../test/componentStubs'
import { createAdminRole } from '../test/fixtures'
import AdminRoleView from './AdminRoleView.vue'

const mocks = vi.hoisted(() => ({
  openEdit: vi.fn(),
  submitAndClose: vi.fn(),
}))

const role = createAdminRole()

vi.mock('../composables/useAdminRole', () => ({
  useAdminRole: () => ({
    form: reactive({ display_name: '一般使用者', id: 2, name: 'user' }),
    isLoading: ref(false),
    isSaving: ref(false),
    openEdit: mocks.openEdit,
    roles: ref([role]),
    showDialog: ref(true),
    submitAndClose: mocks.submitAndClose,
  }),
}))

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

describe('AdminRoleView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('顯示角色資料並以具名稱按鈕開啟編輯', async () => {
    const wrapper = mount(AdminRoleView, {
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseLoading: true,
          BasePageHeader: true,
          ElForm: SlotStub,
          ElFormItem: SlotStub,
          ElIcon: true,
          ElInput: true,
          ElTable: SlotStub,
          ElTableColumn: createTableColumnStub(role),
          ElTag: SlotStub,
        },
      },
    })

    expect(wrapper.text()).toContain('一般使用者')
    expect(wrapper.text()).toContain('一般會員：模組權限由審核流程決定')
    await wrapper.get('button[aria-label="編輯角色 一般使用者"]').trigger('click')
    expect(mocks.openEdit).toHaveBeenCalledWith(role)
  })

  it('Dialog confirm 轉送儲存流程', async () => {
    const wrapper = mount(AdminRoleView, {
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseLoading: true,
          BasePageHeader: true,
          ElForm: SlotStub,
          ElFormItem: SlotStub,
          ElInput: true,
          ElTable: SlotStub,
          ElTableColumn: createTableColumnStub(role),
          ElTag: SlotStub,
        },
      },
    })

    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(mocks.submitAndClose).toHaveBeenCalledTimes(1)
  })
})
