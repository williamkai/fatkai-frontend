import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { addExerciseToContent, emptyEditableContent } from '../utils/trainingContent'
import TemplateEditDrawer from './TemplateEditDrawer.vue'

const stubs = {
  ElDrawer: {
    props: ['modelValue', 'title'],
    template: '<section><h2>{{ title }}</h2><slot /><slot name="footer" /></section>',
  },
  ElButton: {
    props: ['disabled', 'loading'],
    template: '<button :disabled="disabled"><slot /></button>',
  },
  TrainingContentEditor: { props: ['modelValue'], template: '<div />' },
}
enableAutoUnmount(afterEach)

describe('TemplateEditDrawer', () => {
  it('新增與編輯顯示不同標題及按鈕，統計動作和組數；載入中不能儲存', async () => {
    const content = emptyEditableContent()
    addExerciseToContent(content, {
      id: 1,
      name: '深蹲',
      part: '腿',
      is_public: true,
      parent_id: null,
    })
    const wrapper = mount(TemplateEditDrawer, {
      props: { visible: true, isEditing: false, isLoading: true, isSaving: false, content },
      global: { stubs, directives: { loading: {} } },
    })
    expect(wrapper.text()).toContain('新增模板')
    expect(wrapper.text()).toContain('1 個動作 · 1 組')
    expect(wrapper.get('[data-test="template-save"]').text()).toBe('建立模板')
    expect(wrapper.get('[data-test="template-save"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="template-save"]').trigger('click')
    expect(wrapper.emitted('save')).toBeUndefined()
    await wrapper.setProps({ isEditing: true, isLoading: false, isSaving: true })
    expect(wrapper.getComponent(stubs.ElDrawer).props('title')).toBe('編輯模板')
    expect(wrapper.get('[data-test="template-save"]').text()).toBe('儲存變更')
    expect(
      wrapper.get('[data-test="template-save"]').getComponent(stubs.ElButton).props('loading'),
    ).toBe(true)
    await wrapper.get('[data-test="template-save"]').trigger('click')
    expect(wrapper.emitted('save')).toEqual([[]])
    const replacement = { ...emptyEditableContent(), title: '新的模板' }
    wrapper.getComponent(stubs.TrainingContentEditor).vm.$emit('update:modelValue', replacement)
    expect(wrapper.emitted('update:content')).toEqual([[replacement]])
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '取消')!
      .trigger('click')
    wrapper.getComponent(stubs.ElDrawer).vm.$emit('update:modelValue', false)
    expect(wrapper.emitted('update:visible')).toEqual([[false], [false]])
  })
})
