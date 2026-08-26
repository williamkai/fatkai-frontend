import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ElButtonStub, ElInputStub } from '../test/componentStubs'
import ChatMessageInput from './ChatMessageInput.vue'

function mountInput(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(ChatMessageInput, {
    props,
    global: { stubs: { ElInput: ElInputStub, ElButton: ElButtonStub } },
  })
}

describe('ChatMessageInput', () => {
  it('create 模式：預設無取消鍵，送出後清空內容', async () => {
    const wrapper = mountInput()

    expect(wrapper.find('button[data-type="primary"]').exists()).toBe(true)
    expect(wrapper.findAll('button')).toHaveLength(1)

    await wrapper.get('input').setValue('哈囉世界')
    await wrapper.get('button[data-type="primary"]').trigger('click')

    expect(wrapper.emitted('send')?.[0]).toEqual(['哈囉世界'])
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('')
  })

  it('空白內容（含純空白）不送出', async () => {
    const wrapper = mountInput()

    await wrapper.get('button[data-type="primary"]').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()

    await wrapper.get('input').setValue('   ')
    await wrapper.get('button[data-type="primary"]').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('edit 模式：帶入初始內容、多一個取消鍵，送出後不清空內容（維持編輯內容）', async () => {
    const wrapper = mountInput({ mode: 'edit', initialContent: '原內容' })

    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('原內容')
    expect(wrapper.findAll('button')).toHaveLength(2)

    await wrapper.get('button[data-type="primary"]').trigger('click')
    expect(wrapper.emitted('send')?.[0]).toEqual(['原內容'])
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('原內容')

    await wrapper.findAll('button')[0]?.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('disabled 時輸入框與按鈕皆停用', () => {
    const wrapper = mountInput({ disabled: true })

    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[data-type="primary"]').attributes('disabled')).toBeDefined()
  })
})
