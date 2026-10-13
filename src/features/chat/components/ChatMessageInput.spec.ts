import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { ElButtonStub, ElInputStub } from '../test/componentStubs'
import ChatMessageInput from './ChatMessageInput.vue'

function mountInput(
  props: Record<string, unknown> = {},
  onSubmit: (content: string) => boolean | Promise<boolean> = () => true,
): ReturnType<typeof mount> {
  return mount(ChatMessageInput, {
    props: { onSubmit, ...props },
    global: { stubs: { ElInput: ElInputStub, ElButton: ElButtonStub } },
  })
}

const inputValue = (wrapper: ReturnType<typeof mount>): string =>
  (wrapper.get('input').element as HTMLInputElement).value

describe('ChatMessageInput', () => {
  it('create 模式：預設無取消鍵；送出成功（onSubmit 回 true）後清空內容', async () => {
    const onSubmit = vi.fn(() => true)
    const wrapper = mountInput({}, onSubmit)

    expect(wrapper.find('button[data-type="primary"]').exists()).toBe(true)
    expect(wrapper.findAll('button')).toHaveLength(1)

    await wrapper.get('input').setValue('哈囉世界')
    await wrapper.get('button[data-type="primary"]').trigger('click')
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledWith('哈囉世界')
    expect(inputValue(wrapper)).toBe('')
  })

  it('S36：onSubmit 回 false（例如尚未連線）時保留輸入內容，打的字不會消失', async () => {
    const wrapper = mountInput({}, () => false)

    await wrapper.get('input').setValue('還沒送出的內容')
    await wrapper.get('button[data-type="primary"]').trigger('click')
    await flushPromises()

    expect(inputValue(wrapper)).toBe('還沒送出的內容')
  })

  it('空白內容（含純空白）不送出', async () => {
    const onSubmit = vi.fn(() => true)
    const wrapper = mountInput({}, onSubmit)

    await wrapper.get('button[data-type="primary"]').trigger('click')
    await wrapper.get('input').setValue('   ')
    await wrapper.get('button[data-type="primary"]').trigger('click')
    await flushPromises()

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('edit 模式：帶入初始內容、多一個取消鍵；送出（無論成敗）都不清空內容', async () => {
    const onSubmit = vi.fn(async () => false)
    const wrapper = mountInput({ mode: 'edit', initialContent: '原內容' }, onSubmit)

    expect(inputValue(wrapper)).toBe('原內容')
    expect(wrapper.findAll('button')).toHaveLength(2)

    await wrapper.get('button[data-type="primary"]').trigger('click')
    await flushPromises()
    expect(onSubmit).toHaveBeenCalledWith('原內容')
    expect(inputValue(wrapper)).toBe('原內容')

    await wrapper.findAll('button')[0]?.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('非同步送出中停用輸入與按鈕，避免重複送出；完成後恢復', async () => {
    let finish: (ok: boolean) => void = () => undefined
    const onSubmit = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve
        }),
    )
    const wrapper = mountInput({ mode: 'edit', initialContent: '內容' }, onSubmit)

    await wrapper.get('button[data-type="primary"]').trigger('click')
    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[data-type="primary"]').attributes('disabled')).toBeDefined()
    await wrapper.get('button[data-type="primary"]').trigger('click')
    expect(onSubmit).toHaveBeenCalledTimes(1)

    finish(false)
    await flushPromises()
    expect(wrapper.get('input').attributes('disabled')).toBeUndefined()
  })

  it('S36：restore() 把被拒絕的內容放回輸入框；使用者已在輸入新內容時接在前面，不覆蓋', async () => {
    const wrapper = mountInput()
    const vm = wrapper.vm as unknown as { restore: (content: string) => void }

    vm.restore('被拒絕的訊息')
    await wrapper.vm.$nextTick()
    expect(inputValue(wrapper)).toBe('被拒絕的訊息')

    await wrapper.get('input').setValue('新打的字')
    vm.restore('另一則被拒絕')
    await wrapper.vm.$nextTick()
    // 測試用的 ElInput stub 是單行 <input>，換行會被瀏覽器規則吃掉；直接檢查元件的綁定值
    expect(wrapper.findComponent({ name: 'ElInput' }).props('modelValue')).toBe(
      '另一則被拒絕\n新打的字',
    )
  })

  it('disabled 時輸入框與按鈕皆停用', () => {
    const wrapper = mountInput({ disabled: true })

    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[data-type="primary"]').attributes('disabled')).toBeDefined()
  })
})
