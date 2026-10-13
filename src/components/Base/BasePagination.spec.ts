import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BasePagination from './BasePagination.vue'

const PaginationStub = defineComponent({
  inheritAttrs: false,
  props: {
    total: { type: Number, required: true },
    pageSize: { type: Number, required: true },
    currentPage: { type: Number, required: true },
  },
  emits: ['current-change'],
  setup(_, { attrs, emit }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          onClick: () => emit('current-change', 3),
        },
        'page',
      )
  },
})

describe('BasePagination', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('total=0 不渲染分頁', () => {
    const wrapper = mount(BasePagination, {
      props: { total: 0, pageSize: 12, currentPage: 1 },
    })
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('頁碼變更同步 v-model、change 並平滑回頂部', async () => {
    const wrapper = mount(BasePagination, {
      props: {
        total: 30,
        pageSize: 12,
        currentPage: 1,
        theme: 'green',
      },
      global: {
        stubs: {
          ElPagination: PaginationStub,
        },
      },
    })

    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('update:currentPage')?.[0]).toEqual([3])
    expect(wrapper.emitted('change')?.[0]).toEqual([3])
    // N12：主題色改以單一 CSS 變數指向 tokens.css 的 --accent-<theme>，不再依主題各掛一個 class
    expect(wrapper.get('button').attributes('style')).toContain(
      '--pagination-active: var(--accent-green)',
    )
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it.each(['indigo', 'orange', 'blue', 'green'] as const)(
    'N12：theme=%s 對應 --accent-%s token（預設為 indigo）',
    (theme) => {
      const wrapper = mount(BasePagination, {
        props: { total: 30, pageSize: 12, currentPage: 1, theme },
        global: { stubs: { ElPagination: PaginationStub } },
      })

      expect(wrapper.get('button').attributes('style')).toContain(`var(--accent-${theme})`)
    },
  )

  it('N12：未指定 theme 時使用 indigo', () => {
    const wrapper = mount(BasePagination, {
      props: { total: 30, pageSize: 12, currentPage: 1 },
      global: { stubs: { ElPagination: PaginationStub } },
    })

    expect(wrapper.get('button').attributes('style')).toContain('var(--accent-indigo)')
  })
})
