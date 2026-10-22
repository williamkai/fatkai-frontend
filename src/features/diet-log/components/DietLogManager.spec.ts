import { mount, type Stubs } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { describe, expect, it } from 'vitest'
import type { FoodQueryParams } from '@/features/food-library/types'
import DietLogBasketComparison from './DietLogBasketComparison.vue'
import type { BasketComparisonRow } from '../types'
import { createBasketItem, createDietFood } from '../test/fixtures'
import DietLogManager from './DietLogManager.vue'

const DrawerStub = defineComponent({
  name: 'ElDrawer',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const PaginationStub = defineComponent({
  name: 'ElPagination',
  emits: {
    currentChange: (page: number): boolean => page > 0,
  },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'next-page', onClick: () => emit('currentChange', 2) })
  },
})

const FormDialogStub = defineComponent({
  name: 'FoodFormDialog',
  emits: {
    submit: (payload: object): boolean => Boolean(payload),
    'update:modelValue': (value: boolean): boolean => typeof value === 'boolean',
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', {
          'data-test': 'close-form',
          onClick: () => emit('update:modelValue', false),
        }),
        h('button', {
          'data-test': 'submit-form',
          onClick: () =>
            emit('submit', {
              calories: 100,
              carbohydrates: 20,
              fat: 1,
              name: '地瓜',
              protein: 2,
            }),
        }),
      ])
  },
})

function createQueryParams(overrides: Partial<FoodQueryParams> = {}): FoodQueryParams {
  return reactive({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
    ...overrides,
  })
}

const InputNumberStub = defineComponent({
  name: 'ElInputNumber',
  inheritAttrs: false,
  props: { modelValue: Number },
  emits: {
    'update:modelValue': (value: number): boolean => Number.isFinite(value),
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-value': props.modelValue,
        onClick: () => emit('update:modelValue', 3),
      })
  },
})

function mountManager(
  options: {
    basket?: ReturnType<typeof createBasketItem>[]
    foodList?: ReturnType<typeof createDietFood>[]
    isBasketExpanded?: boolean
    isLoading?: boolean
    queryParams?: FoodQueryParams
    totalItems?: number
    basketComparison?: BasketComparisonRow[] | null
    stubs?: Stubs
  } = {},
): ReturnType<typeof mount> {
  return mount(DietLogManager, {
    props: {
      basket: options.basket ?? [],
      basketTotalCalories: 180,
      basketComparison: options.basketComparison ?? null,
      dietSearchKeywords: ['雞胸', '地瓜'],
      foodList: options.foodList ?? [createDietFood()],
      isBasketExpanded: options.isBasketExpanded ?? true,
      isBasketFull: false,
      isFormSubmitting: false,
      canAttachFoodImage: false,
      isLoading: options.isLoading ?? false,
      isSubmitting: false,
      queryParams: options.queryParams ?? createQueryParams(),
      showFormDialog: false,
      totalItems: options.totalItems ?? 24,
      visible: true,
    },
    global: {
      components: { DietLogBasketComparison },
      stubs: {
        ElDrawer: DrawerStub,
        ElIcon: true,
        ElInputNumber: true,
        ElPagination: PaginationStub,
        FoodFormDialog: FormDialogStub,
        FoodNameBrandStack: true,
        Transition: false,
        ...options.stubs,
      },
    },
  })
}

