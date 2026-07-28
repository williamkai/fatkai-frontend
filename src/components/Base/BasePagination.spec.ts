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
    expect(wrapper.get('button').classes()).toContain('pagination-green')
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })
})
