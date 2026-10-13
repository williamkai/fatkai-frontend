import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BULK_GRANT_MODULE_MAX_USERS } from '../types'
import GrantModuleToUsersDialog from './GrantModuleToUsersDialog.vue'

const mocks = vi.hoisted(() => ({
  selectAllUsers: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: mocks.warning, error: vi.fn() },
}))

vi.mock('../composables/useAdminUserSearch', () => ({
  useAdminUserSearch: () => ({
    userOptions: ref([]),
    isSearchingUsers: ref(false),
    isSelectingAll: ref(false),
    searchUsers: vi.fn(),
    selectAllUsers: mocks.selectAllUsers,
  }),
}))

const BaseFormDialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: ['modelValue', 'title'],
  emits: ['confirm', 'update:modelValue'],
  setup(_, { emit, slots }) {
    return () =>
      h('section', [
        slots.default?.(),
        h('button', { 'data-test': 'confirm', onClick: () => emit('confirm') }),
      ])
  },
})

const ElSelectStub = defineComponent({
  name: 'ElSelect',
  props: ['modelValue', 'multipleLimit'],
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('div', {
        'data-test': 'select',
        'data-limit': String(props.multipleLimit),
        onClick: () =>
          emit(
            'update:modelValue',
            Array.from({ length: BULK_GRANT_MODULE_MAX_USERS + 1 }, (_, i) => i + 1),
          ),
      })
  },
})

function mountDialog(): ReturnType<typeof mount> {
  return mount(GrantModuleToUsersDialog, {
    props: { modelValue: true, moduleCode: 'FINANCE', moduleName: '記帳', isSubmitting: false },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElSelect: ElSelectStub,
        ElOption: true,
        ElForm: { template: '<div><slot /></div>' },
        ElFormItem: { template: '<div><slot /></div>' },
        ElButton: { template: '<button><slot /></button>' },
      },
    },
  })
}

describe('GrantModuleToUsersDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('L-081：Select 設定人數上限，與後端單次 100 位一致', () => {
    const wrapper = mountDialog()

    expect(wrapper.text()).toContain('批量選取僅載入前 100 位使用者')
    expect(wrapper.get('[data-test="select"]').attributes('data-limit')).toBe(
      String(BULK_GRANT_MODULE_MAX_USERS),
    )
  })

  it('L-081：送出時超過上限被擋下並提示，不 emit submit', async () => {
    const wrapper = mountDialog()
    await wrapper.get('[data-test="select"]').trigger('click') // 選了 101 位
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('100'))
  })

  it('未選任何使用者時提示且不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(mocks.warning).toHaveBeenCalledWith('請至少選擇一位使用者')
  })
})
