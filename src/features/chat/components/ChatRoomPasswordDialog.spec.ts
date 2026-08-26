import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { BaseFormDialogStub, ElInputStub } from '../test/componentStubs'
import ChatRoomPasswordDialog from './ChatRoomPasswordDialog.vue'

function mountDialog(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(ChatRoomPasswordDialog, {
    props: { modelValue: true, ...props },
    global: { stubs: { BaseFormDialog: BaseFormDialogStub, ElInput: ElInputStub } },
  })
}

describe('ChatRoomPasswordDialog', () => {
  it('密碼長度不足時不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.get('input').setValue('12')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('密碼長度足夠時送出密碼內容', async () => {
    const wrapper = mountDialog()
    await wrapper.get('input').setValue('1234')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual(['1234'])
  })

  it('輸入框按下 Enter 等同觸發送出', async () => {
    const wrapper = mountDialog()
    await wrapper.get('input').setValue('1234')
    await wrapper.get('input').trigger('keydown.enter')
    expect(wrapper.emitted('submit')?.[0]).toEqual(['1234'])
  })

  it('開啟對話框（modelValue 由 false 變 true）會清空密碼', async () => {
    const wrapper = mountDialog({ modelValue: false })
    await wrapper.get('input').setValue('殘留密碼')

    await wrapper.setProps({ modelValue: true })

    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('')
  })

  it('對話框開啟動畫結束（opened）後會呼叫輸入框 focus', async () => {
    const wrapper = mountDialog()
    const focusSpy = vi.spyOn(HTMLInputElement.prototype, 'focus')

    await wrapper.get('[data-test="opened"]').trigger('click')
    expect(focusSpy).toHaveBeenCalledTimes(1)

    focusSpy.mockRestore()
  })

  it('loading 中時確認鍵停用', () => {
    const wrapper = mountDialog({ isSubmitting: true })
    expect(wrapper.get('[data-test="confirm"]').attributes('disabled')).toBeDefined()
  })
})
