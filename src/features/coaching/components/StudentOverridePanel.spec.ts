import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseStudentOverridesReturn } from '../composables/useStudentOverrides'
import type { OverrideSummary } from '../types'
import { emptyEditableContent } from '../utils/trainingContent'
import StudentOverridePanel from './StudentOverridePanel.vue'

const mocks = vi.hoisted(() => ({
  useOverrides: vi.fn(),
  fetch: vi.fn(),
  page: vi.fn(),
  create: vi.fn(),
  edit: vi.fn(),
  copy: vi.fn(),
  save: vi.fn(),
  delete: vi.fn(),
  loadTemplate: vi.fn(),
}))
vi.mock('../composables/useStudentOverrides', () => ({ useStudentOverrides: mocks.useOverrides }))
vi.mock('../composables/useTemplateContentLoader', () => ({
  useTemplateContentLoader: () => ({ loadTemplateContent: mocks.loadTemplate }),
}))
vi.mock('@/core/utils/date', () => ({ todayTpeYmd: () => '2026-10-27' }))
let state: UseStudentOverridesReturn
const summary: OverrideSummary = {
  id: 8,
  relationship_id: 42,
  override_date: '2026-10-28',
  title: null,
  note: '改為恢復訓練',
  set_count: 2,
  created_at: '',
  updated_at: '',
}
const stubs = {
  ElButton: { props: ['loading'], template: '<button><slot /></button>' },
  ElDrawer: {
    props: ['modelValue', 'title'],
    template:
      '<section v-if="modelValue"><h2>{{ title }}</h2><slot /><slot name="footer" /></section>',
  },
  ElDatePicker: { props: ['modelValue', 'disabledDate'], template: '<div />' },
  ElSelect: { props: ['modelValue'], template: '<div><slot /></div>' },
  ElOption: true,
  ElPagination: { props: ['total', 'pageSize', 'currentPage'], template: '<div />' },
  BaseLoading: { props: ['active'], template: '<div />' },
  BaseLoadError: { template: '<button @click="$emit(\'retry\')">重試</button>' },
  BaseCard: { template: '<article><slot /></article>' },
  BaseCardActions: { template: '<div />' },
  TrainingContentEditor: { props: ['modelValue'], template: '<div><slot name="actions" /></div>' },
  TemplatePickerDialog: { props: ['visible'], template: '<div />' },
}
function mountPanel(): VueWrapper {
  return mount(StudentOverridePanel, {
    props: { relationshipId: 42 },
    global: { stubs, directives: { loading: {} } },
  })
}
enableAutoUnmount(afterEach)

