import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseAdminImageTransformModelsReturn } from '../composables/useAdminImageTransformModels'
import type { UseAdminImageTransformStylesReturn } from '../composables/useAdminImageTransformStyles'
import type { UseAdminImageTransformTrialReturn } from '../composables/useAdminImageTransformTrial'
import {
  createGenerationParams,
  createImageTransformStyle,
  createModelInventory,
} from '../test/fixtures'
import { ElButtonStub, ElInputStub, SlotStub } from '../test/componentStubs'
import { createJob } from '@/features/image-transform/test/fixtures'
import { createDefaultGenerationParams } from '../utils/imageTransformParams'
import AdminImageTransformView from './AdminImageTransformView.vue'

const calls = vi.hoisted(() => ({
  create: vi.fn(),
  edit: vi.fn(),
  save: vi.fn(),
  reload: vi.fn(),
  trial: vi.fn(),
  copy: vi.fn(),
  toggle: vi.fn(),
  delete: vi.fn(),
  select: vi.fn(),
  clear: vi.fn(),
  modelsState: vi.fn<() => Partial<UseAdminImageTransformModelsReturn>>(),
  stylesState: vi.fn<() => Partial<UseAdminImageTransformStylesReturn>>(),
  trialState: vi.fn<() => Partial<UseAdminImageTransformTrialReturn>>(),
}))
vi.mock('../composables/useAdminImageTransformModels', () => ({
  useAdminImageTransformModels: () => ({
    inventory: ref(null),
    isLoading: ref(false),
    checkpoints: ref([]),
    loras: ref([]),
    isWorkerOffline: ref(true),
    fetchModels: calls.reload,
    ...calls.modelsState(),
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
    copyParamsFromStyle: calls.copy,
    submitAndClose: calls.save,
    toggleActive: calls.toggle,
    deleteStyle: calls.delete,
    ...calls.stylesState(),
  }),
}))
vi.mock('../composables/useAdminImageTransformTrial', () => ({
  useAdminImageTransformTrial: () => ({
    selectedFile: ref(null),
    params: ref(createDefaultGenerationParams()),
    isSubmitting: ref(false),
    trialJob: ref(null),
    lastTrialParams: ref(null),
    selectFile: calls.select,
    clearFile: calls.clear,
    submit: calls.trial,
    ...calls.trialState(),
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
        ElButton: ElButtonStub,
        ElTabs: { name: 'ElTabs', template: '<div><slot /></div>' },
        ElTabPane: { template: '<div><slot /></div>' },
        ElForm: { template: '<form><slot /></form>' },
        ElFormItem: { template: '<label><slot /></label>' },
        ElInput: ElInputStub,
        ElSelect: { ...SlotStub, name: 'ElSelect' },
        ElOption: true,
        ElInputNumber: true,
        ElSwitch: true,
        ElDivider: true,
      },
    },
  })
}

