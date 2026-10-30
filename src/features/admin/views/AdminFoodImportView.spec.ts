import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseAdminFoodImportReturn } from '../composables/useAdminFoodImport'
import { createTableColumnStub, ElButtonStub, SlotStub } from '../test/componentStubs'
import type { FoodImportItemResult, FoodImportResult } from '../types'
import AdminFoodImportView from './AdminFoodImportView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn<() => UseAdminFoodImportReturn>(),
  loadFile: vi.fn(),
  clearFile: vi.fn(),
  runDryRun: vi.fn(),
  apply: vi.fn(),
  confirm: vi.fn(),
}))
vi.mock('../composables/useAdminFoodImport', () => ({ useAdminFoodImport: mocks.createState }))
vi.mock('element-plus', () => ({ ElMessageBox: { confirm: mocks.confirm } }))

function setState(): UseAdminFoodImportReturn {
  const state: UseAdminFoodImportReturn = {
    loadedFile: ref(null),
    isRunning: ref(false),
    result: ref(null),
    canApply: computed(() => false),
    options: reactive({
      on_existing: 'update',
      include_edited: true,
      update_forks: true,
      update_brand: true,
    }),
    loadFile: mocks.loadFile,
    clearFile: mocks.clearFile,
    runDryRun: mocks.runDryRun,
    apply: mocks.apply,
  }
  mocks.createState.mockReturnValue(state)
  return state
}

function loadState(state: UseAdminFoodImportReturn): void {
  state.loadedFile.value = {
    fileName: 'family.json',
    vendorCode: 'family_mart',
    items: [{ vendor_product_code: '1', name: '飯糰', category_code: 'rice_roll' }],
  }
}

function createResult(overrides: Partial<FoodImportResult> = {}): FoodImportResult {
  return {
    dry_run: true,
    created: 1,
    linked: 0,
    updated: 0,
    skipped: 0,
    forks_updated: 0,
    failed: 0,
    items: [],
    ...overrides,
  }
}

function mountView(row?: FoodImportItemResult): ReturnType<typeof mount> {
  return mount(AdminFoodImportView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseCard: SlotStub,
        ElButton: ElButtonStub,
        ElForm: SlotStub,
        ElFormItem: SlotStub,
        ElRadioGroup: true,
        ElRadioButton: true,
        ElCheckbox: true,
        ElTable: { ...SlotStub, name: 'ElTable' },
        ElTableColumn: row ? createTableColumnStub(row) : true,
        ElTag: { ...SlotStub, name: 'ElTag' },
      },
    },
  })
}

function button(wrapper: ReturnType<typeof mount>, text: string): ReturnType<typeof wrapper.get> {
  const result = wrapper.findAll('button').find((item) => item.text() === text)
  if (!result) throw new Error(`找不到按鈕：${text}`)
  return result
}

enableAutoUnmount(afterEach)

