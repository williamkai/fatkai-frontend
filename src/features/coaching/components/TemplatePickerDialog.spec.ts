import { enableAutoUnmount, mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TemplateQueryParams, TemplateSummary } from '../types'
import type { UseTrainingTemplatesReturn } from '../composables/useTrainingTemplates'
import TemplatePickerDialog from './TemplatePickerDialog.vue'

const mocks = vi.hoisted(() => ({
  useTemplates: vi.fn(),
  fetch: vi.fn(),
  search: vi.fn(),
  page: vi.fn(),
}))
vi.mock('../composables/useTrainingTemplates', () => ({ useTrainingTemplates: mocks.useTemplates }))

function createState(): Omit<UseTrainingTemplatesReturn, 'deleteTemplate'> {
  return {
    isLoading: ref(false),
    loadError: ref(false),
    list: ref<TemplateSummary[]>([]),
    total: ref(0),
    queryParams: reactive<TemplateQueryParams>({ keyword: '舊搜尋', page: 3, per_page: 10 }),
    fetchData: mocks.fetch,
    handleSearch: mocks.search,
    changePage: mocks.page,
  }
}
let state: ReturnType<typeof createState>
const stubs = {
  ElDialog: { props: ['modelValue'], template: '<section v-if="modelValue"><slot /></section>' },
  ElInput: {
    props: ['modelValue'],
    emits: ['update:modelValue', 'clear'],
    template:
      '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  ElPagination: { props: ['total', 'pageSize', 'currentPage'], template: '<div />' },
  ElIcon: { template: '<span><slot /></span>' },
  BaseLoadError: { template: '<button @click="$emit(\'retry\')">重試</button>' },
  'i-ep-arrow-right': true,
}
enableAutoUnmount(afterEach)

describe('TemplatePickerDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state = createState()
    mocks.useTemplates.mockReturnValue(state)
  })

  it('開啟才清除舊搜尋與頁碼並載入；關閉不查詢，再次開啟重新整理', async () => {
    const wrapper = mount(TemplatePickerDialog, {
      props: { visible: false },
      global: { stubs, directives: { loading: {} } },
    })
    expect(mocks.useTemplates).toHaveBeenCalledWith({ autoFetch: false })
    expect(mocks.fetch).not.toHaveBeenCalled()
    await wrapper.setProps({ visible: true })
    expect(state.queryParams).toMatchObject({ keyword: '', page: 1 })
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('課表模板庫是空的')
    await wrapper.get('input').setValue('腿')
    await wrapper.get('input').trigger('keyup.enter')
    expect(state.queryParams.keyword).toBe('腿')
    expect(mocks.search).toHaveBeenCalledTimes(1)
    wrapper.getComponent(stubs.ElInput).vm.$emit('clear')
    expect(mocks.search).toHaveBeenCalledTimes(2)
    wrapper.getComponent(stubs.ElDialog).vm.$emit('update:modelValue', false)
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
    await wrapper.setProps({ visible: false })
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ visible: true })
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
    expect(state.queryParams.keyword).toBe('')
  })

  it('載入時隱藏空狀態，錯誤提供重試；結果顯示標題 fallback、組數、分頁與選取事件', async () => {
    state.isLoading.value = true
    const wrapper = mount(TemplatePickerDialog, {
      props: { visible: true },
      global: { stubs, directives: { loading: {} } },
    })
    expect(wrapper.text()).not.toContain('課表模板庫是空的')
    state.isLoading.value = false
    state.loadError.value = true
    await wrapper.vm.$nextTick()
    await wrapper.getComponent(stubs.BaseLoadError).trigger('click')
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    state.loadError.value = false
    state.list.value = [
      { id: 8, title: null, note: null, set_count: 3, version: 1, created_at: '', updated_at: '' },
    ]
    state.total.value = 11
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-test="template-pick"]').text()).toContain('未命名模板')
    expect(wrapper.text()).toContain('3 組')
    expect(wrapper.getComponent(stubs.ElPagination).props()).toMatchObject({
      total: 11,
      pageSize: 10,
      currentPage: 3,
    })
    wrapper.getComponent(stubs.ElPagination).vm.$emit('current-change', 2)
    expect(mocks.page).toHaveBeenCalledWith(2)
    await wrapper.get('[data-test="template-pick"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([[8]])
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })
})
