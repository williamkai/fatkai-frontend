import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { BaseFormDialogStub, ElCheckboxStub, ElInputStub } from '../test/componentStubs'
import CreateRoomDialog from './CreateRoomDialog.vue'

function mountDialog(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(CreateRoomDialog, {
    props: { modelValue: true, ...props },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElInput: ElInputStub,
        ElCheckbox: ElCheckboxStub,
      },
    },
  })
}

describe('CreateRoomDialog', () => {
  it('房名為空時不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('S17：非公開房間密碼不足最小長度（8 字元）時不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('我的房間')
    await wrapper.find('input[type="password"]').setValue('1234567')
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('非公開房間輸入合法房名與密碼即送出，password 為明確字串', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('我的房間')
    await wrapper.find('input[type="password"]').setValue('12345678')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { name: '我的房間', is_public: false, password: '12345678' },
    ])
  })

  it('勾選公開房間後不顯示密碼欄位，送出的 password 為 undefined', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('公開房間')
    await wrapper.get('input[type="checkbox"]').setValue(true)

    expect(wrapper.find('input[type="password"]').exists()).toBe(false)

    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { name: '公開房間', is_public: true, password: undefined },
    ])
  })

  it('房名前後空白會被 trim 後才送出', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('  空白房間  ')
    await wrapper.get('input[type="checkbox"]').setValue(true)
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { name: '空白房間', is_public: true, password: undefined },
    ])
  })

  it('開啟對話框（modelValue 由 false 變 true）會重置表單', async () => {
    const wrapper = mountDialog({ modelValue: false })
    await wrapper.find('input[type="text"]').setValue('殘留內容')

    await wrapper.setProps({ modelValue: true })

    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('')
  })

  it('loading 中時確認鍵停用', () => {
    const wrapper = mountDialog({ isSubmitting: true })
    expect(wrapper.get('[data-test="confirm"]').attributes('disabled')).toBeDefined()
  })

  it('L-061：密碼超過 72 UTF-8 bytes（中文 25 字）時不送出', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('我的房間')
    await wrapper.find('input[type="password"]').setValue('密'.repeat(25))
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('L-061：中文 24 字（剛好 72 bytes）可送出，不會被舊的字元數上限擋下', async () => {
    const wrapper = mountDialog()
    await wrapper.find('input[type="text"]').setValue('我的房間')
    await wrapper.find('input[type="password"]').setValue('密'.repeat(24))
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })
})
