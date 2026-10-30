import { enableAutoUnmount, mount } from '@vue/test-utils'
import { ElCheckbox, ElCollapse, ElCollapseItem } from 'element-plus'
import { afterEach, describe, expect, it } from 'vitest'
import { MAX_FILTER_ITEMS } from '../constants'
import type { FilterSelection } from '../types'
import RecommendationFilters from './RecommendationFilters.vue'

enableAutoUnmount(afterEach)

function mountFilters(
  selection: FilterSelection = {
    excludeAllergens: ['milk'],
    vendorIds: [1],
    channels: ['convenience_store'],
    excludeCategoryIds: [3],
  },
  limitReached: boolean = false,
): ReturnType<typeof mount<typeof RecommendationFilters>> {
  return mount(RecommendationFilters, {
    props: {
      selection,
      allergenOptions: [{ value: 'milk', label: '牛奶' }],
      channelOptions: [
        { value: 'convenience_store', label: '超商' },
        { value: 'restaurant', label: '餐廳' },
      ],
      categoryOptions: [
        { id: 3, name: '飲料' },
        { id: 4, name: '甜點' },
      ],
      vendorGroups: [
        {
          channel: 'convenience_store',
          label: '超商',
          vendors: [
            { id: 1, name: '全家' },
            { id: 2, name: '7-11' },
          ],
        },
      ],
      vendorLimitReached: limitReached,
      channelLimitReached: limitReached,
      categoryLimitReached: limitReached,
    },
    global: { components: { ElCheckbox, ElCollapse, ElCollapseItem } },
  })
}

describe('RecommendationFilters', () => {
  it('顯示過敏原說明、廠商群組與目前勾選；進階篩選可展開及收合', async () => {
    const wrapper = mountFilters()

    expect(wrapper.text()).toContain('過敏原資料不明的食物也會被排除')
    expect(wrapper.text()).toContain('超商 › 全家')
    expect(wrapper.get('[data-testid="allergen-filter"] input').element).toHaveProperty(
      'checked',
      true,
    )
    const collapse = wrapper.getComponent(ElCollapse)
    expect(collapse.props('modelValue')).toEqual([])
    await wrapper.get('.el-collapse-item__header').trigger('click')
    expect(collapse.props('modelValue')).toEqual(['advanced'])
    expect(wrapper.get('[data-testid="channel-filter"]').isVisible()).toBe(true)
    await wrapper.get('.el-collapse-item__header').trigger('click')
    expect(collapse.props('modelValue')).toEqual([])
  })

  it.each([
    ['allergen', 'toggle-allergen', 'milk'],
    ['vendor', 'toggle-vendor', 1],
    ['channel', 'toggle-channel', 'convenience_store'],
    ['category', 'toggle-category', 3],
  ] as const)(
    '%s 勾選與取消送出代碼和布林值，保留父層傳入的選擇',
    async (section, event, value) => {
      const wrapper = mountFilters()
      await wrapper.get('.el-collapse-item__header').trigger('click')
      const checkbox = wrapper.get(`[data-testid="${section}-filter"] input`)

      await checkbox.setValue(false)
      await checkbox.setValue(true)

      expect(wrapper.emitted(event)).toEqual([
        [value, false],
        [value, true],
      ])
      expect(wrapper.props('selection')).toEqual({
        excludeAllergens: ['milk'],
        vendorIds: [1],
        channels: ['convenience_store'],
        excludeCategoryIds: [3],
      })
    },
  )

  it('達上限時僅停用未選項目，已選仍能取消，解除上限後恢復', async () => {
    const wrapper = mountFilters(undefined, true)
    await wrapper.get('.el-collapse-item__header').trigger('click')

    for (const section of ['vendor', 'channel', 'category']) {
      const group = wrapper.get(`[data-testid="${section}-filter"]`)
      const inputs = group.findAll('input')
      expect(inputs[0]!.element).toHaveProperty('disabled', false)
      expect(inputs[1]!.element).toHaveProperty('disabled', true)
      expect(group.text()).toContain(`已選滿 ${MAX_FILTER_ITEMS} 個`)
      await inputs[0]!.setValue(false)
      expect(wrapper.emitted(`toggle-${section}`)?.[0]?.[1]).toBe(false)
    }

    await wrapper.setProps({
      vendorLimitReached: false,
      channelLimitReached: false,
      categoryLimitReached: false,
    })
    expect(wrapper.text()).not.toContain('已選滿')
    expect(wrapper.findAll('input').every((input) => !input.element.disabled)).toBe(true)
  })
})
