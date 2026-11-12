import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ElInputStub, SlotStub } from '../test/componentStubs'
import AdminShopOrderShipDialog from './AdminShopOrderShipDialog.vue'

function mountDialog(): ReturnType<typeof mount> {
  return mount(AdminShopOrderShipDialog, {
    props: { modelValue: true, loading: false },
    global: {
      stubs: {
        BaseFormDialog: SlotStub,
        ElForm: SlotStub,
        ElFormItem: SlotStub,
        ElInput: ElInputStub,
      },
    },
  })
}

describe('AdminShopOrderShipDialog', (): void => {
  it('必填驗證拒絕空白，修剪後才送出，限制 100 字元', async (): Promise<void> => {
    const wrapper = mountDialog()
    const input = wrapper.get('input')
    expect(input.attributes('maxlength')).toBe('100')
    await input.setValue('   ')
    wrapper.getComponent({ name: 'SlotStub' }).vm.$emit('confirm')
    expect(wrapper.emitted('submit')).toBeUndefined()
    await input.setValue('  TW123  ')
    wrapper.getComponent({ name: 'SlotStub' }).vm.$emit('confirm')
    expect(wrapper.emitted('submit')).toEqual([['TW123']])
    await input.setValue('A'.repeat(101))
    wrapper.getComponent({ name: 'SlotStub' }).vm.$emit('confirm')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('按 Enter 送出並阻止原生 form 再次提交', async (): Promise<void> => {
    const wrapper = mountDialog()
    await wrapper.get('input').setValue('TW123')
    await wrapper.get('input').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('submit')).toEqual([['TW123']])
  })

  it('提交期間不重複送出或關閉，重開時清除舊號碼', async (): Promise<void> => {
    const wrapper = mountDialog()
    await wrapper.get('input').setValue('TW123')
    await wrapper.setProps({ loading: true })
    const dialog = wrapper.getComponent({ name: 'SlotStub' })
    dialog.vm.$emit('confirm')
    dialog.vm.$emit('update:modelValue', false)
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await wrapper.setProps({ loading: false, modelValue: false })
    dialog.vm.$emit('update:modelValue', false)
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    await wrapper.setProps({ modelValue: true })
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('')
  })
})
