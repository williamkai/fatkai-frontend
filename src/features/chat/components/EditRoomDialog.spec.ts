import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { BaseFormDialogStub, ElButtonStub, ElInputStub } from '../test/componentStubs'
import EditRoomDialog from './EditRoomDialog.vue'

function mountDialog(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(EditRoomDialog, {
    props: { modelValue: true, currentName: '原房名', isPublic: false, ...props },
    global: {
      stubs: { BaseFormDialog: BaseFormDialogStub, ElInput: ElInputStub, ElButton: ElButtonStub },
    },
  })
}

describe('EditRoomDialog', () => {
  it('預設帶入目前房名，密碼欄位為空', () => {
    const wrapper = mountDialog()
    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('原房名')
    expect((wrapper.find('input[type="password"]').element as HTMLInputElement).value).toBe('')
  })

  it('房名清空後不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('有輸入新密碼但長度不足時不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="password"]').setValue('12')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('僅改房名時，送出的 payload 只含 name', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('新房名')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual([{ name: '新房名' }])
  })

  it('僅改密碼時，送出的 payload 只含 password（不含未變更的 name）', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="password"]').setValue('newpass1')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual([{ password: 'newpass1' }])
  })

  it('房名與密碼皆未變更時不送出 submit，改為關閉對話框', async () => {
    const wrapper = mountDialog()
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('公開房間顯示「無需密碼」提示，不顯示密碼輸入框', () => {
    const wrapper = mountDialog({ isPublic: true })
    expect(wrapper.text()).toContain('公開房間無需密碼')
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
  })

  it('點擊刪除聊天室按鈕會 emit delete', async () => {
    const wrapper = mountDialog()
    await wrapper.get('button[data-type="danger"]').trigger('click')
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })

  it('isDeleting 時刪除按鈕為 loading 狀態', () => {
    const wrapper = mountDialog({ isDeleting: true })
    expect(wrapper.get('button[data-type="danger"]').attributes('data-loading')).toBe('true')
  })

  it('重新開啟對話框（modelValue 由 false 變 true）會依 currentName 重置欄位並清空密碼', async () => {
    const wrapper = mountDialog({ modelValue: false })
    await wrapper.find('input[type="text"]').setValue('暫存修改')
    await wrapper.find('input[type="password"]').setValue('tmp12345')

    await wrapper.setProps({ modelValue: true })

    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('原房名')
    expect((wrapper.find('input[type="password"]').element as HTMLInputElement).value).toBe('')
  })

  it('L-061：密碼超過 72 UTF-8 bytes（中文 25 字）時不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="password"]').setValue('密'.repeat(25))
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('L-061：中文 24 字（剛好 72 bytes）可送出，不會被舊的字元數上限擋下', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="password"]').setValue('密'.repeat(24))
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })
})
