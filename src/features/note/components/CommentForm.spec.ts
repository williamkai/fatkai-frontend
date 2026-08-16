import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { ElButtonStub, ElCheckboxStub, ElInputStub } from '../test/componentStubs'
import CommentForm from './CommentForm.vue'

function mountForm(
  onSubmit: (payload: { content: string; isAnonymous: boolean }) => Promise<boolean>,
) {
  return mount(CommentForm, {
    props: { mode: 'create', onSubmit },
    global: {
      stubs: {
        ElInput: ElInputStub,
        ElCheckbox: ElCheckboxStub,
        ElButton: ElButtonStub,
      },
    },
  })
}

async function typeAndSubmit(
  wrapper: ReturnType<typeof mountForm>,
  content: string,
): Promise<void> {
  await wrapper.find('textarea').setValue(content)
  await wrapper.find('button').trigger('click')
}

describe('CommentForm', () => {
  it('送出成功時清空輸入框（M-02／L-02 迴歸測試）', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    const wrapper = mountForm(onSubmit)

    await typeAndSubmit(wrapper, '第一則留言')
    await wrapper.vm.$nextTick()

    expect(onSubmit).toHaveBeenCalledWith({ content: '第一則留言', isAnonymous: false })
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('送出失敗時保留使用者剛打的內容，不強迫重打（L-02 迴歸測試）', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false)
    const wrapper = mountForm(onSubmit)

    await typeAndSubmit(wrapper, '網路不穩時打的留言')
    await wrapper.vm.$nextTick()

    expect(onSubmit).toHaveBeenCalledWith({
      content: '網路不穩時打的留言',
      isAnonymous: false,
    })
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe(
      '網路不穩時打的留言',
    )
  })

  it('空白內容不呼叫 onSubmit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    const wrapper = mountForm(onSubmit)

    await wrapper.find('textarea').setValue('   ')
    await wrapper.find('button').trigger('click')

    expect(onSubmit).not.toHaveBeenCalled()
  })
})