describe('AdminFoodImportView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
  })

  it('未選檔顯示格式與上限；按鈕開啟 file input，選檔交由 composable 並清空 input', async () => {
    setState()
    const wrapper = mountView()
    expect(wrapper.text()).toContain('單檔最多 500 筆')
    expect(button(wrapper, '試跑（不寫入）').attributes('disabled')).toBeDefined()
    expect(button(wrapper, '正式匯入').attributes('disabled')).toBeDefined()
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const click = vi.spyOn(input.element, 'click')
    await button(wrapper, '選擇 JSON 檔').trigger('click')
    expect(click).toHaveBeenCalledOnce()
    click.mockRestore()
    await input.trigger('change')
    expect(mocks.loadFile).not.toHaveBeenCalled()
    const file = new File(['{}'], 'family.json', { type: 'application/json' })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    expect(mocks.loadFile).toHaveBeenCalledWith(file)
    expect(input.element.value).toBe('')
  })

  it('載入檔案後顯示廠商與筆數，試跑、移除與選項更新交給 composable', async () => {
    const state = setState()
    loadState(state)
    const wrapper = mountView()
    expect(wrapper.text()).toContain('family.json：廠商 family_mart，共 1 筆')
    expect(wrapper.text()).toContain('改檔或改選項需重新試跑')
    await button(wrapper, '試跑（不寫入）').trigger('click')
    expect(mocks.runDryRun).toHaveBeenCalledOnce()
    await button(wrapper, '移除').trigger('click')
    expect(mocks.clearFile).toHaveBeenCalledOnce()
    const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' })
    for (const checkbox of checkboxes) checkbox.vm.$emit('update:modelValue', false)
    await flushPromises()
    expect(state.options).toMatchObject({
      include_edited: false,
      update_forks: false,
      update_brand: false,
    })
    wrapper.getComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 'skip')
    await flushPromises()
    expect(state.options.on_existing).toBe('skip')
    expect(checkboxes.every((checkbox) => checkbox.attributes('disabled') === 'true')).toBe(true)
  })

  it('執行中鎖定選檔、移除、匯入與選項，顯示試跑 loading', () => {
    const state = setState()
    loadState(state)
    state.isRunning.value = true
    state.canApply = computed(() => true)
    const wrapper = mountView()
    for (const label of ['選擇 JSON 檔', '移除', '正式匯入']) {
      expect(button(wrapper, label).attributes('disabled')).toBeDefined()
    }
    expect(button(wrapper, '試跑（不寫入）').attributes('data-loading')).toBe('true')
    expect(wrapper.getComponent({ name: 'ElRadioGroup' }).attributes('disabled')).toBe('true')
    expect(
      wrapper
        .findAllComponents({ name: 'ElCheckbox' })
        .every((checkbox) => checkbox.attributes('disabled') === 'true'),
    ).toBe(true)
  })

  it('正式匯入先確認檔名、廠商、筆數與影響，確認前不呼叫 apply；取消不寫入', async () => {
    const state = setState()
    loadState(state)
    state.canApply = computed(() => true)
    let resolveConfirm!: (value: string) => void
    mocks.confirm.mockReturnValueOnce(
      new Promise<string>((resolve) => {
        resolveConfirm = resolve
      }),
    )
    const wrapper = mountView()
    await button(wrapper, '正式匯入').trigger('click')
    expect(mocks.apply).not.toHaveBeenCalled()
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.stringContaining('「family.json」的 1 筆資料正式匯入廠商 family_mart'),
      '確認正式匯入',
      expect.objectContaining({
        type: 'warning',
        cancelButtonText: '取消',
        confirmButtonText: '正式匯入',
      }),
    )
    expect(mocks.confirm.mock.calls[0]?.[0]).toContain('後端全有或全無')
    resolveConfirm('confirm')
    await flushPromises()
    expect(mocks.apply).toHaveBeenCalledOnce()
    mocks.confirm.mockRejectedValueOnce('cancel')
    await button(wrapper, '正式匯入').trigger('click')
    await flushPromises()
    expect(mocks.apply).toHaveBeenCalledOnce()
  })

  it('顯示試跑彙總與失敗警示，只列出失敗、略過或附原因的項目', () => {
    const state = setState()
    const items: FoodImportItemResult[] = (
      ['created', 'linked', 'updated', 'skipped', 'failed'] as const
    ).map((status, index) => ({
      index,
      status,
      name: status,
      vendor_product_code: String(index),
      food_item_id: null,
      forks_updated: 0,
      reason: status === 'updated' ? '更新 Fork' : null,
    }))
    state.result.value = createResult({ items, updated: 1, skipped: 1, failed: 1 })
    const wrapper = mountView(items[4])
    expect(wrapper.text()).toContain('試跑結果（未寫入）')
    expect(wrapper.get('dd.text-red-500').text()).toBe('1')
    expect(wrapper.getComponent({ name: 'ElTable' }).vm.$attrs.data).toEqual(items.slice(2))
    expect(wrapper.getComponent({ name: 'ElTag' }).text()).toBe('失敗')
  })

  it('正式匯入結果與全數成功試跑都不顯示無需關注的明細表', async () => {
    const state = setState()
    state.result.value = createResult({ dry_run: false })
    const wrapper = mountView()
    expect(wrapper.text()).toContain('匯入結果（已寫入）')
    expect(wrapper.findComponent({ name: 'ElTable' }).exists()).toBe(false)
    expect(wrapper.find('dd.text-red-500').exists()).toBe(false)
    state.result.value = createResult()
    await flushPromises()
    expect(wrapper.text()).toContain('試跑結果（未寫入）')
    expect(wrapper.findComponent({ name: 'ElTable' }).exists()).toBe(false)
  })
})
