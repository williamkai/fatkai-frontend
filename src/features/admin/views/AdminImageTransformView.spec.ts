import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultGenerationParams } from '../utils/imageTransformParams'
import AdminImageTransformView from './AdminImageTransformView.vue'

const calls = vi.hoisted(() => ({
  create: vi.fn(),
  edit: vi.fn(),
  save: vi.fn(),
  reload: vi.fn(),
  trial: vi.fn(),
}))
vi.mock('../composables/useAdminImageTransformModels', () => ({
  useAdminImageTransformModels: () => ({
    inventory: ref(null),
    isLoading: ref(false),
    checkpoints: ref([]),
    loras: ref([]),
    isWorkerOffline: ref(true),
    fetchModels: calls.reload,
  }),
}))
vi.mock('../composables/useAdminImageTransformStyles', () => ({
  useAdminImageTransformStyles: () => ({
    styles: ref([]),
    isLoading: ref(false),
    isSaving: ref(false),
    togglingId: ref(null),
    showDialog: ref(true),
    editingId: ref(null),
    form: reactive({
      code: '',
      name: '',
      description: '',
      is_active: true,
      sort_order: 0,
      params: createDefaultGenerationParams(),
    }),
    openCreate: calls.create,
    openEdit: calls.edit,
    copyParamsFromStyle: vi.fn(),
    submitAndClose: calls.save,
    toggleActive: vi.fn(),
    deleteStyle: vi.fn(),
  }),
}))
vi.mock('../composables/useAdminImageTransformTrial', () => ({
  useAdminImageTransformTrial: () => ({
    selectedFile: ref(null),
    params: ref(createDefaultGenerationParams()),
    isSubmitting: ref(false),
    trialJob: ref(null),
    lastTrialParams: ref(null),
    selectFile: vi.fn(),
    clearFile: vi.fn(),
    submit: calls.trial,
  }),
}))

function mountView(): ReturnType<typeof mount> {
  return mount(AdminImageTransformView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseEmptyState: true,
        BaseFormDialog: { name: 'BaseFormDialog', template: '<section><slot /></section>' },
        AdminImageTransformStyleTable: true,
        AdminImageTransformTrialPanel: true,
        AdminImageTransformTrialResult: true,
        AdminGenerationParamsForm: true,
        ElAlert: { template: '<aside><slot /></aside>' },
        ElButton: { template: '<button><slot /></button>' },
        ElTabs: { template: '<div><slot /></div>' },
        ElTabPane: { template: '<div><slot /></div>' },
        ElForm: { template: '<form><slot /></form>' },
        ElFormItem: { template: '<label><slot /></label>' },
        ElInput: true,
        ElInputNumber: true,
        ElSwitch: true,
        ElDivider: true,
      },
    },
  })
}

describe('圖片轉換管理入口', () => {
  beforeEach(() => vi.clearAllMocks())
  it('worker 離線時可重新檢查，表格新增與試跑都委派給 composable', async () => {
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    expect(calls.reload).toHaveBeenCalledOnce()
    wrapper.getComponent({ name: 'AdminImageTransformStyleTable' }).vm.$emit('create')
    wrapper.getComponent({ name: 'AdminImageTransformTrialPanel' }).vm.$emit('submit')
    expect(calls.create).toHaveBeenCalledOnce()
    expect(calls.trial).toHaveBeenCalledOnce()
  })
  it('風格表單確認只委派一次送出', () => {
    const wrapper = mountView()
    wrapper.getComponent({ name: 'BaseFormDialog' }).vm.$emit('confirm')
    expect(calls.save).toHaveBeenCalledOnce()
  })
})
