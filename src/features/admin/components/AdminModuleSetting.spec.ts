import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSystemModule } from '../test/fixtures'
import AdminModuleSetting from './AdminModuleSetting.vue'

const mocks = vi.hoisted(() => ({
  grantModuleBulk: vi.fn(),
  openModuleEdit: vi.fn(),
  submitModuleAndClose: vi.fn(),
}))

const moduleItem = createSystemModule()

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const BaseFormDialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: { modelValue: Boolean },
  emits: { confirm: (): boolean => true },
  setup(_, { emit, slots }) {
    return () =>
      h('section', [
        slots.default?.(),
        h('button', { 'data-test': 'confirm', onClick: () => emit('confirm') }),
      ])
  },
})

const ElInputStub = defineComponent({
  name: 'ElInput',
  props: {
    disabled: Boolean,
    modelValue: { required: false },
  },
  setup(props) {
    return () => h('input', { disabled: props.disabled, value: String(props.modelValue ?? '') })
  },
})

const ElSwitchStub = defineComponent({
  name: 'ElSwitch',
  props: { modelValue: Boolean },
  setup() {
    return () => h('button', { 'data-test': 'switch' })
  },
})

vi.mock('../composables/useAdminModule', () => ({
  useAdminModule: () => ({
    isLoadingModules: ref(false),
    isSavingModule: ref(false),
    moduleForm: reactive({
      code: 'FINANCE',
      description: '記帳與財務分析',
      id: 6,
      is_active: true,
      name: '記帳理財',
    }),
    modules: ref([moduleItem]),
    openModuleEdit: mocks.openModuleEdit,
    showModuleDialog: ref(true),
    submitModuleAndClose: mocks.submitModuleAndClose,
    isSavingBulkGrant: ref(false),
    grantModuleBulk: mocks.grantModuleBulk,
  }),
}))

const GrantModuleToUsersDialogStub = defineComponent({
  name: 'GrantModuleToUsersDialog',
  props: {
    modelValue: Boolean,
    moduleCode: String,
    moduleName: String,
    isSubmitting: Boolean,
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    return () =>
      h('section', [
        h('span', { 'data-test': 'grant-dialog-module' }, props.moduleCode),
        h('button', {
          'data-test': 'grant-dialog-submit',
          onClick: () => emit('submit', [1, 2]),
        }),
      ])
  },
})

const ElTableColumnStub = defineComponent({
  name: 'ElTableColumn',
  setup(_, { slots }) {
    return () => h('div', slots.default?.({ row: moduleItem }))
  },
})

describe('AdminModuleSetting', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('渲染模組狀態並以具名稱按鈕開啟編輯', async () => {
    const wrapper = mount(AdminModuleSetting, {
      global: {
        stubs: {
          BaseCard: SlotStub,
          BaseFormDialog: BaseFormDialogStub,
          BaseLoading: true,
          ElForm: SlotStub,
          ElFormItem: SlotStub,
          ElIcon: true,
          ElInput: ElInputStub,
          ElSwitch: ElSwitchStub,
          ElTable: SlotStub,
          ElTableColumn: ElTableColumnStub,
          ElTag: SlotStub,
          GrantModuleToUsersDialog: GrantModuleToUsersDialogStub,
        },
      },
    })

    expect(wrapper.text()).toContain('記帳理財')
    expect(wrapper.text()).toContain('啟用')
    await wrapper.get('button[aria-label="編輯模組 記帳理財"]').trigger('click')
    expect(mocks.openModuleEdit).toHaveBeenCalledWith(moduleItem)
  })

  it('Dialog confirm 轉送 submit 且保留只讀 code', async () => {
    const wrapper = mount(AdminModuleSetting, {
      global: {
        stubs: {
          BaseCard: SlotStub,
          BaseFormDialog: BaseFormDialogStub,
          BaseLoading: true,
          ElForm: SlotStub,
          ElFormItem: SlotStub,
          ElIcon: true,
          ElInput: ElInputStub,
          ElSwitch: ElSwitchStub,
          ElTable: SlotStub,
          ElTableColumn: ElTableColumnStub,
          ElTag: SlotStub,
          GrantModuleToUsersDialog: GrantModuleToUsersDialogStub,
        },
      },
    })

    const codeInput = wrapper.findAll('input').find((input) => input.element.disabled)
    expect(codeInput).toBeDefined()
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(mocks.submitModuleAndClose).toHaveBeenCalledTimes(1)
  })

  it('點擊批量授權按鈕帶出正確模組，送出後呼叫 grantModuleBulk', async () => {
    const wrapper = mount(AdminModuleSetting, {
      global: {
        stubs: {
          BaseCard: SlotStub,
          BaseFormDialog: BaseFormDialogStub,
          BaseLoading: true,
          ElForm: SlotStub,
          ElFormItem: SlotStub,
          ElIcon: true,
          ElInput: ElInputStub,
          ElSwitch: ElSwitchStub,
          ElTable: SlotStub,
          ElTableColumn: ElTableColumnStub,
          ElTag: SlotStub,
          GrantModuleToUsersDialog: GrantModuleToUsersDialogStub,
        },
      },
    })

    await wrapper.get('button[aria-label="批量授權模組 記帳理財"]').trigger('click')
    expect(wrapper.find('[data-test="grant-dialog-module"]').text()).toBe('FINANCE')

    await wrapper.get('[data-test="grant-dialog-submit"]').trigger('click')
    expect(mocks.grantModuleBulk).toHaveBeenCalledWith('FINANCE', [1, 2])
  })
})