describe('DietLogManager', () => {
  it('搜尋、清除、chip、分頁與食物選擇皆送出正確事件', async () => {
    const food = createDietFood()
    const wrapper = mountManager({
      foodList: [food],
      queryParams: createQueryParams({ keyword: '雞' }),
    })

    await wrapper.get('input[aria-label="搜尋食物"]').setValue('雞胸')
    await wrapper.get('button[aria-label="清除食物搜尋"]').trigger('click')
    const chip = wrapper.findAll('button').find((button) => button.text() === '地瓜')
    await chip?.trigger('click')
    await wrapper.get('[data-test="next-page"]').trigger('click')
    await wrapper.get('button[aria-label="加入 測試品牌 雞胸肉"]').trigger('click')

    expect(wrapper.emitted('keyword-input')?.[0]).toEqual(['雞胸'])
    expect(wrapper.emitted('clear-keyword')).toHaveLength(1)
    expect(wrapper.emitted('keyword-chip-select')?.[0]).toEqual(['地瓜'])
    expect(wrapper.emitted('change-page')?.[0]).toEqual([2])
    expect(wrapper.emitted('add-to-basket')?.[0]).toEqual([food])
  })

  it('關閉與自訂食物表單事件由展示層原樣轉送', async () => {
    const wrapper = mountManager()

    await wrapper.get('button[aria-label="關閉食物選擇"]').trigger('click')
    const custom = wrapper.findAll('button').find((button) => button.text() === '自定義')
    await custom?.trigger('click')
    await wrapper.get('[data-test="close-form"]').trigger('click')
    await wrapper.get('[data-test="submit-form"]').trigger('click')

    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
    expect(wrapper.emitted('open-create')).toHaveLength(1)
    expect(wrapper.emitted('update:showFormDialog')?.[0]).toEqual([false])
    expect(wrapper.emitted('submit-food')?.[0]?.[0]).toMatchObject({ name: '地瓜' })
  })

  it('Basket 可收合、移除並送出，控制項具有可理解名稱', async () => {
    const wrapper = mountManager({ basket: [createBasketItem()] })
    const toggle = wrapper.get('button[aria-controls="diet-log-basket-items"]')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('[aria-label="雞胸肉 份數"]').exists()).toBe(true)
    await toggle.trigger('click')
    await wrapper.get('button[aria-label="移除 雞胸肉"]').trigger('click')
    const save = wrapper.findAll('button').find((button) => button.text().includes('確認紀錄'))
    await save?.trigger('click')

    expect(wrapper.emitted('update:isBasketExpanded')?.[0]).toEqual([false])
    expect(wrapper.emitted('remove-from-basket')?.[0]).toEqual([0])
    expect(wrapper.emitted('batch-save')).toHaveLength(1)
  })

  it('有目標資料時顯示營養對照並標示超標，沒有時不顯示', () => {
    const row = (key: 'calories' | 'protein', isOver: boolean): BasketComparisonRow => ({
      key,
      label: key === 'calories' ? '熱量' : '蛋白質',
      unit: key === 'calories' ? 'kcal' : 'g',
      target: 100,
      consumed: 60,
      basket: 50,
      projected: 110,
      consumedRatio: 0.6,
      basketRatio: 0.4,
      isOver,
      gapText: isOver ? '超出 10' : '還剩 10',
    })
    const wrapper = mountManager({
      basket: [createBasketItem()],
      basketComparison: [row('calories', false), row('protein', true)],
    })

    expect(wrapper.find('[data-test="comparison-calories"]').text()).toContain('還剩 10')
    expect(wrapper.find('[data-test="comparison-protein"] [data-status="over"]').exists()).toBe(
      true,
    )
    expect(
      mountManager({ basket: [createBasketItem()] })
        .find('[data-test="comparison-calories"]')
        .exists(),
    ).toBe(false)
  })

  it('調整 Basket 份數只 emit 事件，不直接改寫 basket prop', async () => {
    const item = createBasketItem()
    const wrapper = mountManager({ basket: [item], stubs: { ElInputNumber: InputNumberStub } })

    await wrapper.get('[aria-label="雞胸肉 份數"]').trigger('click')

    expect(wrapper.emitted('update-basket-serving')?.[0]).toEqual([0, 3])
    expect(item.serving_count).toBe(1.5)
  })

  it('食物有上傳圖片時顯示縮圖，沒有時退回預設食物圖示', () => {
    const withImage = mountManager({
      foodList: [createDietFood({ image_url: '/media/food/chicken.png' })],
    })
    expect(withImage.get('img').attributes('src')).toContain('/media/food/chicken.png')

    const withoutImage = mountManager({ foodList: [createDietFood({ image_url: null })] })
    expect(withoutImage.get('img').attributes('src')).toContain('/images/library/healthy-food.png')
  })

  it('Basket 項目也依 image_url 顯示縮圖', () => {
    const wrapper = mountManager({
      basket: [createBasketItem({ image_url: '/media/food/chicken.png' })],
    })
    const images = wrapper.findAll('img')
    expect(images.some((img) => img.attributes('src')?.includes('/media/food/chicken.png'))).toBe(
      true,
    )
  })

  it('載入與空結果狀態互斥，空結果可建立新食物', async () => {
    const loading = mountManager({ foodList: [], isLoading: true, totalItems: 0 })
    expect(loading.text()).toContain('搜尋美味中...')
    expect(loading.text()).not.toContain('找不到相關食物')

    const empty = mountManager({ foodList: [], totalItems: 0 })
    expect(empty.text()).toContain('找不到相關食物')
    const create = empty.findAll('button').find((button) => button.text() === '建立新食物')
    await create?.trigger('click')
    expect(empty.emitted('open-create')).toHaveLength(1)
  })
})