describe('圖片轉換管理入口', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.modelsState.mockReturnValue({})
    calls.stylesState.mockReturnValue({})
    calls.trialState.mockReturnValue({})
  })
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

  it('worker 上線顯示台北更新時間與模型數，尚無試跑時顯示空狀態', () => {
    const inventory = createModelInventory()
    calls.modelsState.mockReturnValue({
      inventory: ref(inventory),
      isWorkerOffline: computed(() => false),
      checkpoints: computed(() =>
        inventory.models.filter((model) => model.kind === 'checkpoint' && model.base === 'sd15'),
      ),
      loras: computed(() =>
        inventory.models.filter((model) => model.kind === 'lora' && model.base === 'sd15'),
      ),
    })
    const wrapper = mountView()
    expect(wrapper.text()).toContain('模型清單更新於 2026-09-26 08:00')
    expect(wrapper.text()).toContain('1 個主模型、1 個 LoRA')
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe('尚未試跑')
    expect(wrapper.findComponent({ name: 'AdminImageTransformTrialResult' }).exists()).toBe(false)
  })

  it('複製風格只在有選取 id 時委派，關閉再開啟會清除選項', async () => {
    const showDialog = ref(true)
    calls.stylesState.mockReturnValue({ styles: ref([createImageTransformStyle()]), showDialog })
    const wrapper = mountView()
    const select = wrapper.getComponent({ name: 'ElSelect' })
    select.vm.$emit('update:modelValue', 1)
    await flushPromises()
    expect(calls.copy).toHaveBeenCalledWith(1)
    expect(select.vm.$attrs['model-value']).toBe(1)
    select.vm.$emit('update:modelValue', undefined)
    await flushPromises()
    expect(calls.copy).toHaveBeenCalledOnce()
    expect(select.vm.$attrs['model-value']).toBeNull()
    select.vm.$emit('update:modelValue', 1)
    showDialog.value = false
    await flushPromises()
    showDialog.value = true
    await flushPromises()
    expect(select.vm.$attrs['model-value']).toBeNull()
  })

  it('編輯鎖定 code、隱藏複製選單，表單輸入、生成參數與關閉回寫 composable', async () => {
    const form = reactive({
      code: 'cartoon',
      name: '動畫',
      description: '',
      sort_order: 0,
      is_active: true,
      params: createGenerationParams(),
    })
    const showDialog = ref(true)
    calls.stylesState.mockReturnValue({ editingId: ref(1), form, showDialog, isSaving: ref(true) })
    const wrapper = mountView()
    expect(wrapper.getComponent({ name: 'BaseFormDialog' }).attributes('title')).toBe('編輯風格')
    expect(wrapper.findComponent({ name: 'ElSelect' }).exists()).toBe(false)
    expect(wrapper.get('input[placeholder="如：watercolor"]').attributes('disabled')).toBeDefined()
    await wrapper.get('input[placeholder="如：水彩風格"]').setValue('水彩')
    wrapper.findAllComponents({ name: 'ElInput' })[2]!.vm.$emit('update:modelValue', '水彩說明')
    wrapper.getComponent({ name: 'ElInputNumber' }).vm.$emit('update:modelValue', 9)
    wrapper.getComponent({ name: 'ElSwitch' }).vm.$emit('update:modelValue', false)
    const params = createGenerationParams({ prompt: 'watercolor' })
    wrapper
      .getComponent({ name: 'AdminGenerationParamsForm' })
      .vm.$emit('update:modelValue', params)
    wrapper.getComponent({ name: 'BaseFormDialog' }).vm.$emit('update:modelValue', false)
    await flushPromises()
    expect(form).toMatchObject({
      name: '水彩',
      description: '水彩說明',
      sort_order: 9,
      is_active: false,
      params,
    })
    expect(showDialog.value).toBe(false)
    expect(wrapper.getComponent({ name: 'BaseFormDialog' }).attributes('loading')).toBe('true')
  })

  it('試跑結果以正確 job id 呈現，將最後送出的快照存成風格並回到風格分頁', async () => {
    const params = createGenerationParams({ seed: 42 })
    const lastTrialParams = ref<ReturnType<typeof createGenerationParams> | null>(null)
    calls.trialState.mockReturnValue({
      trialJob: ref(createJob({ is_trial: true, style: null })),
      lastTrialParams,
    })
    const wrapper = mountView()
    const save = wrapper.findAll('button').find((item) => item.text().includes('以這次試跑'))!
    expect(
      wrapper.getComponent({ name: 'AdminImageTransformTrialResult' }).attributes('job-id'),
    ).toBe('12')
    expect(save.attributes('disabled')).toBeDefined()
    lastTrialParams.value = params
    wrapper.getComponent({ name: 'ElTabs' }).vm.$emit('update:modelValue', 'trial')
    await flushPromises()
    await save.trigger('click')
    expect(calls.create).toHaveBeenCalledWith(params)
    expect(wrapper.getComponent({ name: 'ElTabs' }).vm.$attrs.modelValue).toBe('styles')
  })

  it('表格操作、選圖、清除與試跑參數更新保留事件參數', async () => {
    const style = createImageTransformStyle()
    const params = ref(createGenerationParams())
    calls.trialState.mockReturnValue({ params })
    const wrapper = mountView()
    const table = wrapper.getComponent({ name: 'AdminImageTransformStyleTable' })
    table.vm.$emit('edit', style)
    table.vm.$emit('delete', style)
    table.vm.$emit('toggle-active', style, false)
    expect(calls.edit).toHaveBeenCalledWith(style)
    expect(calls.delete).toHaveBeenCalledWith(style)
    expect(calls.toggle).toHaveBeenCalledWith(style, false)
    const panel = wrapper.getComponent({ name: 'AdminImageTransformTrialPanel' })
    const file = new File(['image'], 'trial.png', { type: 'image/png' })
    panel.vm.$emit('select', file)
    panel.vm.$emit('clear')
    const updated = createGenerationParams({ steps: 30 })
    panel.vm.$emit('update:params', updated)
    await flushPromises()
    expect(calls.select).toHaveBeenCalledWith(file)
    expect(calls.clear).toHaveBeenCalledOnce()
    expect(params.value).toEqual(updated)
  })
})

enableAutoUnmount(afterEach)
