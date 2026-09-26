import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseImageUploadTrigger from '@/components/Base/BaseImageUploadTrigger.vue'
import { createFood } from '../test/fixtures'
import FoodCard from './FoodCard.vue'

const authMock = vi.hoisted(() => ({
  store: {
    isAdmin: false,
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const BaseCardActionsStub = defineComponent({
  name: 'BaseCardActions',
  props: { showDelete: { type: Boolean, default: true } },
  emits: ['delete', 'edit'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        props.showDelete
          ? h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete')
          : null,
      ])
  },
})

const FoodNameDisplayStub = defineComponent({
  name: 'FoodNameDisplay',
  setup() {
    return () => h('span')
  },
})

function mountCard(food = createFood({ creator_id: 7 })) {
  return mount(FoodCard, {
    props: { food },
    global: {
      components: { BaseImageUploadTrigger },
      stubs: {
        BaseCard: BaseCardStub,
        BaseCardActions: BaseCardActionsStub,
        FoodNameDisplay: FoodNameDisplayStub,
      },
    },
  })
}

describe('FoodCard', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('建立者可從 grid 卡片編輯與刪除自己的食物', async () => {
    const food = createFood({ creator_id: 7 })
    authMock.store.user = { id: 7 }
    const wrapper = mountCard(food)

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([[food]])
    expect(wrapper.emitted('delete')).toEqual([[food.id]])
  })

  it('非建立者且非管理員時不顯示刪除操作', () => {
    authMock.store.user = { id: 8 }
    const wrapper = mountCard()

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
  })

  it('依三大營養素熱量比例顯示長條圖，且零營養值不產生 NaN', () => {
    const wrapper = mountCard(createFood({ protein: 10, carbohydrates: 10, fat: 0 }))
    const bars = wrapper.findAll('[style]')

    expect(bars).toHaveLength(3)
    expect(bars[0]?.attributes('style')).toContain('width: 50%;')
    expect(bars[1]?.attributes('style')).toContain('width: 50%;')
    expect(bars[2]?.attributes('style')).toContain('width: 0%;')
  })

  describe('canUploadImage', () => {
    function mountUploadCard(overrides: Parameters<typeof createFood>[0] = {}, props = {}) {
      return mount(FoodCard, {
        props: { food: createFood(overrides), canUploadImage: true, ...props },
        global: {
          components: { BaseImageUploadTrigger },
          stubs: {
            BaseCard: BaseCardStub,
            BaseCardActions: BaseCardActionsStub,
            FoodNameDisplay: FoodNameDisplayStub,
          },
        },
      })
    }

    it('沒有自訂圖片時（預設圖示本身就是圖片）顯示整塊上傳入口，而不是更換按鈕', () => {
      const wrapper = mountUploadCard({ image_url: null })

      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(true)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('已有自訂圖片時顯示更換按鈕，不是整塊上傳入口', () => {
      const wrapper = mountUploadCard({ image_url: '/media/food.png' })

      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(true)
      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
    })

    it('canUploadImage 為 false 時完全不顯示上傳相關按鈕', () => {
      const wrapper = mountCard(createFood({ image_url: null }))

      expect(wrapper.find('[aria-label="上傳代表圖片"]').exists()).toBe(false)
      expect(wrapper.find('[aria-label="更換代表圖片"]').exists()).toBe(false)
    })

    it('選取檔案後 emit upload-image', async () => {
      const wrapper = mountUploadCard({ image_url: null })
      const file = new File(['bytes'], 'photo.png', { type: 'image/png' })
      const input = wrapper.get('input[type="file"]')
      Object.defineProperty(input.element, 'files', { value: [file] })

      await input.trigger('change')

      expect(wrapper.emitted('upload-image')?.[0]).toEqual([file])
    })

    it('isUploadingImage 為 true 時上傳按鈕被 disable', () => {
      const wrapper = mountUploadCard({ image_url: null }, { isUploadingImage: true })

      expect(wrapper.find('[aria-label="上傳代表圖片"]').attributes('disabled')).toBeDefined()
    })
  })
})
