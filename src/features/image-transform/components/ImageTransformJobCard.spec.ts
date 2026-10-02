import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createJob } from '../test/fixtures'
import type { ImageTransformRead } from '../types'
import ImageTransformJobCard from './ImageTransformJobCard.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  inheritAttrs: true,
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function mountCard(
  jobOverrides: Partial<ImageTransformRead> = {},
  extraProps: { isDeleting?: boolean; deleteDisabled?: boolean } = {},
): ReturnType<typeof mount> {
  return mount(ImageTransformJobCard, {
    props: { job: createJob({ id: 7, ...jobOverrides }), ...extraProps },
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        ElTag: true,
        ElButton: {
          props: ['disabled', 'loading'],
          template: '<button :disabled="disabled || loading"><slot /></button>',
        },
        ImageTransformPicture: true,
      },
    },
  })
}

describe('ImageTransformJobCard', () => {
  it('L-053：卡片是可聚焦、可用鍵盤啟動的按鈕（role=button、tabindex=0、有名稱）', () => {
    const root = mountCard().get('[role="button"]')

    expect(root.attributes('tabindex')).toBe('0')
    expect(root.attributes('aria-label')).toContain('#7')
  })

  it('點擊、Enter、Space 都會 emit open 並帶 job id', async () => {
    const wrapper = mountCard()
    const root = wrapper.get('[role="button"]')

    await root.trigger('click')
    await root.trigger('keydown.enter')
    await root.trigger('keydown.space')

    expect(wrapper.emitted('open')).toEqual([[7], [7], [7]])
  })

  it.each(['succeeded', 'failed'] as const)(
    '%s 的刪除按鈕只觸發 delete，不會開啟紀錄',
    async (status) => {
      const wrapper = mountCard({ status })
      const button = wrapper.get('button')

      await button.trigger('click')
      await button.trigger('keydown.enter')
      await button.trigger('keydown.space')

      expect(button.attributes('aria-label')).toBe('刪除轉換紀錄 #7')
      expect(wrapper.emitted('delete')).toEqual([[7]])
      expect(wrapper.emitted('open')).toBeUndefined()
      expect(wrapper.get('[role="button"]').find('button').exists()).toBe(false)
    },
  )

  it('處理中的 Job 停用刪除並顯示原因', async () => {
    const wrapper = mountCard()

    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('處理中，暫不可刪除')
    expect(wrapper.emitted('delete')).toBeUndefined()
  })

  it.each([{ isDeleting: true }, { deleteDisabled: true }])(
    '刪除操作進行中不接受重複點擊：%j',
    async (extraProps) => {
      const wrapper = mountCard({ status: 'succeeded' }, extraProps)

      await wrapper.get('button').trigger('click')

      expect(wrapper.get('button').attributes('disabled')).toBeDefined()
      expect(wrapper.emitted('delete')).toBeUndefined()
    },
  )
})