describe('StudentOverridePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state = {
      isLoading: ref(false),
      loadError: ref(false),
      list: ref([]),
      total: ref(0),
      queryParams: reactive({ page: 1, per_page: 10 }),
      editingId: ref(null),
      overrideDate: ref('2026-10-27'),
      content: ref(emptyEditableContent()),
      isLoadingDetail: ref(false),
      isSaving: ref(false),
      fetchData: mocks.fetch,
      changePage: mocks.page,
      startCreate: mocks.create,
      startEdit: mocks.edit,
      copyFromProgramDay: mocks.copy,
      save: mocks.save,
      deleteOverride: mocks.delete,
    }
    mocks.useOverrides.mockReturnValue(state)
  })

  it('載入中不誤報空白；錯誤可重試，結果顯示日期、標題 fallback、備註與分頁', async () => {
    state.isLoading.value = true
    const wrapper = mountPanel()
    expect(mocks.useOverrides).toHaveBeenCalledWith(42)
    expect(wrapper.getComponent(stubs.BaseLoading).props('active')).toBe(true)
    expect(wrapper.text()).not.toContain('今天以後沒有指定日期安排')
    state.isLoading.value = false
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('今天以後沒有指定日期安排')
    state.loadError.value = true
    await wrapper.vm.$nextTick()
    await wrapper.getComponent(stubs.BaseLoadError).trigger('click')
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    state.loadError.value = false
    state.list.value = [summary]
    state.total.value = 11
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-test="override-card"]').text()).toContain('2026-10-28')
    expect(wrapper.text()).toContain('指定日期安排 · 2 組')
    expect(wrapper.text()).toContain('改為恢復訓練')
    wrapper.getComponent(stubs.ElPagination).vm.$emit('current-change', 2)
    expect(mocks.page).toHaveBeenCalledWith(2)
    wrapper.getComponent(stubs.BaseCardActions).vm.$emit('delete')
    expect(mocks.delete).toHaveBeenCalledWith(summary)
  })

  it('載入既有安排詳情期間儲存鈕停用，避免把上一筆的內容存到錯誤的 id', async () => {
    mocks.edit.mockResolvedValue(true)
    state.list.value = [summary]
    state.total.value = 1
    const wrapper = mountPanel()
    state.isLoadingDetail.value = true
    wrapper.getComponent(stubs.BaseCardActions).vm.$emit('edit')
    await wrapper.vm.$nextTick()
    const save = wrapper.get('[data-test="override-save"]')
    expect(save.attributes('disabled')).toBeDefined()
    state.isLoadingDetail.value = false
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-test="override-save"]').attributes('disabled')).toBeUndefined()
  })

  it('新增呼叫初始化，日期禁選昨日；可修改日期與內容，取消會關閉', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-test="override-create"]').trigger('click')
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('新增指定日期安排')
    const picker = wrapper.getComponent(stubs.ElDatePicker)
    const disabled = picker.props('disabledDate') as (date: Date) => boolean
    expect(disabled(new Date(2026, 9, 26))).toBe(true)
    expect(disabled(new Date(2026, 9, 27))).toBe(false)
    expect(disabled(new Date(2026, 9, 28))).toBe(false)
    picker.vm.$emit('update:modelValue', '2026-10-29')
    expect(state.overrideDate.value).toBe('2026-10-29')
    const content = { ...emptyEditableContent(), note: '休息日' }
    wrapper.getComponent(stubs.TrainingContentEditor).vm.$emit('update:modelValue', content)
    expect(state.content.value).toEqual(content)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '取消')!
      .trigger('click')
    expect(wrapper.getComponent(stubs.ElDrawer).props('modelValue')).toBe(false)
  })

  it('模板載入失敗保留草稿，成功替換內容；星期清除不複製，選擇星期才複製', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-test="override-create"]').trigger('click')
    await wrapper.get('[data-test="override-template"]').trigger('click')
    const picker = wrapper.getComponent(stubs.TemplatePickerDialog)
    expect(picker.props('visible')).toBe(true)
    state.content.value.note = '保留'
    mocks.loadTemplate.mockResolvedValueOnce(null)
    picker.vm.$emit('select', 3)
    await flushPromises()
    expect(state.content.value.note).toBe('保留')
    const loaded = { ...emptyEditableContent(), title: '恢復日' }
    mocks.loadTemplate.mockResolvedValueOnce(loaded)
    picker.vm.$emit('select', 4)
    picker.vm.$emit('update:visible', false)
    await flushPromises()
    expect(mocks.loadTemplate).toHaveBeenLastCalledWith(4)
    expect(state.content.value).toEqual(loaded)
    expect(picker.props('visible')).toBe(false)
    const select = wrapper.getComponent(stubs.ElSelect)
    select.vm.$emit('change', null)
    expect(mocks.copy).not.toHaveBeenCalled()
    select.vm.$emit('update:modelValue', 3)
    select.vm.$emit('change', 3)
    await flushPromises()
    expect(mocks.copy).toHaveBeenCalledWith(3)
  })

  it('編輯先開啟抽屜等待明細，載入失敗關閉；儲存失敗保留，成功才關閉', async () => {
    state.list.value = [summary]
    let finish: (success: boolean) => void = () => undefined
    mocks.edit.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve
      }),
    )
    const wrapper = mountPanel()
    wrapper.getComponent(stubs.BaseCardActions).vm.$emit('edit')
    await wrapper.vm.$nextTick()
    expect(wrapper.getComponent(stubs.ElDrawer).props('modelValue')).toBe(true)
    expect(mocks.edit).toHaveBeenCalledWith(summary)
    finish(false)
    await flushPromises()
    expect(wrapper.getComponent(stubs.ElDrawer).props('modelValue')).toBe(false)
    mocks.edit.mockResolvedValueOnce(true)
    state.editingId.value = 8
    wrapper.getComponent(stubs.BaseCardActions).vm.$emit('edit')
    await flushPromises()
    expect(wrapper.text()).toContain('編輯指定日期安排')
    state.isSaving.value = true
    await wrapper.vm.$nextTick()
    expect(
      wrapper.get('[data-test="override-save"]').getComponent(stubs.ElButton).props('loading'),
    ).toBe(true)
    mocks.save.mockResolvedValueOnce(false)
    await wrapper.get('[data-test="override-save"]').trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(stubs.ElDrawer).props('modelValue')).toBe(true)
    mocks.save.mockResolvedValueOnce(true)
    await wrapper.get('[data-test="override-save"]').trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(stubs.ElDrawer).props('modelValue')).toBe(false)
  })
})
