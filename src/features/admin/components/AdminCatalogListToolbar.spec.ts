import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AdminCatalogListToolbar from './AdminCatalogListToolbar.vue'

const BaseListToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  props: { keyword: String },
  emits: {
    search: (): boolean => true,
    'update:keyword': (value: string): boolean => value.length >= 0,
  },
  setup(_, { emit, slots }) {
    return () =>
      h('section', [
        slots.actions?.(),
        slots.bottom?.(),
        h('button', { 'data-test': 'base-search', onClick: () => emit('search') }),
        h('button', {
          'data-test': 'base-keyword',
          onClick: () => emit('update:keyword', '雞胸'),
        }),
      ])
  },
})

const ElSelectStub = defineComponent({
  name: 'ElSelect',
  inheritAttrs: false,
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(_, { attrs, emit, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-test': 'sort-select',
          onClick: () => emit('update:modelValue', 'name'),
        },
        slots.default?.(),
      )
  },
})

const ElSegmentedStub = defineComponent({
  name: 'ElSegmented',
  inheritAttrs: false,
  emits: {
    change: (value: string): boolean => value.length > 0,
  },
  setup(_, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'visibility',
        onClick: () => emit('change', 'public'),
      })
  },
})

function mountToolbar(creatorId: number | null = null): ReturnType<typeof mount> {
  return mount(AdminCatalogListToolbar, {
    props: {
      creatorId,
      isPublic: null,
      keyword: '',
      order: 'asc',
      placeholder: '搜尋資料',
      sortBy: 'updated_at',
      sortOptions: [
        { label: '最近更新', value: 'updated_at' },
        { label: '名稱', value: 'name' },
      ],
    },
    global: {
      stubs: {
        BaseListToolbar: BaseListToolbarStub,
        ElIcon: true,
        ElOption: true,
        ElSegmented: ElSegmentedStub,
        ElSelect: ElSelectStub,
      },
    },
  })
}

describe('AdminCatalogListToolbar', () => {
  it('轉送關鍵字與 base search', async () => {
    const wrapper = mountToolbar()

    await wrapper.get('[data-test="base-keyword"]').trigger('click')
    await wrapper.get('[data-test="base-search"]').trigger('click')

    expect(wrapper.emitted('update:keyword')?.[0]).toEqual(['雞胸'])
    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('公開狀態、排序與升降冪變更後觸發搜尋', async () => {
    const wrapper = mountToolbar()

    await wrapper.get('[data-test="visibility"]').trigger('click')
    await wrapper.get('[data-test="sort-select"]').trigger('click')
    await wrapper.get('button[aria-label="目前為升冪，切換為降冪"]').trigger('click')

    expect(wrapper.emitted('update:isPublic')?.[0]).toEqual([true])
    expect(wrapper.emitted('update:sortBy')?.[0]).toEqual(['name'])
    expect(wrapper.emitted('update:order')?.[0]).toEqual(['desc'])
    expect(wrapper.emitted('search')).toHaveLength(3)
    expect(wrapper.find('[aria-label="公開狀態篩選"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="排序欄位"]').exists()).toBe(true)
  })

  it('建立者 ID 只接受正整數，錯誤狀態可被清除', async () => {
    const wrapper = mountToolbar(7)
    const input = wrapper.get<HTMLInputElement>('#admin-catalog-creator-id')

    await input.setValue('-2')
    expect(wrapper.emitted('update:creatorId')?.slice(-1)[0]).toEqual([null])
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.text()).toContain('必須是大於 0 的整數')

    await input.setValue('9')
    expect(wrapper.emitted('update:creatorId')?.slice(-1)[0]).toEqual([9])
    expect(input.attributes('aria-invalid')).toBe('false')

    const searchCountBeforeClear = wrapper.emitted('search')?.length ?? 0
    await wrapper.get('button[aria-label="清除建立者篩選"]').trigger('click')
    expect(wrapper.emitted('update:creatorId')?.slice(-1)[0]).toEqual([null])
    expect(wrapper.emitted('search')).toHaveLength(searchCountBeforeClear + 1)
  })
})
